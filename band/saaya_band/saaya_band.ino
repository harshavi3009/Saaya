// Saaya Band - ESP32 (owner: Ayaan)
// Stage 1: Y1 wiring check, Y2 tap patterns, Y3 Wi-Fi + heartbeat.
// Stage 2: Y4 drop/obstacle detection, Y5 fetch patterns from the server.
// Stage 4: Y8 CSV logging ('l'), Y9 status line every minute (uptime, free memory, Wi-Fi).
// "Medicine buzz only" (switch in the app, sent with every GET /next): while it is on, drop/obstacle
// are still detected and sent to the server, but the band does not tap for them.
// One warning per hazard: quiet until the distance is back to normal.
// Quiet servo: the servo only gets power-on pulses while it taps, then it is switched off (detached),
// so power dips (Wi-Fi retries on a power bank) can't make it twitch. Hazards must be seen in several
// readings in a row, and must be gone for 1.5 s before the band can warn again.
// Serial Monitor: 115200 baud, line ending "Newline" (or "No line ending").
// Arduino IDE board: "ESP32 Dev Module", Tools -> Flash Mode -> DIO
//   (our DevKit V1 boot-loops with the default QIO: "Failed to set QIE bit").
//
// Wiring (ESP32 DevKit, powered by the power bank through its USB port):
//   Servo   brown/black -> GND     red -> VIN (5 V)     orange/yellow -> D13
//           (VIN, GND, D13 sit side by side at the bottom of one row of pins)
//   HC-SR04 VCC -> 3V3     GND -> GND     TRIG -> D5     ECHO -> D18
//           (no resistors: on 3.3 V the echo is 3.3 V, safe for the ESP32.
//            If it only prints "no echo" on 3V3, move VCC to VIN and see the
//            warning in band/WIRING.md before connecting ECHO directly.)
//
// How it is split:
//   Core 1 (loop): reads the sensor, decides drop/obstacle, plays taps. Never touches Wi-Fi,
//                  so a slow or missing server can never delay a safety warning.
//   Core 0 (networkTask): Wi-Fi, heartbeat, sending events, asking the server for patterns.
//   They talk through two FreeRTOS queues (events out, patterns in).

#include <WiFi.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASS, SERVER  (copy secrets.example.h -> secrets.h)
#ifndef BAND_KEY
#define BAND_KEY ""   // no key: the band belongs to the main group (MAIN_GROUP in backend/.env)
#endif

// ---------------- Settings ----------------
const char* BAND_ID = "band-1";

const bool USE_SERVO = true;   // false = sensor-only testing: the servo never moves, taps still print

const int SERVO_PIN = 13;   // servo signal
const int TRIG_PIN  = 5;    // HC-SR04 TRIG
const int ECHO_PIN  = 18;   // HC-SR04 ECHO

const int SERVO_REST = 0;   // angle when not tapping
const int SERVO_TAP  = 60;  // angle that presses the wrist; tune on the real band

// Detection (Y4) - tune these on real stairs and a table edge
const float DROP_CM     = 25;    // warn if the floor is this much further than the baseline (stairs going down)
const float OBSTACLE_CM = 40;    // warn if something is closer than this
const float NO_ECHO_CM  = 400;   // "no echo" counts as very far away (a deep drop)
const unsigned long READ_EVERY_MS   = 60;    // one sensor reading every 60 ms
const unsigned long CALIBRATE_MS    = 3000;  // baseline calibration time at startup
const unsigned long WARN_COOLDOWN_MS = 3000; // at most one warning every 3 s
const int CONFIRM_READINGS = 3;              // a hazard must show in 3 readings in a row (~180 ms) before tapping
const unsigned long CLEAR_MS = 1500;         // and must be gone for 1.5 s before the band can warn again
const unsigned long SERVO_OFF_AFTER_MS = 400; // switch the servo off this long after a pattern (time to reach rest)
const unsigned long PRINT_EVERY_MS  = 200;   // how often distance is printed
const unsigned long STATUS_EVERY_MS = 60000; // [stat] line (uptime, memory, Wi-Fi) for the soak test

// Network
const unsigned long POLL_EVERY_MS      = 1000;   // GET /next every 1 s
const unsigned long HEARTBEAT_EVERY_MS = 10000;  // band.heartbeat every 10 s
const unsigned long WIFI_RETRY_MS      = 30000;  // restart Wi-Fi every 30 s if down (the ESP32 also retries by itself)
const int HTTP_TIMEOUT_MS = 1500;

