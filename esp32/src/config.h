#pragma once
// =============================================================================
// BeeMonitor – Konfiguration / Configuration
// =============================================================================
// Alle Pin-Definitionen, WiFi/MQTT-Einstellungen, Zeitkonstanten und
// Kalibrierungswerte an einem zentralen Ort.
//
// All pin definitions, WiFi/MQTT settings, timing constants and calibration
// values in one central place.
// =============================================================================

#include <stdint.h>

// -----------------------------------------------------------------------------
// HIVE-IDENTIFIKATION / HIVE IDENTIFICATION
// -----------------------------------------------------------------------------
// Eindeutige ID dieses Bienenstocks / Unique ID of this hive
#define HIVE_ID "hive01"

// -----------------------------------------------------------------------------
// PIN-BELEGUNG / PIN ASSIGNMENTS
// -----------------------------------------------------------------------------

// HX711 24-Bit ADC (Wägezellen / Load cells)
#define HX711_DOUT_PIN  25  // GPIO 25 → HX711 DOUT (Datenausgang / data out)
#define HX711_SCK_PIN   26  // GPIO 26 → HX711 SCK  (Takt / clock)

// DS18B20 OneWire-Bus (Temperatursensoren / Temperature sensors)
// 4.7 kΩ Pull-up-Widerstand auf der Leitung erforderlich!
// 4.7 kΩ pull-up resistor required on the line!
#define ONEWIRE_PIN     4   // GPIO 4 → OneWire Bus

// Quectel BG95 LTE-Modem (UART)
// Hinweis: TX/RX aus Sicht des Modems / Note: TX/RX from modem perspective
#define BG95_TX_PIN     16  // GPIO 16 → BG95 TX  (ESP32 RX2 / ESP32 receives)
#define BG95_RX_PIN     17  // GPIO 17 → BG95 RX  (ESP32 TX2 / ESP32 transmits)
#define BG95_PWRKEY_PIN 27  // GPIO 27 → BG95 PWRKEY

// Batterie-ADC / Battery ADC
// Spannungsteiler: 10 kΩ (unten) + 20 kΩ (oben) → Faktor 3.0
// Voltage divider: 10 kΩ (lower) + 20 kΩ (upper) → factor 3.0
#define BATTERY_PIN     34  // GPIO 34 – nur Eingang / input only

// Status-LED / Status LED (eingebaut auf DevKit V1 / built-in on DevKit V1)
#define LED_PIN          2  // GPIO 2 → blaue LED / blue LED

// -----------------------------------------------------------------------------
// WIFI / MQTT-EINSTELLUNGEN (werden für zukünftige OTA-Updates verwendet)
// WIFI / MQTT SETTINGS (used for future OTA updates)
// -----------------------------------------------------------------------------
// HINWEIS: Für den Produktionsbetrieb MQTT-Zugangsdaten aus sicherem Speicher
// laden (z.B. NVS/EEPROM) und NICHT im Klartext hier hinterlegen!
// NOTE: For production, load MQTT credentials from secure storage (e.g. NVS)
// and do NOT store them in plaintext here!

#define MQTT_BROKER   "broker.hivemq.com"   // MQTT-Broker-Hostname / hostname
#define MQTT_PORT     1883                   // MQTT-Port (1883 = unverschlüsselt / unencrypted)
#define MQTT_CLIENT_ID "beemonitor_" HIVE_ID // Client-ID (muss eindeutig sein / must be unique)
#define MQTT_TOPIC    "beemonitor/" HIVE_ID "/data"  // Publish-Topic

// Optionale MQTT-Authentifizierung / Optional MQTT authentication
// Leer lassen für anonymen Zugang / Leave empty for anonymous access
#define MQTT_USER     ""
#define MQTT_PASS     ""

// -----------------------------------------------------------------------------
// SCHLAF- UND TIMING-KONSTANTEN / SLEEP AND TIMING CONSTANTS
// -----------------------------------------------------------------------------

// Normaler Schlafzyklus: 15 Minuten / Normal sleep cycle: 15 minutes
#define SLEEP_INTERVAL_S    900UL

// Verlängerter Schlaf bei niedriger Batterie: 1 Stunde
// Extended sleep when battery is low: 1 hour
#define LOW_BAT_SLEEP_S    3600UL

