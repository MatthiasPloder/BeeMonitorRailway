# 🐝 BeeMonitor — Intelligentes Bienenstocküberwachungssystem

**Diplomarbeit von Matthias Ploder, 5CHEL**
HTBLuVA Graz–Gösting | Betreuer: DI Tautscher Andreas | 2025/26

---

## Systemübersicht

```
┌─────────────────────┐     LTE-M/MQTT      ┌──────────────────┐     REST API     ┌──────────────────┐
│    ESP32 Sender      │ ──────────────────► │  Backend-Server  │ ◄──────────────► │  React Web-App   │
│                      │                     │                  │                  │                  │
│ • 4x Wägezellen      │                     │ • MQTT Subscriber│                  │ • Dashboard      │
│ • 2x DS18B20         │                     │ • PostgreSQL DB  │                  │ • Gewichtsverlauf│
│ • BG95 LTE Modul     │                     │ • Express REST   │                  │ • Temperatur     │
│ • Solar + LiPo       │                     │ • Docker         │                  │ • Batterie       │
│ • Deep Sleep         │                     │                  │                  │ • CSV Export     │
└─────────────────────┘                     └──────────────────┘                  └──────────────────┘
```

---

## 📁 Projektstruktur

```
beemonitor/
├── esp32/                  # ESP32 Arduino/PlatformIO Firmware
│   ├── platformio.ini
│   └── src/
│       ├── config.h        # Pin-Belegung, MQTT, Timing
│       ├── sensors.h/cpp   # HX711, DS18B20, Batterie
│       ├── bg95.h/cpp      # Quectel BG95 LTE AT-Kommandos
│       └── main.cpp        # Messzyklus + Deep Sleep
│
├── backend/                # Node.js Backend-Server
│   ├── Dockerfile
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── index.js        # Einstiegspunkt
│       ├── app.js          # Express App
│       ├── db.js           # PostgreSQL Verbindung
│       ├── mqtt-subscriber.js  # MQTT → Datenbank
│       ├── schema.sql      # Datenbankschema
│       └── routes/
│           └── hives.js    # REST API Endpunkte
│
├── frontend/               # React Webanwendung
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── App.jsx
│       ├── components/     # Dashboard, History, Layout, ...
│       ├── hooks/          # useApi (mit Auto-Polling)
│       └── utils/          # API-Helpers + Mock-Daten
│
├── docker-compose.yml      # PostgreSQL + Backend
├── SPECS.md                # Technische Spezifikation
└── README.md               # Diese Datei
```

---

## 🔌 ESP32 Pin-Belegung

| Pin    | Funktion              | Komponente        |
|--------|-----------------------|-------------------|
| GPIO 25| HX711 DOUT (Daten)   | Wägezellen-ADC    |
| GPIO 26| HX711 SCK (Takt)     | Wägezellen-ADC    |
| GPIO 4 | OneWire Bus           | 2x DS18B20 Temp.  |
| GPIO 16| UART RX2 (BG95 TX)   | Quectel BG95      |
| GPIO 17| UART TX2 (BG95 RX)   | Quectel BG95      |
| GPIO 27| BG95 PWRKEY           | Quectel BG95      |
| GPIO 34| ADC Batterie          | Spannungsteiler   |
| GPIO 2 | Status-LED            | Onboard LED       |

### Wägezellen-Anschluss (Wheatstone-Brücke → HX711)
- **Gelb** = E+ (Excitation+)
- **Schwarz** = E− (Excitation−)
- **Rot** = Signal (A+ / A−, je nach Position)

---

## 🚀 Schnellstart

### 1. ESP32 Firmware flashen

```bash
cd esp32

# Normal-Modus (Messen + Senden + Deep Sleep)
pio run -e esp32dev -t upload

# Kalibrier-Modus (nur Gewicht lesen, kein Sleep)
pio run -e esp32dev_cal -t upload
```

**Kalibrierung:**
1. Firmware im Kalibrier-Modus flashen
2. Seriellen Monitor öffnen (115200 Baud)
3. `t` drücken zum Tarieren (ohne Last)
4. Bekanntes Gewicht auflegen
5. Kalibrierfaktor in `config.h` anpassen

### 2. Backend starten

