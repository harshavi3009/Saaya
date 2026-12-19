# Tasks: Ayaan (Saaya Band hardware)

You own `band/`. Read `band/AGENTS.md` first. Aditya helps when you ask. No physical button and no vibration motor:
the servo taps the wrist, and Done/SOS are buttons in the app.

## Stage 1 (H0-H2) foundation
- Y1 Wiring check: servo (5 V from power bank, common GND, signal → PWM pin), HC-SR04 (5 V, ECHO through divider).
  Serial prints distance every 100 ms.
- Y2 Tap patterns as functions: remind, done, stop, obstacle, sos_ack (timings in `band/AGENTS.md` / contract).
  Test each from the Serial monitor (type a letter → pattern).
- Y3 Join the team hotspot; print IP; POST `band.heartbeat` to the server when Rishi's server is up (~H2).

## Stage 2 (H2-H8) detection + server link
- Y4 Calibrate baseline at startup (3 s); median of 5 readings; drop → `stop` + POST `band.drop`;
  obstacle → `obstacle` + POST `band.obstacle`; 3 s cooldown. Tune DROP_CM / OBSTACLE_CM on real stairs and a table edge.
- Y5 Poll `GET /api/band/band-1/next` every 1 s and play the pattern. Wi-Fi reconnect if dropped.

## Stage 3 (H8-H12) connect
- Y6 End-to-end with Rishi: demo task due → band taps `remind`; Done in app → `done`; SOS → `sos_ack`.

## Stage 4 (H12-H18) make it demo-ready
- Y7 Mount: belt clip or cane holder angled ~45° down for stair warnings; wrist strap version for reminders.
  Tidy wires (tape/heat-shrink), power bank attached, label the band.
- Y8 Log readings to Serial as CSV while walking stairs/corridor; give the file to Aditya (data for the pitch).
- Y9 Reliability: 30-minute soak test; no freezes; warnings still work with Wi-Fi off.

## Stage 5 (H18-H21)
- Y10 Demo rig: spare jumper wires, spare servo if any, charged power bank, a printed wiring diagram.
