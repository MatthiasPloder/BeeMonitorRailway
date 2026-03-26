// =============================================================================
// BeeMonitor – Hauptprogramm / Main Program
// =============================================================================
// Bienenstocküberwachungssystem mit ESP32, HX711, DS18B20 und BG95 LTE.
// Beehive monitoring system with ESP32, HX711, DS18B20 and BG95 LTE.
//
// Messablauf / Measurement cycle:
//   1. Aufwachen aus Deep Sleep / Wake from Deep Sleep
//   2. Sensoren initialisieren / Init sensors
//   3. Gewicht lesen (Medianfilter) / Read weight (median filter)
//   4. Temperaturen lesen / Read temperatures
//   5. Batterie lesen / Read battery
//   6. BG95 einschalten / Power on BG95
//   7. LTE → MQTT verbinden / Connect LTE → MQTT
//   8. JSON publizieren / Publish JSON
//   9. MQTT trennen, BG95 ausschalten / Disconnect MQTT, power off BG95
//  10. Deep Sleep / Enter Deep Sleep
//
// Serial-Ausgabe-Format (kompatibel mit test.py Dashboard):
//   "Weight: XX.X kg | Temp: XX.XX °C"
//
// Serial output format (compatible with test.py dashboard):
//   "Weight: XX.X kg | Temp: XX.XX °C"
// =============================================================================

#include <Arduino.h>
#include <ArduinoJson.h>

#include "config.h"
#include "sensors.h"
#include "bg95.h"

// =============================================================================
// RTC-SPEICHER / RTC MEMORY
// Werte die den Deep-Sleep überleben / Values that survive Deep Sleep
// =============================================================================

RTC_DATA_ATTR static uint32_t rtcBootCount    = 0;   // Wachzyklus-Zähler / Wake cycle counter
RTC_DATA_ATTR static long     rtcTareOffset   = DEFAULT_TARE_OFFSET;  // Waagen-Offset
RTC_DATA_ATTR static float    rtcCalFactor    = CALIBRATION_FACTOR;   // Kalibrierungsfaktor

// =============================================================================
// HILFSFUNKTIONEN / HELPER FUNCTIONS
// =============================================================================

/**
 * @brief LED blinkt n-mal kurz / LED blinks n times briefly.
 */
static void blinkLED(uint8_t times, uint16_t onMs = 100, uint16_t offMs = 100) {
    for (uint8_t i = 0; i < times; i++) {
        digitalWrite(LED_PIN, HIGH);
        delay(onMs);
        digitalWrite(LED_PIN, LOW);
        if (i < times - 1) delay(offMs);
    }
}

/**
 * @brief Baut den JSON-Payload auf / Builds the JSON payload.
 *
 * @param buffer     Ausgabepuffer / Output buffer
 * @param bufLen     Puffergröße / Buffer size
 * @param weight     Gewicht in kg / Weight in kg
 * @param temps      Temperaturdaten / Temperature data
 * @param battery    Batteriedaten / Battery data
 * @param timestamp  Unix-Timestamp (0 wenn unbekannt) / Unix timestamp (0 if unknown)
 * @return Anzahl der Zeichen (ohne Null-Terminator) / Number of chars (excl null terminator)
 */
static size_t buildJsonPayload(char* buffer, size_t bufLen,
                               float weight,
                               const TemperatureData& temps,
                               const BatteryData& battery,
                               uint32_t timestamp) {
    // ArduinoJson Dokument (statisch = kein Heap-Alloc nötig)
    // Static ArduinoJson document (no heap allocation needed)
    StaticJsonDocument<256> doc;

    doc["hive_id"]   = HIVE_ID;
    doc["timestamp"] = timestamp;

    // Gewicht: NAN → null im JSON / Weight: NAN → null in JSON
    if (isnan(weight)) {
        doc["weight"] = nullptr;
    } else {
        // Auf 3 Nachkommastellen runden / Round to 3 decimal places
        doc["weight"] = roundf(weight * 1000.0f) / 1000.0f;
    }

    // Temperaturen / Temperatures
    if (temps.temp_inside != TEMP_INVALID) {
        doc["temp_inside"] = roundf(temps.temp_inside * 100.0f) / 100.0f;
    } else {
        doc["temp_inside"] = nullptr;
    }

    if (temps.temp_outside != TEMP_INVALID) {
        doc["temp_outside"] = roundf(temps.temp_outside * 100.0f) / 100.0f;
    } else {
        doc["temp_outside"] = nullptr;
    }

    // Batterie / Battery
    doc["battery"]     = roundf(battery.voltage_v * 1000.0f) / 1000.0f;
    doc["battery_pct"] = battery.percent;

    // JSON serialisieren / Serialize JSON
    size_t len = serializeJson(doc, buffer, bufLen);
    return len;
}

