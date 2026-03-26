// =============================================================================
// BeeMonitor – Sensormodul / Sensor Module
// =============================================================================
// Implementierung der Sensor-Treiber:
//   - HX711  : 24-Bit ADC für 4x50kg Wägezellen (Wheatstone-Brücke)
//   - DS18B20: Digitale Temperatursensoren (OneWire, 12-Bit)
//   - ADC    : Batteriespannungsmessung mit Spannungsteiler
//
// Implementation of sensor drivers:
//   - HX711  : 24-bit ADC for 4x50 kg load cells (Wheatstone bridge)
//   - DS18B20: Digital temperature sensors (OneWire, 12-bit)
//   - ADC    : Battery voltage measurement with voltage divider
// =============================================================================

#include "sensors.h"
#include "config.h"

#include <HX711.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <math.h>   // NAN, isnan
#include <algorithm> // std::sort

// -----------------------------------------------------------------------------
// MODUL-INTERNE OBJEKTE / MODULE-INTERNAL OBJECTS
// -----------------------------------------------------------------------------

static HX711           scale;
static OneWire         oneWire(ONEWIRE_PIN);
static DallasTemperature sensors(&oneWire);

// Adressen der beiden DS18B20-Sensoren (werden beim Init ermittelt)
// Addresses of both DS18B20 sensors (determined during init)
static DeviceAddress insideThermometer;
static DeviceAddress outsideThermometer;
static uint8_t       numTempSensors = 0;

// -----------------------------------------------------------------------------
// HILFSFUNKTIONEN / HELPER FUNCTIONS
// -----------------------------------------------------------------------------

/**
 * @brief Berechnet den Median eines float-Arrays (sortiert das Array in-place).
 *        Computes the median of a float array (sorts the array in-place).
 */
static float medianFilter(float* arr, uint8_t count) {
    // In-place sortieren / sort in-place
    std::sort(arr, arr + count);

    if (count % 2 == 0) {
        // Gerade Anzahl: Durchschnitt der zwei mittleren Werte
        // Even count: average of two middle values
        return (arr[count / 2 - 1] + arr[count / 2]) / 2.0f;
    } else {
        return arr[count / 2];
    }
}

/**
 * @brief Berechnet Ladestand aus Spannung (lineare Interpolation).
 *        Computes state of charge from voltage (linear interpolation).
 *
 * Einfache lineare Approximation für LiPo-Zellen.
 * Simple linear approximation for LiPo cells.
 */
static uint8_t voltageToPercent(float voltage_v) {
    if (voltage_v >= BATTERY_FULL_V) return 100;
    if (voltage_v <= BATTERY_LOW_V)  return 0;

    // Lineare Interpolation zwischen BATTERY_LOW_V und BATTERY_FULL_V
    // Linear interpolation between BATTERY_LOW_V and BATTERY_FULL_V
    float range   = BATTERY_FULL_V - BATTERY_LOW_V;
    float offset  = voltage_v - BATTERY_LOW_V;
    float percent = (offset / range) * 100.0f;

    return (uint8_t)constrain((int)percent, 0, 100);
}

// -----------------------------------------------------------------------------
// INITIALISIERUNG / INITIALISATION
// -----------------------------------------------------------------------------