```bash
# Mit Docker (empfohlen):
docker-compose up -d

# Oder manuell:
cd backend
cp .env.example .env    # Anpassen!
npm install
npm start
```

Backend läuft auf **http://localhost:3001**

### 3. Frontend starten

```bash
cd frontend
npm install
npm run dev
```

Web-App öffnet sich auf **http://localhost:5173**

Für Produktion:
```bash
npm run build
# dist/ Ordner auf Webserver deployen
```

---

## 🌐 REST API

| Methode | Endpunkt                      | Beschreibung                    |
|---------|-------------------------------|---------------------------------|
| GET     | `/api/hives`                  | Alle Stöcke mit letztem Wert    |
| GET     | `/api/hives/:id/latest`       | Letzte Messung eines Stocks     |
| GET     | `/api/hives/:id/data`         | Historische Daten (from, to)    |
| GET     | `/api/hives/:id/daily`        | Tagesaggregate (30 Tage)        |
| GET     | `/api/hives/:id/weight-delta` | Gewichtsänderung pro Stunde/Tag |
| GET     | `/health`                     | Server-Status                   |

### Beispiel

```bash
# Letzte Messung von hive01
curl http://localhost:3001/api/hives/hive01/latest

# Historische Daten der letzten 7 Tage
curl "http://localhost:3001/api/hives/hive01/data?from=2026-03-18&to=2026-03-25"
```

---

## 📊 Datenbank-Schema

```sql
-- Messdaten
CREATE TABLE hive_data (
    id              SERIAL PRIMARY KEY,
    hive_id         VARCHAR(50) NOT NULL,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    weight          FLOAT,          -- Gewicht in kg
    temp_inside     FLOAT,          -- Brutraumtemperatur °C
    temp_outside    FLOAT,          -- Außentemperatur °C
    battery_voltage FLOAT,          -- Akkuspannung V
    battery_pct     INT,            -- Ladezustand %
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Stöcke (Auto-Registrierung via MQTT)
CREATE TABLE hives (
    id         VARCHAR(50) PRIMARY KEY,
    name       VARCHAR(100),
    location   VARCHAR(200),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 📡 MQTT Datenformat

Topic: `beemonitor/{hive_id}/data`

```json
{
  "hive_id": "hive01",
  "timestamp": 1735584000,
  "weight": 42.315,
  "temp_inside": 34.8,
  "temp_outside": 12.1,
  "battery": 3.87,
  "battery_pct": 72
}
```

---

## ⚡ Energiekonzept

| Zustand          | Strom    | Dauer   | Energie/Zyklus |
|------------------|----------|---------|----------------|
| Deep Sleep       | ~10 µA   | 15 min  | ~2.5 µAh       |
| ESP32 aktiv      | ~80 mA   | ~5 s    | ~0.11 mAh      |
| HX711 Messung    | ~1.5 mA  | ~2 s    | ~0.83 µAh      |
| BG95 LTE aktiv   | ~200 mA  | ~10 s   | ~0.56 mAh      |
| **Gesamt/Zyklus**|          |         | **~2.5 mAh**   |

- 96 Zyklen/Tag → **~240 mAh/Tag**
- Solarpanel liefert ~500 mAh/Tag (Durchschnitt)
- Bei niedrigem Akku: 1h Sleep-Intervall → **~60 mAh/Tag**

---

## 🛠 Technologie-Stack

| Komponente     | Technologie                          |
|----------------|--------------------------------------|
| Mikrocontroller| ESP32 DevKit V1 (Arduino/PlatformIO) |
| Gewichtsmessung| 4x 50kg DMS + HX711 (24-Bit ADC)    |
| Temperatur     | 2x DS18B20 (OneWire, 12-Bit)        |
| Mobilfunk      | Quectel BG95 (LTE-M / NB-IoT)       |
| Protokoll      | MQTT (QoS 1)                         |
| Backend        | Node.js + Express                    |
| Datenbank      | PostgreSQL 15                        |
| Frontend       | React 18 + Vite + Recharts           |
| Styling        | Tailwind CSS                         |
| Deployment     | Docker Compose                       |

---

## 📝 Lizenz

Diplomarbeit © 2026 Matthias Ploder — HTBLuVA Graz–Gösting