// =============================================================================
// KALIBRIERUNGSMODUS / CALIBRATION MODE
// Wird kompiliert wenn -DCALIBRATION_MODE gesetzt ist (platformio.ini: esp32dev_cal)
// Compiled when -DCALIBRATION_MODE is set (platformio.ini: esp32dev_cal)
// =============================================================================

#ifdef CALIBRATION_MODE

/**
 * @brief Kalibrierungsroutine: kontinuierliche Rohwert-Ausgabe.
 *        Calibration routine: continuous raw value output.
 *
 * Ablauf / Procedure:
 *   1. Waage leer tarieren (keine Last) / Tare with empty scale (no load)
 *   2. Bekanntes Gewicht auflegen / Place known weight
 *   3. Rohwert notieren / Note raw value
 *   4. CALIBRATION_FACTOR = Rohwert / Gewicht_in_kg
 *      (mit korrektem Vorzeichen) / (with correct sign)
 */
static void calibrationMode() {
    Serial.println("\n===================================================");
    Serial.println("  KALIBRIERUNGSMODUS / CALIBRATION MODE");
    Serial.println("===================================================");
    Serial.println("Waage leer lassen, dann 't' für Tarierung senden.");
    Serial.println("Place nothing on scale, send 't' for tare.");
    Serial.println("Dann bekanntes Gewicht auflegen (z.B. 10 kg).");
    Serial.println("Then place known weight (e.g. 10 kg).");
    Serial.println("Neuen CALIBRATION_FACTOR = angezeigte_Einheiten / kg");
    Serial.println("New CALIBRATION_FACTOR = displayed_units / kg");
    Serial.println("===================================================\n");

    // Sensoren ohne gespeicherten Offset initialisieren
    // Init sensors without stored offset (raw mode)
    initSensors(0, 1.0f);  // Faktor 1.0 → Rohwerte / Factor 1.0 → raw values

    while (true) {
        // Serielle Eingabe prüfen / Check serial input
        if (Serial.available()) {
            char c = Serial.read();
            if (c == 't' || c == 'T') {
                long offset = performTare();
                Serial.printf("Neuer Offset / New offset: %ld\n", offset);
                Serial.println("Jetzt bekanntes Gewicht auflegen / Now place known weight.");
            }
        }

        // Rohwert ausgeben / Print raw value
        extern HX711 scale;  // Zugriff auf interne Variable ist hier NICHT möglich
        // Stattdessen readWeight() mit cal=1.0 verwenden
        // Cannot access internal variable here; use readWeight() with cal=1.0
        float raw = readWeight();
        if (!isnan(raw)) {
            Serial.printf("Roh / Raw: %.2f Einheiten / units\n", raw);
        }
        delay(500);
    }
}

#endif // CALIBRATION_MODE

// =============================================================================
// SETUP – Hauptfunktion (wird einmal pro Wachzyklus ausgeführt)
// SETUP – Main function (executed once per wake cycle)
// =============================================================================

void setup() {
    // ---- Debug-Serial initialisieren / Initialise debug serial ------------
    Serial.begin(115200);
    delay(100);  // Kurz warten bis Serial stabil / brief wait for serial stability

    rtcBootCount++;

    Serial.println("\n=======================================================");
    Serial.println("  BeeMonitor v1.0 – Hive: " HIVE_ID);
    Serial.printf ("  Boot #%lu\n", (unsigned long)rtcBootCount);
    Serial.println("=======================================================");

    // ---- LED initialisieren / Initialise LED --------------------------------
    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);

    // Einmaliges Blinken beim Start / Single blink on startup
    blinkLED(1, 200);

    // ---- Kalibrierungsmodus prüfen / Check calibration mode ----------------
