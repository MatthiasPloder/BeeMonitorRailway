// =============================================================================
// BeeMonitor – Quectel BG95 LTE-Modem Treiber / BG95 LTE Modem Driver
// =============================================================================
// AT-Befehle Referenz: Quectel BG95 AT Commands Manual V2.0
// AT commands reference: Quectel BG95 AT Commands Manual V2.0
//
// MQTT über eingebaute BG95-Befehle (kein externes Library nötig):
// MQTT via built-in BG95 commands (no external library needed):
//
//   AT+QMTCFG   – MQTT-Parameter konfigurieren / configure MQTT parameters
//   AT+QMTOPEN  – TCP-Verbindung zum Broker öffnen / open TCP to broker
//   AT+QMTCONN  – MQTT CONNECT senden / send MQTT CONNECT
//   AT+QMTPUBEX – MQTT PUBLISH (erweitert für große Payloads)
//                  MQTT PUBLISH (extended for large payloads)
//   AT+QMTDISC  – MQTT DISCONNECT senden / send MQTT DISCONNECT
//   AT+QMTCLOSE – TCP-Verbindung schließen / close TCP connection
// =============================================================================

#include "bg95.h"
#include "config.h"

// BG95 kommuniziert über UART2 / BG95 communicates via UART2
// Serial2: TX = BG95_RX_PIN (GPIO 17), RX = BG95_TX_PIN (GPIO 16)
#define BG95_SERIAL Serial2

// Puffergrösse für AT-Antworten / Buffer size for AT responses
#define AT_BUF_SIZE 512

// Interne Hilfsfunktion: AT-Puffer leeren / Internal helper: flush AT buffer
static void bg95FlushSerial() {
    while (BG95_SERIAL.available()) {
        BG95_SERIAL.read();
    }
}

// Interne Hilfsfunktion: Debug-Ausgabe / Internal helper: debug output
static void bg95Debug(const char* tag, const char* text) {
    Serial.print("[BG95] ");
    Serial.print(tag);
    Serial.print(": ");
    Serial.println(text);
}

// =============================================================================
// bg95WaitResponse
// =============================================================================

size_t bg95WaitResponse(char* buffer, size_t bufLen, uint32_t timeout,
                        const char* waitFor) {
    size_t   pos = 0;
    uint32_t t0  = millis();

    memset(buffer, 0, bufLen);

    while ((millis() - t0) < timeout) {
        while (BG95_SERIAL.available() && pos < (bufLen - 1)) {
            char c = (char)BG95_SERIAL.read();
            buffer[pos++] = c;
        }

        // Wenn waitFor gesetzt → auf diesen String warten
        // If waitFor set → wait for this specific string
        if (waitFor != nullptr && strstr(buffer, waitFor) != nullptr) {
            break;
        }

        // Antwort komplett wenn "OK\r\n", "ERROR" oder gewarteter String
        // Response complete when "OK\r\n", "ERROR" or waited string found
        if (waitFor == nullptr && pos > 0) {
            if (strstr(buffer, "OK\r\n")    != nullptr) break;
            if (strstr(buffer, "ERROR")     != nullptr) break;
            if (strstr(buffer, "+CME ERROR") != nullptr) break;
        }

        delay(10);
    }

    buffer[pos] = '\0';
    return pos;
}

// =============================================================================
// bg95SendAT
// =============================================================================

bool bg95SendAT(const char* cmd, char* response, size_t respLen, uint32_t timeout) {
    bg95FlushSerial();

    // Befehl senden / Send command
    BG95_SERIAL.print(cmd);
    BG95_SERIAL.print("\r\n");

    Serial.printf("[BG95] >>> %s\n", cmd);

    // Antwort lesen / Read response
    size_t bytes = bg95WaitResponse(response, respLen, timeout);

    // Steuerzeichen für die Ausgabe bereinigen / Clean control chars for output
    char printBuf[AT_BUF_SIZE];
    strncpy(printBuf, response, sizeof(printBuf) - 1);
    printBuf[sizeof(printBuf) - 1] = '\0';
    for (char* p = printBuf; *p; p++) {
        if (*p == '\r' || *p == '\n') *p = '|';
    }
    Serial.printf("[BG95] <<< %s\n", printBuf);

    // "OK" in der Antwort? / "OK" in response?
    return (strstr(response, "OK") != nullptr);
}

// =============================================================================
// bg95IsAlive
// =============================================================================

