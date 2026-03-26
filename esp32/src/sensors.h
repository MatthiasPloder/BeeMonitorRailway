#pragma once
// =============================================================================
// BeeMonitor – Sensormodul / Sensor Module
// =============================================================================
// Schnittstellen für HX711 Waage, DS18B20 Temperatursensoren und Batterie-ADC.
// Interfaces for HX711 scale, DS18B20 temperature sensors and battery ADC.
// =============================================================================

#include <Arduino.h>

// -----------------------------------------------------------------------------
// DATENSTRUKTUREN / DATA STRUCTURES
// -----------------------------------------------------------------------------

/**
 * @brief Messdaten beider DS18B20-Temperatursensoren.
 *        Measurement data of both DS18B20 temperature sensors.
 *
 * temp_inside  : Innentemperatur des Bienenstocks (°C) / Inside temperature (°C)
 * temp_outside : Außentemperatur                  (°C) / Outside temperature (°C)
 * valid        : true wenn mindestens ein Sensor valide Daten geliefert hat
 *                true if at least one sensor returned valid data
 */
struct TemperatureData {
    float temp_inside;   // °C, TEMP_INVALID wenn Sensor fehlt / if sensor missing
    float temp_outside;  // °C, TEMP_INVALID wenn Sensor fehlt / if sensor missing
    bool  valid;         // false → beide Sensoren ausgefallen / both sensors failed
};

/**
 * @brief Messdaten des Batterie-ADC.
 *        Battery ADC measurement data.
 *
 * voltage_v  : Batteriespannung in Volt / Battery voltage in volts
 * percent    : Ladestand 0–100 % / State of charge 0–100 %
 * is_low     : true wenn Spannung unter BATTERY_LOW_V / true if below threshold
 */
struct BatteryData {
    float   voltage_v;  // [V] Batteriespannung / Battery voltage
    uint8_t percent;    // [%] Ladestand       / State of charge
    bool    is_low;     // true → Niedrig-Batterie-Schlaf nötig / low battery sleep needed
};

// -----------------------------------------------------------------------------
// ÖFFENTLICHE FUNKTIONEN / PUBLIC FUNCTIONS
// -----------------------------------------------------------------------------

/**
 * @brief Initialisiert HX711 und DS18B20-Sensoren.
 *        Initialises HX711 and DS18B20 sensors.
 *
 * Muss einmal pro Wachzyklus vor allen Lesefunktionen aufgerufen werden.
 * Must be called once per wake cycle before any read functions.
 *
 * @param tareOffset  Gespeicherter Tara-Offset aus dem RTC-Speicher.
 *                    Stored tare offset from RTC memory.
 * @param calFactor   Gespeicherter Kalibrierungsfaktor aus dem RTC-Speicher.
 *                    Stored calibration factor from RTC memory.
 */
void initSensors(long tareOffset, float calFactor);

/**
 * @brief Liest das Gewicht mit Medianfilter.
 *        Reads weight with median filter.
 *
 * Nimmt NUM_SAMPLES Messungen, sortiert sie und gibt den Median zurück.
 * Takes NUM_SAMPLES measurements, sorts them and returns the median.
 *
 * @return Gewicht in kg (float). NAN bei Kommunikationsfehler.
 *         Weight in kg (float). NAN on communication error.
 */
float readWeight();

/**
 * @brief Liest Innen- und Außentemperatur vom OneWire-Bus.
 *        Reads inside and outside temperature from the OneWire bus.
 *
 * Unterstützt bis zu 2 DS18B20 auf dem selben Bus.
 * Supports up to 2 DS18B20 on the same bus.
 * Sensor 0 = innen / inside, Sensor 1 = außen / outside
 *
 * @return TemperatureData-Struktur / TemperatureData struct.
 */
TemperatureData readTemperatures();

/**
 * @brief Liest die Batteriespannung über den ADC.
 *        Reads battery voltage via ADC.
 *
 * Mittelt ADC_SAMPLES Messungen und rechnet mit dem Spannungsteiler-Faktor um.
 * Averages ADC_SAMPLES readings and applies voltage divider factor.
 *
 * @return BatteryData-Struktur / BatteryData struct.
 */
BatteryData readBattery();

/**
 * @brief Gibt den aktuellen Tara-Offset des HX711 zurück (für RTC-Speicherung).
 *        Returns the current HX711 tare offset (for RTC storage).
 */
long getScaleOffset();

/**
 * @brief Führt eine neue Tarierung durch und gibt den Offset zurück.
 *        Performs a new tare and returns the offset.
 *
 * Nur im Kalibrierungsmodus / Only in calibration mode.
 */
long performTare();
