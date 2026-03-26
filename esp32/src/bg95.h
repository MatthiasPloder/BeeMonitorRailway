#pragma once
// =============================================================================
// BeeMonitor – Quectel BG95 LTE-Modem Treiber / BG95 LTE Modem Driver
// =============================================================================
// Treiber für das Quectel BG95 LTE-M/NB-IoT Modem über UART.
// Unterstützt MQTT-Verbindung über die eingebauten AT+QMTXXX Befehle.
//
// Driver for Quectel BG95 LTE-M/NB-IoT modem via UART.
// Supports MQTT connection via the built-in AT+QMTXXX commands.
// =============================================================================

#include <Arduino.h>

// -----------------------------------------------------------------------------
// FEHLERCODES / ERROR CODES
// -----------------------------------------------------------------------------

/**
 * @brief Rückgabewerte der BG95-Funktionen / Return values of BG95 functions.
 */
enum class BG95Status : int8_t {
    OK            =  0,  // Erfolg / Success
    ERR_TIMEOUT   = -1,  // AT-Timeout
    ERR_NO_SIGNAL = -2,  // Keine Netzregistrierung / No network registration
    ERR_MQTT_OPEN = -3,  // MQTT-Socket konnte nicht geöffnet werden / MQTT socket open failed
    ERR_MQTT_CONN = -4,  // MQTT-Verbindung fehlgeschlagen / MQTT connection failed
    ERR_MQTT_PUB  = -5,  // MQTT-Publish fehlgeschlagen / MQTT publish failed
    ERR_NOT_READY = -6,  // Modem antwortet nicht / Modem not responding
};

// -----------------------------------------------------------------------------
// ÖFFENTLICHE FUNKTIONEN / PUBLIC FUNCTIONS
// -----------------------------------------------------------------------------

/**
 * @brief Schaltet das BG95 Modem ein.
 *        Powers on the BG95 modem.
 *
 * PWRKEY wird 500 ms auf LOW gezogen. Danach wird auf AT-Antwort gewartet.
 * PWRKEY is pulled LOW for 500 ms. Then waits for AT response.
 *
 * @return BG95Status::OK bei Erfolg / on success.
 */
BG95Status bg95PowerOn();

/**
 * @brief Schaltet das BG95 Modem aus.
 *        Powers off the BG95 modem.
 *
 * PWRKEY wird 700 ms auf LOW gezogen (ordnungsgemäßes Herunterfahren).
 * PWRKEY is pulled LOW for 700 ms (graceful shutdown).
 */
void bg95PowerOff();

/**
 * @brief Sendet einen AT-Befehl und wartet auf eine Antwort.
 *        Sends an AT command and waits for a response.
 *
 * @param cmd      AT-Befehl ohne CR/LF / AT command without CR/LF.
 * @param response Puffer für die Antwort / Buffer for the response.
 * @param respLen  Größe des Puffers / Buffer size.
 * @param timeout  Timeout in Millisekunden / Timeout in milliseconds.
 * @return true wenn "OK" in der Antwort enthalten ist / true if "OK" in response.
 */
bool bg95SendAT(const char* cmd, char* response, size_t respLen, uint32_t timeout);

/**
 * @brief Liest die serielle Antwort des Modems.
 *        Reads the serial response from the modem.
 *
 * @param buffer   Ausgabepuffer / Output buffer.
 * @param bufLen   Puffergröße / Buffer size.
 * @param timeout  Timeout in Millisekunden / Timeout in milliseconds.
 * @param waitFor  Optionaler Teilstring auf den gewartet wird (NULL = beliebig).
 *                 Optional substring to wait for (NULL = any response).
 * @return Anzahl der empfangenen Bytes / Number of bytes received.
 */
size_t bg95WaitResponse(char* buffer, size_t bufLen, uint32_t timeout,
                        const char* waitFor = nullptr);

/**
 * @brief Verbindet das Modem mit dem LTE-Netz und baut eine MQTT-Session auf.
 *        Connects the modem to the LTE network and establishes an MQTT session.
 *
 * AT-Sequenz:
 *   AT → ATE0 → AT+CPIN? → AT+CREG? (bis 0,1 oder 0,5) →
 *   AT+QMTCFG → AT+QMTOPEN → AT+QMTCONN
 *
 * @return BG95Status::OK bei Erfolg / on success.
 */
BG95Status bg95Connect();

/**
 * @brief Sendet eine MQTT-Nachricht.
 *        Publishes an MQTT message.
 *
 * Verwendet AT+QMTPUBEX für Payloads > 1460 Byte (unterstützt bis 10 kB).
 * Uses AT+QMTPUBEX for payloads > 1460 bytes (supports up to 10 kB).
 *
 * @param topic    MQTT-Topic / MQTT topic.
 * @param payload  JSON-Nutzlast / JSON payload.
 * @return BG95Status::OK bei Erfolg / on success.
 */
BG95Status bg95PublishMQTT(const char* topic, const char* payload);

/**
 * @brief Trennt die MQTT-Verbindung und schließt den Socket.
 *        Disconnects MQTT and closes the socket.
 */
void bg95Disconnect();

/**
 * @brief Prüft ob das Modem auf AT-Befehle antwortet.
 *        Checks if the modem responds to AT commands.
 *
 * @return true wenn das Modem erreichbar ist / true if modem is reachable.
 */
bool bg95IsAlive();