bool bg95IsAlive() {
    char buf[64];
    for (uint8_t i = 0; i < 3; i++) {
        if (bg95SendAT("AT", buf, sizeof(buf), 1000)) {
            return true;
        }
        delay(500);
    }
    return false;
}

// =============================================================================
// bg95PowerOn
// =============================================================================

BG95Status bg95PowerOn() {
    Serial.println("[BG95] Modem einschalten / Powering on modem...");

    // PWRKEY-Pin als Ausgang konfigurieren / Configure PWRKEY pin as output
    pinMode(BG95_PWRKEY_PIN, OUTPUT);
    digitalWrite(BG95_PWRKEY_PIN, HIGH);  // Initialer Zustand: HIGH (inaktiv)

    // UART2 initialisieren / Initialise UART2
    BG95_SERIAL.begin(BG95_BAUD, SERIAL_8N1, BG95_TX_PIN, BG95_RX_PIN);
    delay(300);

    // Prüfen ob Modem bereits läuft / Check if modem is already running
    if (bg95IsAlive()) {
        Serial.println("[BG95] Modem war bereits aktiv / Modem was already active");
        return BG95Status::OK;
    }

    // PWRKEY-Impuls: 500 ms LOW erzeugt Einschalt-Sequenz
    // PWRKEY pulse: 500 ms LOW triggers power-on sequence
    Serial.println("[BG95] PWRKEY-Impuls senden / Sending PWRKEY pulse...");
    digitalWrite(BG95_PWRKEY_PIN, LOW);
    delay(500);
    digitalWrite(BG95_PWRKEY_PIN, HIGH);

    // Warten bis Modem bereit ist (max. 30 Sekunden)
    // Wait until modem is ready (max. 30 seconds)
    Serial.println("[BG95] Warte auf Modem... / Waiting for modem...");
    uint32_t t0 = millis();
    while ((millis() - t0) < BG95_POWER_TIMEOUT_MS) {
        if (bg95IsAlive()) {
            Serial.printf("[BG95] Modem bereit nach %lu ms / Modem ready after %lu ms\n",
                          millis() - t0, millis() - t0);
            return BG95Status::OK;
        }
        delay(500);
    }

    Serial.println("[BG95] FEHLER: Modem antwortet nicht! / ERROR: Modem not responding!");
    return BG95Status::ERR_NOT_READY;
}

// =============================================================================
// bg95PowerOff
// =============================================================================

void bg95PowerOff() {
    Serial.println("[BG95] Modem ausschalten / Powering off modem...");

    // PWRKEY 700 ms LOW halten für ordnungsgemäßes Herunterfahren
    // Hold PWRKEY LOW for 700 ms for graceful shutdown
    digitalWrite(BG95_PWRKEY_PIN, LOW);
    delay(700);
    digitalWrite(BG95_PWRKEY_PIN, HIGH);

    // Warte auf Abschalt-Bestätigung / Wait for power-off confirmation
    char buf[64];
    bg95WaitResponse(buf, sizeof(buf), 3000, "POWERED DOWN");

    BG95_SERIAL.end();
    Serial.println("[BG95] Modem ausgeschaltet / Modem powered off");
}

// =============================================================================
// bg95Connect
// =============================================================================