// ---------------- Tap patterns (contract) ----------------
// Each list alternates: tap-down ms, rest ms, tap-down ms, rest ms, ...
const uint16_t P_REMIND[]   = {800, 300};                                  // 1 long tap
const uint16_t P_DONE[]     = {150, 150, 150, 150};                        // 2 short taps
const uint16_t P_STOP[]     = {100,100, 100,100, 100,400,                  // 3 quick taps x3
                               100,100, 100,100, 100,400,
                               100,100, 100,100, 100,400};
const uint16_t P_OBSTACLE[] = {80,80, 80,80, 80,80, 80,80, 80,80, 80,80,  // fast taps for ~2 s
                               80,80, 80,80, 80,80, 80,80, 80,80, 80,80};
const uint16_t P_SOS_ACK[]  = {400, 400, 400, 400, 400, 400};              // 3 slow taps

#define LEN(a) (sizeof(a) / sizeof(a[0]))

struct Pattern { const char* name; const uint16_t* steps; int len; };
const Pattern PATTERNS[] = {
  {"remind",   P_REMIND,   LEN(P_REMIND)},
  {"done",     P_DONE,     LEN(P_DONE)},
  {"stop",     P_STOP,     LEN(P_STOP)},
  {"obstacle", P_OBSTACLE, LEN(P_OBSTACLE)},
  {"sos_ack",  P_SOS_ACK,  LEN(P_SOS_ACK)},
};

// Message sent from core 1 to core 0 (defined up here so Arduino's auto-prototypes can see it)
struct EventMsg { char type[20]; float distance; float baseline; };

const Pattern* findPattern(const char* name) {
  for (const Pattern& p : PATTERNS) if (strcmp(p.name, name) == 0) return &p;
  return nullptr;
}

// Y8: 'l' switches the Serial output to CSV lines only (one per reading); other messages are hidden
volatile bool csvMode = false;

// Set by the server (GET /next) when the family turns on "medicine buzz only": no taps for drop/obstacle
volatile bool medicineOnly = false;

// ---------------- Queues between the two cores ----------------
QueueHandle_t eventQueue;    // core 1 -> core 0: events to POST
QueueHandle_t patternQueue;  // core 0 -> core 1: pattern names from the server (char[12])

// distance / baseline: -1 = not included
void sendEvent(const char* type, float distance, float baseline) {
  EventMsg m;
  strncpy(m.type, type, sizeof(m.type) - 1);
  m.type[sizeof(m.type) - 1] = 0;
  m.distance = distance;
  m.baseline = baseline;
  if (xQueueSend(eventQueue, &m, 0) != pdTRUE && !csvMode) Serial.println("[server] event queue full, dropped");
}

// =============================================================================
// Core 1: taps + sensor
// =============================================================================
Servo tapper;
bool servoOn = false;
unsigned long servoOffAt = 0;   // 0 = no switch-off planned

// Power the servo signal only while tapping. When it is off the pin is held LOW (no pulses),
// so the servo stays still even if the supply dips or the wire picks up noise.
void servoAttach() {
  if (!USE_SERVO || servoOn) return;
  tapper.setPeriodHertz(50);
  tapper.attach(SERVO_PIN, 500, 2400);
  servoOn = true;
}

void servoDetach() {
  if (!servoOn) return;
  tapper.detach();
  pinMode(SERVO_PIN, OUTPUT);
  digitalWrite(SERVO_PIN, LOW);
  servoOn = false;
}

void updateServoPower() {
  if (servoOffAt && millis() >= servoOffAt) { servoOffAt = 0; servoDetach(); }
}

const Pattern* playing = nullptr;
int patIndex = 0;
unsigned long patStepStart = 0;

void startPattern(const char* name) {
  const Pattern* p = findPattern(name);
  if (!p) { Serial.printf("[tap] unknown pattern '%s'\n", name); return; }
  playing = p;               // a new pattern replaces whatever was playing
  patIndex = 0;
  patStepStart = millis();
  servoOffAt = 0;
  servoAttach();
  tapper.write(SERVO_TAP);   // step 0 is always a tap-down
  if (!csvMode) Serial.printf("[tap] start %s\n", p->name);
}

void updatePattern() {
  if (!playing) return;
  if (millis() - patStepStart < playing->steps[patIndex]) return;
  patIndex++;
  patStepStart = millis();
  if (patIndex >= playing->len) {
    tapper.write(SERVO_REST);
    servoOffAt = millis() + SERVO_OFF_AFTER_MS;   // switch off once it is back at rest
    if (!csvMode) Serial.printf("[tap] end %s\n", playing->name);
    playing = nullptr;
    return;
  }
  tapper.write(patIndex % 2 == 0 ? SERVO_TAP : SERVO_REST);  // even = tap, odd = rest
}

