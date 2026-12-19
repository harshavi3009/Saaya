// Saaya Band - ESP32 (owner: Ayaan)
// Stage 1: Y1 wiring check, Y2 tap patterns, Y3 Wi-Fi + heartbeat.
// Serial Monitor: 115200 baud, line ending "Newline" (or "No line ending").
// Arduino IDE board: "ESP32 Dev Module".
//
// Wiring (ESP32 DevKit, powered by the power bank through its USB port):
//   Servo   brown/black -> GND     red -> VIN (5 V)     orange/yellow -> D13
//           (VIN, GND, D13 sit side by side at the bottom of one row of pins)
//   HC-SR04 VCC -> 3V3     GND -> GND     TRIG -> D5     ECHO -> D18
//           (no resistors: on 3.3 V the echo is 3.3 V, safe for the ESP32.
//            If it only prints "no echo" on 3V3, move VCC to VIN and see the
//            warning in band/WIRING.md before connecting ECHO directly.)

#include <WiFi.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASS, SERVER  (copy secrets.example.h -> secrets.h)

// ---------------- Settings ----------------
const char* BAND_ID = "band-1";

const int SERVO_PIN = 13;   // servo signal (orange/yellow wire)
const int TRIG_PIN  = 5;    // HC-SR04 TRIG (direct)
const int ECHO_PIN  = 18;   // HC-SR04 ECHO (through 1k + 2k voltage divider!)

const int SERVO_REST = 0;   // angle when not tapping
const int SERVO_TAP  = 60;  // angle that presses the wrist; tune on the real band

const unsigned long DISTANCE_EVERY_MS  = 100;    // Y1: print distance every 100 ms
const unsigned long HEARTBEAT_EVERY_MS = 10000;  // contract: band.heartbeat every 10 s
const unsigned long WIFI_RETRY_MS      = 5000;   // retry Wi-Fi every 5 s if down
const int HTTP_TIMEOUT_MS = 1500;                // never hang long on the server

// ---------------- Tap patterns (contract) ----------------
// Each list alternates: tap-down ms, rest ms, tap-down ms, rest ms, ...
const uint16_t P_REMIND[]  = {800, 300};                                   // 1 long tap
const uint16_t P_DONE[]    = {150, 150, 150, 150};                         // 2 short taps
const uint16_t P_STOP[]    = {100,100, 100,100, 100,400,                   // 3 quick taps x3
                              100,100, 100,100, 100,400,
                              100,100, 100,100, 100,400};
const uint16_t P_OBSTACLE[] = {80,80, 80,80, 80,80, 80,80, 80,80, 80,80,   // fast taps for ~2 s
                               80,80, 80,80, 80,80, 80,80, 80,80, 80,80};
const uint16_t P_SOS_ACK[] = {400, 400, 400, 400, 400, 400};               // 3 slow taps

#define LEN(a) (sizeof(a) / sizeof(a[0]))

Servo tapper;

// Pattern player state (non-blocking)
const uint16_t* patSteps = nullptr;
int patLen = 0;
int patIndex = 0;
unsigned long patStepStart = 0;
const char* patName = "";

unsigned long lastDistanceAt = 0;
unsigned long lastHeartbeatAt = 0;
unsigned long lastWifiTryAt = 0;
bool wifiWasUp = false;

// ---------------- Tap player ----------------
void startPattern(const char* name) {
  const uint16_t* steps = nullptr;
  int len = 0;
  if      (strcmp(name, "remind")   == 0) { steps = P_REMIND;   len = LEN(P_REMIND); }
  else if (strcmp(name, "done")     == 0) { steps = P_DONE;     len = LEN(P_DONE); }
  else if (strcmp(name, "stop")     == 0) { steps = P_STOP;     len = LEN(P_STOP); }
  else if (strcmp(name, "obstacle") == 0) { steps = P_OBSTACLE; len = LEN(P_OBSTACLE); }
  else if (strcmp(name, "sos_ack")  == 0) { steps = P_SOS_ACK;  len = LEN(P_SOS_ACK); }
  else { Serial.printf("[tap] unknown pattern '%s'\n", name); return; }

  patSteps = steps;
  patLen = len;
  patIndex = 0;
  patStepStart = millis();
  patName = name;
  tapper.write(SERVO_TAP);   // step 0 is always a tap-down
  Serial.printf("[tap] start %s\n", name);
}