void initSensors(long tareOffset, float calFactor) {
    // ---- HX711 initialisieren / Initialise HX711 -------------------------
    Serial.println("[Sensor] HX711 wird initialisiert... / initialising...");
    scale.begin(HX711_DOUT_PIN, HX711_SCK_PIN);

    // Kurze Stabilisierungszeit / Short stabilisation time
    delay(100);

    if (!scale.is_ready()) {
        // Bis zu 3 Sekunden warten / wait up to 3 seconds
        uint32_t t0 = millis();
        while (!scale.is_ready() && (millis() - t0) < 3000) {
            delay(50);
        }
    }

    if (scale.is_ready()) {
        // Gespeicherten Offset und Kalibrierungsfaktor setzen
        // Set stored offset and calibration factor
        scale.set_offset(tareOffset);
        scale.set_scale(calFactor);
        Serial.printf("[Sensor] HX711 bereit. Offset=%ld, Cal=%.2f\n",
                      tareOffset, calFactor);
    } else {
        Serial.println("[Sensor] WARNUNG: HX711 nicht bereit! / WARNING: HX711 not ready!");
    }

    // ---- DS18B20 initialisieren / Initialise DS18B20 ---------------------
    Serial.println("[Sensor] DS18B20 wird initialisiert... / initialising...");
    sensors.begin();
    sensors.setResolution(DS18B20_RESOLUTION);
    sensors.setWaitForConversion(false);  // Nicht-blockierend / non-blocking

    numTempSensors = sensors.getDeviceCount();
    Serial.printf("[Sensor] DS18B20 Sensoren gefunden / found: %d\n", numTempSensors);

    // Adressen der Sensoren ermitteln / Determine sensor addresses
    // Konvention: Sensor 0 = innen, Sensor 1 = außen
    // Convention: sensor 0 = inside, sensor 1 = outside
    if (numTempSensors >= 1) {
        sensors.getAddress(insideThermometer, 0);
        sensors.setResolution(insideThermometer, DS18B20_RESOLUTION);
    }
    if (numTempSensors >= 2) {
        sensors.getAddress(outsideThermometer, 1);
        sensors.setResolution(outsideThermometer, DS18B20_RESOLUTION);
    }

    // ---- ADC Pin konfigurieren / Configure ADC pin -----------------------
    // GPIO 34 ist Input-only auf ESP32 / GPIO 34 is input-only on ESP32
    analogSetAttenuation(ADC_11db);   // Eingangsspannungsbereich bis ~3.6V / input range up to ~3.6V
    analogReadResolution(12);         // 12-Bit Auflösung / 12-bit resolution
    pinMode(BATTERY_PIN, INPUT);
}

// -----------------------------------------------------------------------------
// GEWICHTSMESSUNG / WEIGHT MEASUREMENT
// -----------------------------------------------------------------------------

float readWeight() {
    if (!scale.is_ready()) {
        Serial.println("[Sensor] FEHLER: HX711 nicht bereit! / ERROR: HX711 not ready!");
        return NAN;
    }

    float samples[NUM_SAMPLES];
    uint8_t validCount = 0;

    Serial.print("[Sensor] Gewicht messen / Reading weight: ");

    for (uint8_t i = 0; i < NUM_SAMPLES; i++) {
        // HX711 liefert Rohwert in "Einheiten" / delivers raw value in "units"
        // scale.get_units() gibt kg zurück (nach Anwendung von calFactor)
        // scale.get_units() returns kg (after applying calFactor)
        float raw = scale.get_units(1);

        if (isnan(raw)) {
            Serial.print("X ");
            continue;  // Ungültige Messung überspringen / skip invalid reading
        }

        samples[validCount++] = raw;
        Serial.printf("%.2f ", raw);
        delay(10);  // Kurze Pause zwischen Messungen / short pause between readings
    }

    Serial.println();

    if (validCount < 3) {
        // Zu wenige gültige Werte / Too few valid values
        Serial.printf("[Sensor] FEHLER: Nur %d/%d gültige Werte! / ERROR: Only %d/%d valid samples!\n",
                      validCount, NUM_SAMPLES, validCount, NUM_SAMPLES);
        return NAN;
    }

    float result = medianFilter(samples, validCount);
    Serial.printf("[Sensor] Gewicht (Median) / Weight (median): %.3f kg\n", result);
    return result;
}

// -----------------------------------------------------------------------------
// TEMPERATURMESSUNG / TEMPERATURE MEASUREMENT
// -----------------------------------------------------------------------------