#ifdef CALIBRATION_MODE
    calibrationMode();  // Kehrt nie zurück / Never returns
#endif

    // =========================================================================
    // SCHRITT 1–3: SENSOREN LESEN / STEPS 1–3: READ SENSORS
    // =========================================================================

    // Sensoren initialisieren (mit gespeicherten RTC-Werten)
    // Init sensors (with stored RTC values)
    initSensors(rtcTareOffset, rtcCalFactor);

    // ---- Gewicht messen / Measure weight ------------------------------------
    Serial.println("\n[Main] === Gewichtsmessung / Weight measurement ===");
    float weight = readWeight();

    // Tare-Offset für nächsten Boot speichern / Save tare offset for next boot
    rtcTareOffset = getScaleOffset();

    // ---- Temperaturen messen / Measure temperatures -----------------------
    Serial.println("\n[Main] === Temperaturmessung / Temperature measurement ===");
    TemperatureData temps = readTemperatures();

    // Innentemperatur für Serial-Ausgabe auswählen (Fallback auf außen)
    // Select inside temperature for serial output (fallback to outside)
    float displayTemp = temps.temp_inside;
    if (displayTemp == TEMP_INVALID) {
        displayTemp = temps.temp_outside;
    }
    if (displayTemp == TEMP_INVALID) {
        displayTemp = 0.0f;  // Letzter Fallback / last fallback
    }

    // ---- Batterie messen / Measure battery ---------------------------------
    Serial.println("\n[Main] === Batteriemessung / Battery measurement ===");
    BatteryData battery = readBattery();

    // =========================================================================
    // SCHRITT 4: SERIELLE AUSGABE FÜR DASHBOARD (test.py kompatibel)
    // STEP 4: SERIAL OUTPUT FOR DASHBOARD (test.py compatible)
    // WICHTIG: Format MUSS exakt "Weight: XX.X kg | Temp: XX.XX °C" sein!
    // IMPORTANT: Format MUST be exactly "Weight: XX.X kg | Temp: XX.XX °C"!
    // =========================================================================

    float displayWeight = isnan(weight) ? 0.0f : weight;

    // Primäre Ausgabe für test.py / Primary output for test.py
    Serial.printf("Weight: %.1f kg | Temp: %.2f °C\n",
                  displayWeight, displayTemp);

    // Erweiterte Debug-Ausgabe / Extended debug output
    Serial.println("\n[Main] === Zusammenfassung / Summary ===");
    Serial.printf("[Main] Gewicht / Weight    : %.3f kg\n", displayWeight);
    Serial.printf("[Main] Temp innen / Inside : %.2f °C\n",
                  (temps.temp_inside  != TEMP_INVALID) ? temps.temp_inside  : 0.0f);
    Serial.printf("[Main] Temp außen / Outside: %.2f °C\n",
                  (temps.temp_outside != TEMP_INVALID) ? temps.temp_outside : 0.0f);
    Serial.printf("[Main] Batterie / Battery  : %.3f V (%d%%)\n",
                  battery.voltage_v, battery.percent);
    if (battery.is_low) {
        Serial.println("[Main] *** WARNUNG: Batterie niedrig! / WARNING: Battery low! ***");
    }

    // =========================================================================
    // SCHRITT 5–8: JSON AUFBAUEN UND ÜBER BG95 SENDEN
    // STEPS 5–8: BUILD JSON AND SEND VIA BG95
    // =========================================================================

    // JSON-Payload aufbauen / Build JSON payload
    // Timestamp: 0 wenn keine Zeitquelle verfügbar (Backend setzt eigenen)
    // Timestamp: 0 if no time source available (backend sets its own)
    char jsonPayload[256];
    size_t jsonLen = buildJsonPayload(jsonPayload, sizeof(jsonPayload),
                                      weight, temps, battery,
                                      0);  // Timestamp vom Backend setzen

    Serial.printf("\n[Main] JSON (%zu Bytes): %s\n", jsonLen, jsonPayload);

    // LED dauerhaft an während Übertragung / LED on during transmission
    digitalWrite(LED_PIN, HIGH);

    bool mqttSuccess = false;
    uint8_t attempt = 0;

    // Wiederholungsversuche / Retry loop
    while (attempt < BG95_CONNECT_RETRIES && !mqttSuccess) {
        attempt++;
        Serial.printf("\n[Main] LTE/MQTT Versuch %d/%d / Attempt %d/%d\n",
                      attempt, BG95_CONNECT_RETRIES, attempt, BG95_CONNECT_RETRIES);

        // BG95 einschalten / Power on BG95
        BG95Status status = bg95PowerOn();
        if (status != BG95Status::OK) {
            Serial.printf("[Main] bg95PowerOn fehlgeschlagen (Code %d) / "
                          "failed (code %d)\n", (int)status, (int)status);
            delay(2000);
            continue;
        }

        // Verbinden / Connect
        status = bg95Connect();
        if (status != BG95Status::OK) {
            Serial.printf("[Main] bg95Connect fehlgeschlagen (Code %d) / "
                          "failed (code %d)\n", (int)status, (int)status);
            bg95PowerOff();
            delay(3000);
            continue;
        }

        // Publizieren / Publish (mit Retry)
        bool published = false;
        for (uint8_t pub = 0; pub < BG95_PUBLISH_RETRIES && !published; pub++) {
            status = bg95PublishMQTT(MQTT_TOPIC, jsonPayload);
            if (status == BG95Status::OK) {
                published = true;
                mqttSuccess = true;
            } else {
                Serial.printf("[Main] Publish Versuch %d fehlgeschlagen / "
                              "attempt %d failed\n", pub + 1, pub + 1);
                delay(1000);
            }
        }

        // Trennen und ausschalten / Disconnect and power off
        bg95Disconnect();
        bg95PowerOff();

        if (!mqttSuccess) {
            delay(5000);  // Kurze Pause vor dem nächsten Versuch / brief pause before next attempt
        }
    }

    // LED ausschalten / Turn off LED
    digitalWrite(LED_PIN, LOW);

    if (mqttSuccess) {
        Serial.println("\n[Main] Daten erfolgreich übertragen / Data successfully transmitted");
        blinkLED(3, 100, 100);  // 3x kurz blinken = Erfolg / 3x short = success
    } else {
        Serial.println("\n[Main] FEHLER: Übertragung fehlgeschlagen! / "
                       "ERROR: Transmission failed!");
        blinkLED(6, 200, 200);  // 6x lang blinken = Fehler / 6x long = error
    }

    // =========================================================================
    // SCHRITT 9: DEEP SLEEP BERECHNEN UND EINLEITEN
    // STEP 9: CALCULATE SLEEP DURATION AND ENTER DEEP SLEEP
    // =========================================================================

    // Schlafdauer: normal oder verlängert bei niedriger Batterie
    // Sleep duration: normal or extended when battery is low
    uint64_t sleepSeconds = battery.is_low ? LOW_BAT_SLEEP_S : SLEEP_INTERVAL_S;

    Serial.printf("\n[Main] Deep Sleep für %llu Sekunden (%llu Minuten)...\n",
                  sleepSeconds, sleepSeconds / 60UL);
    Serial.println("[Main] Gute Nacht / Good night!\n");
    Serial.flush();

    // RTC-Timer konfigurieren und Deep Sleep einleiten
    // Configure RTC timer and enter Deep Sleep
    // Multiplikator: 1.000.000 (Microsekunden) / Multiplier: 1,000,000 (microseconds)
    esp_sleep_enable_timer_wakeup(sleepSeconds * 1000000ULL);
    esp_deep_sleep_start();

    // --- Diese Zeile wird nie erreicht / This line is never reached ---
}

// =============================================================================
// LOOP – Nicht verwendet (Deep Sleep kehrt zu setup() zurück)
// LOOP – Not used (Deep Sleep returns to setup())
// =============================================================================

void loop() {
    // Dieser Zweig wird niemals ausgeführt, da setup() mit esp_deep_sleep_start()
    // endet und nach dem Aufwachen wieder setup() ausgeführt wird.
    //
    // This branch is never executed, as setup() ends with esp_deep_sleep_start()
    // and after waking up, setup() is executed again.
}