bool patternPlaying() { return patSteps != nullptr; }

void updatePattern() {
  if (!patternPlaying()) return;
  if (millis() - patStepStart < patSteps[patIndex]) return;

  patIndex++;
  patStepStart = millis();
  if (patIndex >= patLen) {            // finished
    tapper.write(SERVO_REST);
    Serial.printf("[tap] end %s\n", patName);
    patSteps = nullptr;
    return;
  }
  // even index = tap down, odd index = rest
  tapper.write(patIndex % 2 == 0 ? SERVO_TAP : SERVO_REST);
}

// ---------------- Ultrasonic ----------------
// Returns distance in cm, or -1 if no echo (too far / wiring problem).
float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long us = pulseIn(ECHO_PIN, HIGH, 25000);  // max ~4 m, waits at most 25 ms
  if (us == 0) return -1;
  return us / 58.0;
}

// ---------------- Wi-Fi + server ----------------
void startWifi() {
  Serial.printf("[wifi] connecting to '%s' ...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);   // does not block; we check status in loop()
  lastWifiTryAt = millis();
}

void checkWifi() {
  bool up = WiFi.status() == WL_CONNECTED;
  if (up && !wifiWasUp) {
    Serial.print("[wifi] connected, band IP = ");
    Serial.println(WiFi.localIP());
  }
  if (!up && wifiWasUp) Serial.println("[wifi] lost connection");
  wifiWasUp = up;

  if (!up && millis() - lastWifiTryAt > WIFI_RETRY_MS) {
    WiFi.disconnect();
    startWifi();
  }
}

// POST /api/band/event. extra = extra JSON fields, e.g. "\"rssi\":-60" (or "" for none).
bool postBandEvent(const char* type, const String& extra) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("[server] skip %s (no Wi-Fi)\n", type);
    return false;
  }
  HTTPClient http;
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.begin(String(SERVER) + "/api/band/event");
  http.addHeader("Content-Type", "application/json");

  String body = String("{\"band_id\":\"") + BAND_ID + "\",\"type\":\"" + type + "\"";
  if (extra.length() > 0) { body += ","; body += extra; }
  body += "}";

  int code = http.POST(body);
  http.end();
  Serial.printf("[server] POST %s -> %d\n", type, code);
  return code == 200;
}

void sendHeartbeat() {
  postBandEvent("band.heartbeat", String("\"rssi\":") + WiFi.RSSI());
}

// ---------------- Serial commands (testing) ----------------
void printHelp() {
  Serial.println("Commands: r=remind  d=done  s=stop  o=obstacle  a=sos_ack");
  Serial.println("          h=heartbeat now  w=wifi status  p=pause/resume distance  ?=help");
}

bool printDistance = true;

void handleSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    switch (c) {
      case 'r': startPattern("remind");   break;
      case 'd': startPattern("done");     break;
      case 's': startPattern("stop");     break;
      case 'o': startPattern("obstacle"); break;
      case 'a': startPattern("sos_ack");  break;
      case 'h': sendHeartbeat();          break;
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
      case '?': printHelp(); break;
      default: break;   // ignore newlines and other characters
    }
  }
}

// ---------------- Setup + loop ----------------
void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println();
  Serial.println("=== Saaya Band starting ===");

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  tapper.setPeriodHertz(50);
  tapper.attach(SERVO_PIN, 500, 2400);
  tapper.write(SERVO_REST);

  startWifi();
  printHelp();
}

void loop() {
  unsigned long now = millis();

  handleSerial();
  updatePattern();
  checkWifi();

  // Y1: distance every 100 ms
  if (now - lastDistanceAt >= DISTANCE_EVERY_MS) {
    lastDistanceAt = now;
    float cm = readDistanceCm();
    if (printDistance) {
      if (cm < 0) Serial.println("[dist] no echo");
      else        Serial.printf("[dist] %.1f cm\n", cm);
    }
  }

  // Y3: heartbeat every 10 s (skip while tapping so the HTTP call can't stretch a tap)
  if (WiFi.status() == WL_CONNECTED && !patternPlaying() &&
      now - lastHeartbeatAt >= HEARTBEAT_EVERY_MS) {
    lastHeartbeatAt = now;
    sendHeartbeat();
  }
}