BG95Status bg95Connect() {
    char buf[AT_BUF_SIZE];
    bool ok;

    // ---- Schritt 1: Echo ausschalten / Step 1: Disable echo ---------------
    // ATE0 verhindert doppelte Ausgabe / ATE0 prevents echo of commands
    ok = bg95SendAT("ATE0", buf, sizeof(buf), BG95_AT_DEFAULT_TIMEOUT_MS);
    if (!ok) {
        Serial.println("[BG95] WARNUNG: ATE0 fehlgeschlagen / WARNING: ATE0 failed");
        // Nicht kritisch / not critical
    }

    // ---- Schritt 2: SIM-Karte prüfen / Step 2: Check SIM card -------------
    ok = bg95SendAT("AT+CPIN?", buf, sizeof(buf), BG95_AT_DEFAULT_TIMEOUT_MS);
    if (!ok || strstr(buf, "+CPIN: READY") == nullptr) {
        Serial.println("[BG95] FEHLER: SIM nicht bereit / ERROR: SIM not ready");
        Serial.printf("[BG95] Antwort / Response: %s\n", buf);
        return BG95Status::ERR_NO_SIGNAL;
    }
    Serial.println("[BG95] SIM bereit / SIM ready");

    // ---- Schritt 3: Netzregistrierung warten / Step 3: Wait for network ---
    // +CREG: 0,1 = registriert im Heimnetz / registered home network
    // +CREG: 0,5 = registriert im Roaming  / registered roaming
    Serial.println("[BG95] Warte auf Netzregistrierung / Waiting for network registration...");
    uint32_t t0 = millis();
    bool registered = false;

    while ((millis() - t0) < BG95_CREG_TIMEOUT_MS) {
        bg95SendAT("AT+CREG?", buf, sizeof(buf), BG95_AT_DEFAULT_TIMEOUT_MS);

        if (strstr(buf, "+CREG: 0,1") != nullptr ||
            strstr(buf, "+CREG: 0,5") != nullptr ||
            strstr(buf, "+CREG: 1,1") != nullptr ||  // 1,x = URC mode
            strstr(buf, "+CREG: 1,5") != nullptr) {
            registered = true;
            break;
        }

        Serial.print(".");
        delay(2000);  // 2 Sekunden zwischen Versuchen / 2 seconds between attempts
    }

    Serial.println();

    if (!registered) {
        Serial.println("[BG95] FEHLER: Keine Netzregistrierung / ERROR: No network registration");
        return BG95Status::ERR_NO_SIGNAL;
    }

    // Signalqualität ausgeben / Print signal quality (informational)
    bg95SendAT("AT+CSQ", buf, sizeof(buf), BG95_AT_DEFAULT_TIMEOUT_MS);
    Serial.printf("[BG95] Signalqualität / Signal quality: %s\n", buf);

    // ---- Schritt 4: MQTT-Version konfigurieren / Step 4: Configure MQTT ---
    // MQTT Protocol Version 4 (MQTTv3.1.1)
    ok = bg95SendAT("AT+QMTCFG=\"version\",0,4", buf, sizeof(buf),
                    BG95_AT_DEFAULT_TIMEOUT_MS);
    if (!ok) {
        Serial.println("[BG95] WARNUNG: QMTCFG fehlgeschlagen / WARNING: QMTCFG failed");
        // Nicht zwingend kritisch / not necessarily critical
    }

    // ---- Schritt 5: MQTT-Socket öffnen / Step 5: Open MQTT socket ---------
    // AT+QMTOPEN=<TCP_connectID>,<host>,<port>
    char cmd[128];
    snprintf(cmd, sizeof(cmd), "AT+QMTOPEN=0,\"%s\",%d", MQTT_BROKER, MQTT_PORT);
    BG95_SERIAL.print(cmd);
    BG95_SERIAL.print("\r\n");
    Serial.printf("[BG95] >>> %s\n", cmd);

    // Warte auf +QMTOPEN: 0,0 (0 = Erfolg / success)
    // Wait for +QMTOPEN: 0,0 (0 = success)
    size_t bytes = bg95WaitResponse(buf, sizeof(buf),
                                     BG95_MQTT_OPEN_TIMEOUT_MS, "+QMTOPEN:");
    Serial.printf("[BG95] <<< %s\n", buf);

    if (strstr(buf, "+QMTOPEN: 0,0") == nullptr) {
        // Fehlercode extrahieren / Extract error code
        Serial.println("[BG95] FEHLER: MQTT-Socket konnte nicht geöffnet werden / "
                       "ERROR: Could not open MQTT socket");
        return BG95Status::ERR_MQTT_OPEN;
    }
    Serial.println("[BG95] MQTT-Socket geöffnet / MQTT socket opened");

    // ---- Schritt 6: MQTT CONNECT / Step 6: MQTT CONNECT ------------------
    // AT+QMTCONN=<TCP_connectID>,<clientID>[,<username>,<password>]
    if (strlen(MQTT_USER) > 0) {
        snprintf(cmd, sizeof(cmd), "AT+QMTCONN=0,\"%s\",\"%s\",\"%s\"",
                 MQTT_CLIENT_ID, MQTT_USER, MQTT_PASS);
    } else {
        snprintf(cmd, sizeof(cmd), "AT+QMTCONN=0,\"%s\"", MQTT_CLIENT_ID);
    }

    BG95_SERIAL.print(cmd);
    BG95_SERIAL.print("\r\n");
    Serial.printf("[BG95] >>> %s\n", cmd);

    // Warte auf +QMTCONN: 0,0,0 (Verbindungsaufbau erfolgreich)
    // Wait for +QMTCONN: 0,0,0 (connection established successfully)
    bytes = bg95WaitResponse(buf, sizeof(buf),
                              BG95_MQTT_CONN_TIMEOUT_MS, "+QMTCONN:");
    Serial.printf("[BG95] <<< %s\n", buf);

    // +QMTCONN: <TCP_connectID>,<result>,<ret_code>
    // result = 0 Paket gesendet / packet sent, ret_code = 0 Verbindung akzeptiert
    if (strstr(buf, "+QMTCONN: 0,0,0") == nullptr) {
        Serial.println("[BG95] FEHLER: MQTT-Verbindung abgelehnt / "
                       "ERROR: MQTT connection refused");
        return BG95Status::ERR_MQTT_CONN;
    }

    Serial.println("[BG95] MQTT verbunden / MQTT connected!");
    return BG95Status::OK;
}