// Distance in cm, or -1 if no echo.
float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long us = pulseIn(ECHO_PIN, HIGH, 25000);  // waits at most 25 ms
  if (us == 0) return -1;
  return us / 58.0;
}

// Median of the last 5 readings (ignores single bad readings)
float lastFive[5];
int lastFiveCount = 0, lastFivePos = 0;

void addReading(float cm) {
  lastFive[lastFivePos] = cm;
  lastFivePos = (lastFivePos + 1) % 5;
  if (lastFiveCount < 5) lastFiveCount++;
}

float medianOf(float* values, int n) {
  float s[64];
  if (n > 64) n = 64;
  for (int i = 0; i < n; i++) s[i] = values[i];
  for (int i = 1; i < n; i++) {           // insertion sort (n is small)
    float v = s[i]; int j = i - 1;
    while (j >= 0 && s[j] > v) { s[j + 1] = s[j]; j--; }
    s[j + 1] = v;
  }
  return s[n / 2];
}

// Calibration: the band learns how far the floor normally is
bool calibrating = false;
unsigned long calibStart = 0;
float calibValues[64];
int calibCount = 0;
float baselineCm = -1;   // -1 = unknown, drop warnings off

void startCalibration() {
  calibrating = true;
  calibStart = millis();
  calibCount = 0;
  Serial.println("[cal] calibrating for 3 s - hold the band still, pointing at the floor ahead");
}

void finishCalibration() {
  calibrating = false;
  if (calibCount < 5) {
    baselineCm = -1;
    Serial.println("[cal] FAILED: no floor seen. Drop warnings OFF, obstacle warnings ON. Type 'c' to retry.");
    return;
  }
  baselineCm = medianOf(calibValues, calibCount);
  Serial.printf("[cal] baseline = %.1f cm  (drop if > %.1f cm, obstacle if < %.1f cm)\n",
                baselineCm, baselineCm + DROP_CM, OBSTACLE_CM);
  if (baselineCm < OBSTACLE_CM + 10)
    Serial.println("[cal] WARNING: floor is very close; obstacle warnings may fire all the time. Tilt the band up a bit.");
}

unsigned long lastReadAt = 0, lastPrintAt = 0, lastWarnAt = 0;
bool printDistance = true;
bool warnedOnce = false;

// One warning per hazard: after a warning, the band stays quiet until the reading is back to normal
// (otherwise pointing at open space, where "no echo" looks like a deep drop, warns every 3 s forever).
bool hazardActive = false;
int hazardStreak = 0;            // readings in a row that look like a hazard
unsigned long clearSince = 0;    // when the reading became normal again (0 = not clear)

// Returns "drop", "obstacle" or "" (no warning this reading)
const char* checkHazards(float m) {
  unsigned long now = millis();
  if (lastFiveCount < 5) return "";

  bool drop     = baselineCm > 0 && m > baselineCm + DROP_CM;
  bool obstacle = !drop && m < OBSTACLE_CM;
  if (!drop && !obstacle) {
    hazardStreak = 0;
    if (hazardActive) {                                             // re-arm only after 1.5 s of normal readings
      if (clearSince == 0) clearSince = now;
      if (now - clearSince >= CLEAR_MS) {
        hazardActive = false;
        if (!csvMode) Serial.println("[warn] clear again");
      }
    }
    return "";
  }
  clearSince = 0;
  if (hazardActive) return "";                                     // already warned for this one
  if (++hazardStreak < CONFIRM_READINGS) return "";                // ignore short glitches
  if (warnedOnce && now - lastWarnAt < WARN_COOLDOWN_MS) return "";

  hazardActive = true;
  lastWarnAt = now;
  warnedOnce = true;
  if (drop) {
    if (!medicineOnly) startPattern("stop");    // tap first, tell the server after
    if (!csvMode) Serial.printf("[warn] DROP  %.1f cm (baseline %.1f)\n", m, baselineCm);
    sendEvent("band.drop", m, baselineCm);
    return "drop";
  }
  if (!medicineOnly) startPattern("obstacle");
  if (!csvMode) Serial.printf("[warn] OBSTACLE  %.1f cm\n", m);
  sendEvent("band.obstacle", m, -1);
  return "obstacle";
}

