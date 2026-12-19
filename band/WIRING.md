# Saaya Band wiring (only ESP32 + servo + HC-SR04 + jumper wires)

Power: power bank → USB cable → ESP32. Everything else takes power from the ESP32's pins.

| Part | Part pin | ESP32 pin |
|---|---|---|
| Servo | brown/black | GND |
| Servo | red | VIN (5 V from USB) |
| Servo | orange/yellow (signal) | D13 |
| HC-SR04 | VCC | **3V3** |
| HC-SR04 | GND | GND |
| HC-SR04 | TRIG | D5 |
| HC-SR04 | ECHO | D18 |

VIN, GND and D13 are next to each other at the bottom of one row of pins.

## Check the sensor on 3.3 V
Upload, open Serial Monitor (115200), move your hand 10-100 cm in front of the sensor.
- Numbers change smoothly → done, keep this wiring.
- Only `no echo`, or random jumps → this sensor needs 5 V. See below.

## Plan B: sensor on 5 V (only if 3.3 V fails)
Move HC-SR04 VCC from 3V3 to VIN. Now ECHO sends 5 V, and the ESP32 pins are made for 3.3 V.
Connecting ECHO straight to D18 usually works for a short demo, but it is outside the ESP32's
rating and can damage that pin over time. If you do it:
- keep it to testing and the demo, and unplug the band when not in use;
- first ask around the venue/lab for two spare resistors (1 kΩ + 2 kΩ, or any pair where one is
  about twice the other): ECHO → small resistor → D18, and D18 → big resistor → GND.

## If the ESP32 restarts when the servo moves
The servo pulls too much current at once. Try in this order:
1. Lower `SERVO_TAP` in the sketch (e.g. 60 → 35): a smaller movement draws less.
2. Use a USB port on the power bank that gives 2 A, and a short cable.
3. Power the servo from a second USB cable cut open (red = 5 V, black = GND), with its GND joined to ESP32 GND.

## Upload settings (Arduino IDE)
Board: **ESP32 Dev Module**. Set **Tools → Flash Mode → DIO**. With the default (QIO) our DevKit V1
restarts forever and Serial shows `Failed to set QIE bit`.

## Testing
- Sensor only, servo still: set `USE_SERVO = false` at the top of the sketch. Taps still print `[tap] ...`.
  Set it back to `true` before the demo.
- Serial commands (type the letter, press Enter): `r d s o a` play the patterns, `c` recalibrates,
  `w` Wi-Fi status, `p` pauses the `[dist]` lines, `i` prints a status line, `l` CSV logging on/off.
- Soak test (Y9): leave it running 30 min. Every minute it prints
  `[stat] up 12m00s  free memory 211000 bytes (lowest 207000)  wifi up`.
  Free memory should stay about the same. If it keeps falling, tell Ayaan.

## Logging a walk to CSV (Y8)
Close the Arduino Serial Monitor, then in PowerShell:
```
cd band
.\log_csv.ps1 -Port COM5 -Out stairs.csv
```
(COM number: Arduino IDE → Tools → Port.) Walk the stairs/corridor, press Ctrl+C to stop, give the file
to Aditya. Columns: `ms,raw_cm,median_cm,baseline_cm,warning` (`raw_cm` -1 = no echo,
`warning` = drop / obstacle / empty). `*.csv` files are git-ignored.