TemperatureData readTemperatures() {
    TemperatureData data = {TEMP_INVALID, TEMP_INVALID, false};

    if (numTempSensors == 0) {
        Serial.println("[Sensor] WARNUNG: Keine DS18B20 Sensoren! / WARNING: No DS18B20 sensors!");
        return data;
    }

    // Konvertierung starten / Start conversion
    sensors.requestTemperatures();

    // Wartezeit abhängig von der Auflösung / Wait time depends on resolution
    // 12-Bit = 750ms, 11-Bit = 375ms, 10-Bit = 188ms, 9-Bit = 94ms
    uint16_t conversionMs = 750;
    if (DS18B20_RESOLUTION == 11) conversionMs = 375;
    else if (DS18B20_RESOLUTION == 10) conversionMs = 188;
    else if (DS18B20_RESOLUTION == 9)  conversionMs = 94;

    delay(conversionMs);

    // Innentemperatur lesen / Read inside temperature
    if (numTempSensors >= 1) {
        float t = sensors.getTempC(insideThermometer);
        if (t != DEVICE_DISCONNECTED_C && t > -55.0f && t < 125.0f) {
            data.temp_inside = t;
            data.valid = true;
            Serial.printf("[Sensor] Innentemperatur / Inside temp: %.2f °C\n", t);
        } else {
            Serial.printf("[Sensor] WARNUNG: Innen-Sensor ungültig (%.2f) / "
                          "WARNING: Inside sensor invalid (%.2f)\n", t, t);
        }
    }

    // Außentemperatur lesen / Read outside temperature
    if (numTempSensors >= 2) {
        float t = sensors.getTempC(outsideThermometer);
        if (t != DEVICE_DISCONNECTED_C && t > -55.0f && t < 125.0f) {
            data.temp_outside = t;
            data.valid = true;
            Serial.printf("[Sensor] Außentemperatur / Outside temp: %.2f °C\n", t);
        } else {
            Serial.printf("[Sensor] WARNUNG: Außen-Sensor ungültig (%.2f) / "
                          "WARNING: Outside sensor invalid (%.2f)\n", t, t);
        }
    } else {
        // Nur ein Sensor → Wert als Innentemperatur behandeln
        // Only one sensor → treat as inside temperature
        Serial.println("[Sensor] Hinweis: Nur 1 Sensor vorhanden / Note: Only 1 sensor found");
    }

    return data;
}

// -----------------------------------------------------------------------------
// BATTERIEMESSUNG / BATTERY MEASUREMENT
// -----------------------------------------------------------------------------

BatteryData readBattery() {
    BatteryData data = {0.0f, 0, false};

    // Mehrere ADC-Messungen mitteln, um Rauschen zu reduzieren
    // Average multiple ADC readings to reduce noise
    uint32_t adcSum = 0;
    for (uint8_t i = 0; i < ADC_SAMPLES; i++) {
        adcSum += analogRead(BATTERY_PIN);
        delay(2);
    }
    float adcMean = (float)adcSum / (float)ADC_SAMPLES;

    // ADC-Wert in Spannung umrechnen / Convert ADC value to voltage
    // V_adc = (adcMean / ADC_RESOLUTION) * ADC_VREF_V
    float v_adc = (adcMean / ADC_RESOLUTION) * ADC_VREF_V;

    // Spannungsteiler kompensieren / Compensate voltage divider
    // V_bat = V_adc * (R_upper + R_lower) / R_lower = V_adc * 3.0
    float v_bat = v_adc * BATTERY_DIVIDER_FACTOR;

    data.voltage_v = v_bat;
    data.percent   = voltageToPercent(v_bat);
    data.is_low    = (v_bat < BATTERY_LOW_V);

    Serial.printf("[Sensor] Batterie / Battery: ADC=%.0f → %.3f V (%d%%) %s\n",
                  adcMean, v_bat, data.percent,
                  data.is_low ? "[NIEDRIG/LOW]" : "[OK]");

    return data;
}

// -----------------------------------------------------------------------------
// HILFSFUNKTIONEN FÜR KALIBRIERUNG / CALIBRATION HELPER FUNCTIONS
// -----------------------------------------------------------------------------

long getScaleOffset() {
    return scale.get_offset();
}

long performTare() {
    Serial.println("[Sensor] Tarierung / Tare: Bitte warten / please wait...");
    scale.tare(20);  // 20 Messungen für die Tarierung / 20 readings for tare
    long offset = scale.get_offset();
    Serial.printf("[Sensor] Neuer Tara-Offset / New tare offset: %ld\n", offset);
    return offset;
}