void updateSensor() {
  unsigned long now = millis();
  if (now - lastReadAt < READ_EVERY_MS) return;
  lastReadAt = now;

  float cm = readDistanceCm();
  addReading(cm < 0 ? NO_ECHO_CM : cm);
  float m = medianOf(lastFive, lastFiveCount);

  const char* warn = "";
  if (calibrating) {
    if (cm > 0 && calibCount < 64) calibValues[calibCount++] = cm;
    if (now - calibStart >= CALIBRATE_MS) finishCalibration();
  } else {
    warn = checkHazards(m);
  }

  if (csvMode) {   // every reading: ms,raw_cm,median_cm,baseline_cm,warning  (raw -1 = no echo)
    Serial.printf("%lu,%.1f,%.1f,%.1f,%s\n", now, cm, m, baselineCm, warn);
    return;
  }
  if (printDistance && now - lastPrintAt >= PRINT_EVERY_MS) {
    lastPrintAt = now;
    if (cm < 0) Serial.printf("[dist] no echo   median %.1f\n", m);
    else        Serial.printf("[dist] %.1f cm   median %.1f\n", cm, m);
  }
}

// Server patterns (remind/done/sos_ack) wait until the current pattern has finished
void playServerPatterns() {
  if (playing) return;
  char name[12];
  if (xQueueReceive(patternQueue, name, 0) == pdTRUE) {
    if (!csvMode) Serial.printf("[server] pattern from server: %s\n", name);
    startPattern(name);
  }
}

// =============================================================================
// Core 0: Wi-Fi + server
// =============================================================================
unsigned long lastWifiTryAt = 0;
bool wifiWasUp = false;

