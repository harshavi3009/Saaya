# Band rules (owner: Ayaan) - ESP32, Arduino IDE, C++

- Sketch: `band/saaya_band/saaya_band.ino` (+ small `.h` files if needed). Settings at the top: Wi-Fi name/password,
  `SERVER` (e.g. `http://192.168.43.10:8000`), `BAND_ID` = `band-1`.
- Parts: ESP32, servo (tapper) on a PWM pin via ESP32Servo, HC-SR04 ultrasonic. Servo power from 5 V (power bank),
  common ground. HC-SR04 ECHO is 5 V: use a voltage divider (1 kΩ + 2 kΩ) into the ESP32 pin.
- Loop: read distance every ~60 ms, median of last 5. Startup: 3 s calibration of baseline ground distance.
  Drop (reading > baseline + DROP_CM) → `stop` taps instantly + POST `band.drop`. Obstacle (< OBSTACLE_CM) → `obstacle`
  taps + POST `band.obstacle`. Cooldown 3 s so it doesn't spam.
- Every 1 s: GET `/api/band/band-1/next`; play the returned pattern. Every 10 s: POST `band.heartbeat`.
- Safety warnings must never wait for Wi-Fi. If Wi-Fi is down, keep warning locally and retry connecting.
- Tap patterns and event names: exactly as in `docs/CONTRACT.md`. Use `millis()` timing, not long `delay()`s.
- Print clear Serial messages (115200 baud) so the human can see what's happening.