// =============================================================================
// bg95PublishMQTT
// =============================================================================

BG95Status bg95PublishMQTT(const char* topic, const char* payload) {
    char buf[AT_BUF_SIZE];
    char cmd[256];

    size_t payloadLen = strlen(payload);

    // AT+QMTPUBEX=<TCP_connectID>,<msgID>,<qos>,<retain>,<topic>,<msg_len>
    // msgID=0, QoS=1 (mindestens einmal geliefert / at least once delivered)
    // retain=0 (nicht als Retained Message speichern / don't store as retained)
    snprintf(cmd, sizeof(cmd),
             "AT+QMTPUBEX=0,0,1,0,\"%s\",%zu",
             topic, payloadLen);

    BG95_SERIAL.print(cmd);
    BG95_SERIAL.print("\r\n");
    Serial.printf("[BG95] >>> %s\n", cmd);

    // Modem sendet ">" als Prompt, danach Payload schicken
    // Modem sends ">" as prompt, then send payload
    size_t bytes = bg95WaitResponse(buf, sizeof(buf), 5000, ">");

    if (strstr(buf, ">") == nullptr) {
        Serial.println("[BG95] FEHLER: Kein '>' Prompt empfangen / "
                       "ERROR: No '>' prompt received");
        return BG95Status::ERR_MQTT_PUB;
    }

    // Payload senden (KEIN CR/LF nach dem Payload!)
    // Send payload (NO CR/LF after the payload!)
    BG95_SERIAL.print(payload);
    Serial.printf("[BG95] >>> [Payload: %zu Bytes] %s\n", payloadLen, payload);

    // Warte auf +QMTPUBEX: 0,0,0 (Erfolgreich gesendet / successfully published)
    bytes = bg95WaitResponse(buf, sizeof(buf),
                              BG95_PUBLISH_TIMEOUT_MS, "+QMTPUBEX:");
    Serial.printf("[BG95] <<< %s\n", buf);

    // +QMTPUBEX: <TCP_connectID>,<msgID>,<result>
    // result = 0 → Paket erfolgreich gesendet / packet sent successfully
    if (strstr(buf, "+QMTPUBEX: 0,0,0") == nullptr) {
        Serial.println("[BG95] FEHLER: MQTT-Publish fehlgeschlagen / "
                       "ERROR: MQTT publish failed");
        return BG95Status::ERR_MQTT_PUB;
    }

    Serial.println("[BG95] MQTT Publish erfolgreich / MQTT publish successful");
    return BG95Status::OK;
}

// =============================================================================
// bg95Disconnect
// =============================================================================

void bg95Disconnect() {
    char buf[AT_BUF_SIZE];

    Serial.println("[BG95] MQTT trennen / Disconnecting MQTT...");

    // Schritt 1: MQTT DISCONNECT senden / Step 1: Send MQTT DISCONNECT
    // AT+QMTDISC=<TCP_connectID>
    BG95_SERIAL.print("AT+QMTDISC=0\r\n");
    Serial.println("[BG95] >>> AT+QMTDISC=0");
    bg95WaitResponse(buf, sizeof(buf), 5000, "OK");

    delay(200);

    // Schritt 2: TCP-Verbindung schließen / Step 2: Close TCP connection
    // AT+QMTCLOSE=<TCP_connectID>
    BG95_SERIAL.print("AT+QMTCLOSE=0\r\n");
    Serial.println("[BG95] >>> AT+QMTCLOSE=0");
    bg95WaitResponse(buf, sizeof(buf), 5000, "+QMTCLOSE:");

    Serial.println("[BG95] MQTT-Verbindung getrennt / MQTT connection closed");
}