void startWifi() {
  if (!csvMode) Serial.printf("[wifi] connecting to '%s' ...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  WiFi.setTxPower(WIFI_POWER_15dBm);   // smaller current spikes on the power bank; plenty for a nearby hotspot
  lastWifiTryAt = millis();
}

bool checkWifi() {
  bool up = WiFi.status() == WL_CONNECTED;
  if (up && !wifiWasUp && !csvMode) {
    Serial.print("[wifi] connected, band IP = ");
    Serial.println(WiFi.localIP());
  }
  if (!up && wifiWasUp) if (!csvMode) Serial.println("[wifi] lost connection, retrying");
  wifiWasUp = up;
  if (!up && millis() - lastWifiTryAt > WIFI_RETRY_MS) {
    WiFi.disconnect();
    startWifi();
  }
  return up;
}

void postEvent(const EventMsg& m) {
  String body = String("{\"band_id\":\"") + BAND_ID + "\",\"type\":\"" + m.type + "\"";
  if (strcmp(m.type, "band.heartbeat") == 0) { body += ",\"rssi\":"; body += WiFi.RSSI(); }
  if (m.distance >= 0) { body += ",\"distance_cm\":"; body += String(m.distance, 1); }
  if (m.baseline >= 0) { body += ",\"baseline_cm\":"; body += String(m.baseline, 1); }
  body += "}";

  HTTPClient http;
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.begin(String(SERVER) + "/api/band/event");
  http.addHeader("Content-Type", "application/json");
  if (BAND_KEY[0]) http.addHeader("X-Band-Key", BAND_KEY);
  int code = http.POST(body);
  http.end();
  if (!csvMode) Serial.printf("[server] POST %s -> %d\n", m.type, code);
}

// GET /api/band/<id>/next  ->  {"pattern":"remind"} or {"pattern":null}
void pollServer() {
  HTTPClient http;
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.begin(String(SERVER) + "/api/band/" + BAND_ID + "/next");
  if (BAND_KEY[0]) http.addHeader("X-Band-Key", BAND_KEY);
  int code = http.GET();
  String body = code == 200 ? http.getString() : "";
  http.end();

  if (code != 200) {
    static unsigned long lastErrPrint = 0;   // don't flood Serial when the server is down
    if (millis() - lastErrPrint > 10000) {
      if (!csvMode) Serial.printf("[server] GET /next failed (%d) - is the server running at %s ?\n", code, SERVER);
      lastErrPrint = millis();
    }
    return;
  }

  bool medOnly = body.indexOf("\"medicine_only\":true") >= 0;
  if (medOnly != medicineOnly) {
    medicineOnly = medOnly;
    if (!csvMode) Serial.printf("[server] medicine buzz only: %s\n", medOnly ? "ON (no taps for drop/obstacle)" : "off");
  }

  const char* key = "\"pattern\":\"";
  int start = body.indexOf(key);
  if (start < 0) return;                      // "pattern": null -> nothing to do
  start += strlen(key);
  int end = body.indexOf('"', start);
  if (end < 0) return;
  String name = body.substring(start, end);

  if (!findPattern(name.c_str())) {
    if (!csvMode) Serial.printf("[server] ignoring unknown pattern '%s'\n", name.c_str());
    return;
  }
  char buf[12];
  strncpy(buf, name.c_str(), sizeof(buf) - 1);
  buf[sizeof(buf) - 1] = 0;
  xQueueSend(patternQueue, buf, 0);
}

// Y9 soak test: one line a minute; free memory should stay roughly the same for 30 minutes
void printStatus() {
  unsigned long s = millis() / 1000;
  Serial.printf("[stat] up %lum%02lus  free memory %lu bytes (lowest %lu)  wifi %s\n",
                s / 60, s % 60, (unsigned long)ESP.getFreeHeap(), (unsigned long)ESP.getMinFreeHeap(),
                WiFi.status() == WL_CONNECTED ? "up" : "down");
}

void networkTask(void* unused) {
  startWifi();
  unsigned long lastPoll = 0, lastHeartbeat = 0;
  for (;;) {
    bool up = checkWifi();
    EventMsg m;
    while (xQueueReceive(eventQueue, &m, 0) == pdTRUE) {
      if (up) postEvent(m);
      else if (!csvMode) Serial.printf("[server] %s not sent (no Wi-Fi)\n", m.type);
    }
    if (up) {
      unsigned long now = millis();
      if (now - lastPoll >= POLL_EVERY_MS) { lastPoll = now; pollServer(); }
      if (now - lastHeartbeat >= HEARTBEAT_EVERY_MS) { lastHeartbeat = now; sendEvent("band.heartbeat", -1, -1); }
    }
    vTaskDelay(pdMS_TO_TICKS(50));
  }
}

// =============================================================================
// Serial commands (testing)
// =============================================================================
void printHelp() {
  Serial.println("Commands: r=remind  d=done  s=stop  o=obstacle  a=sos_ack");
  Serial.println("          c=recalibrate  h=heartbeat now  w=wifi status  p=pause/resume distance");
  Serial.println("          l=CSV logging on/off (Y8)  i=status line  ?=help");
}

void handleSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    switch (c) {
      case 'r': startPattern("remind");   break;
      case 'd': startPattern("done");     break;
      case 's': startPattern("stop");     break;
      case 'o': startPattern("obstacle"); break;
      case 'a': startPattern("sos_ack");  break;
      case 'c': startCalibration();       break;
      case 'h': sendEvent("band.heartbeat", -1, -1); break;
      case 'w':
        if (WiFi.status() == WL_CONNECTED) {
          Serial.print("[wifi] up, IP = "); Serial.print(WiFi.localIP());
          Serial.printf(", RSSI = %d dBm, server = %s\n", WiFi.RSSI(), SERVER);
        } else {
          Serial.println("[wifi] down (retrying)");
        }
        break;
      case 'p':
        printDistance = !printDistance;
        Serial.println(printDistance ? "[dist] printing on" : "[dist] printing paused");
        break;
      case 'l':
        csvMode = !csvMode;
        if (csvMode) Serial.println("ms,raw_cm,median_cm,baseline_cm,warning");
        else         Serial.println("[csv] logging off");
        break;
      case 'i': printStatus(); break;
      case '?': printHelp(); break;
      default: break;
    }
  }
}

// =============================================================================
void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println();
  Serial.println("=== Saaya Band starting ===");

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  pinMode(SERVO_PIN, OUTPUT);
  digitalWrite(SERVO_PIN, LOW);   // servo stays off (no pulses) until the first tap
  if (USE_SERVO) {
    Serial.println("[tap] servo is switched on only while tapping");
  } else {
    Serial.println("[tap] USE_SERVO = false: servo off, taps only print");   // write() does nothing unattached
  }

  eventQueue   = xQueueCreate(10, sizeof(EventMsg));
  patternQueue = xQueueCreate(5, 12);

  // Wi-Fi + server run on core 0; loop() runs on core 1
  xTaskCreatePinnedToCore(networkTask, "network", 8192, nullptr, 1, nullptr, 0);

  printHelp();
  startCalibration();
}

void loop() {
  handleSerial();
  updateSensor();
  updatePattern();
  playServerPatterns();
  updateServoPower();
  static unsigned long lastStatusAt = 0;
  if (!csvMode && millis() - lastStatusAt >= STATUS_EVERY_MS) { lastStatusAt = millis(); printStatus(); }
  delay(1);   // let the other tasks breathe
}