// BG95 Timeout-Einstellungen (Millisekunden / milliseconds)
#define BG95_POWER_TIMEOUT_MS    30000UL  // Max. Wartezeit beim Einschalten / max wait on power-on
#define BG95_CREG_TIMEOUT_MS     60000UL  // Max. Wartezeit auf Netzregistrierung / max wait for network reg
#define BG95_MQTT_OPEN_TIMEOUT_MS 15000UL // Max. Wartezeit auf QMTOPEN / max wait for QMTOPEN
#define BG95_MQTT_CONN_TIMEOUT_MS 15000UL // Max. Wartezeit auf QMTCONN / max wait for QMTCONN
#define BG95_PUBLISH_TIMEOUT_MS  10000UL  // Max. Wartezeit auf QMTPUBEX / max wait for QMTPUBEX
#define BG95_AT_DEFAULT_TIMEOUT_MS 3000UL // Standard AT-Befehl-Timeout / default AT command timeout

// Anzahl der Wiederholungsversuche / Number of retry attempts
#define BG95_CONNECT_RETRIES  3
#define BG95_PUBLISH_RETRIES  2

// BG95 UART Baudrate
#define BG95_BAUD     115200

// -----------------------------------------------------------------------------
// SENSORKALIBRIERUNG UND -EINSTELLUNGEN
// SENSOR CALIBRATION AND SETTINGS
// -----------------------------------------------------------------------------

// Kalibrierungsfaktor für die Waage (typisch für 4x50kg Wägezellen)
// Calibration factor for the scale (typical for 4x50 kg load cells)
// Positiver Wert → Gewicht ist positiv / Positive value → weight is positive
// Dieser Wert muss für jede Waage individuell kalibriert werden!
// This value must be calibrated individually for each scale!
#define CALIBRATION_FACTOR  (-7050.0f)

// Anzahl der Messwerte für den Medianfilter / Number of samples for median filter
#define NUM_SAMPLES  10

// Spannungsteiler-Verhältnis für die Batteriespannung
// Voltage divider ratio for battery voltage measurement
//   R_upper = 20 kΩ, R_lower = 10 kΩ
//   V_bat = V_adc * (R_upper + R_lower) / R_lower = V_adc * 3.0
#define BATTERY_DIVIDER_FACTOR  3.0f

// ESP32 ADC Referenzspannung / ESP32 ADC reference voltage
#define ADC_VREF_V     3.3f

// ESP32 ADC Auflösung (12 Bit = 4095 Schritte)
// ESP32 ADC resolution (12 bit = 4095 steps)
#define ADC_RESOLUTION 4095.0f

// Anzahl ADC-Messungen für Mittelwertbildung / ADC samples for averaging
#define ADC_SAMPLES    16

// Batterieschwellwerte / Battery threshold voltages (LiPo 3.7V nominal)
#define BATTERY_LOW_V   3.3f   // Kritisch niedrig / critically low
#define BATTERY_FULL_V  4.2f   // Vollgeladen / fully charged

// DS18B20 Temperatursensor-Auflösung / DS18B20 temperature sensor resolution
// 9 = 0.5°C, 10 = 0.25°C, 11 = 0.125°C, 12 = 0.0625°C
// Höhere Auflösung = längere Konvertierungszeit!
// Higher resolution = longer conversion time!
#define DS18B20_RESOLUTION  12

// Ungültige Temperatur (Fehlerkennung) / Invalid temperature (error sentinel)
#define TEMP_INVALID  (-999.0f)

// -----------------------------------------------------------------------------
// RTC-SPEICHER – WERTE DIE DEN DEEP-SLEEP ÜBERLEBEN
// RTC MEMORY – VALUES THAT SURVIVE DEEP SLEEP
// -----------------------------------------------------------------------------
// Diese Werte werden als RTC_DATA_ATTR in main.cpp deklariert.
// They are declared as RTC_DATA_ATTR in main.cpp.
//
// - rtcBootCount       : Anzahl der Wachzyklen / number of wake cycles
// - rtcTareOffset      : Nullpunkt der Waage / scale tare offset
// - rtcCalFactor       : Kalibrierungsfaktor / calibration factor

// Standardwert für Tara-Offset (vor erster Kalibrierung)
// Default tare offset (before first calibration)
#define DEFAULT_TARE_OFFSET  0L
