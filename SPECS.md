# BeeMonitor System Specifications

## Hardware Components
- ESP32 DevKit V1 (Espressif)
- HX711 24-Bit ADC for load cells
- 4x 50kg load cells in Wheatstone bridge
- 2x DS18B20 digital temperature sensors (inside + outside)
- Quectel BG95 LTE-M/NB-IoT module (UART)
- Solar panel + LiPo battery (3.7V) + charge controller
- Voltage divider for battery monitoring (10kΩ + 20kΩ)

## Pin Assignment (ESP32)
- GPIO 25 → HX711 DOUT (data)
- GPIO 26 → HX711 SCK (clock)
- GPIO 4  → DS18B20 OneWire bus (with 4.7kΩ pull-up)
- GPIO 16 → BG95 TX (ESP32 RX2)
- GPIO 17 → BG95 RX (ESP32 TX2)
- GPIO 27 → BG95 PWRKEY
- GPIO 34 → Battery ADC (via voltage divider)
- GPIO 2  → Status LED

## Communication
- Protocol: MQTT over LTE-M
- Broker: configurable (default: broker.hivemq.com or own server)
- Topic: beemonitor/{HIVE_ID}/data
- QoS: 1
- Port: 1883 (or 8883 TLS)

## Data Format (JSON)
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

## Measurement Cycle
1. Wake from Deep Sleep (RTC timer, default 15 min)
2. Init sensors
3. Read weight (10 samples, median filter)
4. Read temperatures (DS18B20, 12-bit)
5. Read battery voltage (ADC, averaged)
6. Power on BG95
7. Connect LTE → MQTT
8. Publish JSON
9. Disconnect → Power off BG95
10. Enter Deep Sleep

## Backend
- MQTT Subscriber (Node.js)
- PostgreSQL Database
- REST API (Express.js)
- Endpoints: /api/hives, /api/hives/:id/data, /api/hives/:id/latest

## Frontend (React)
- Dashboard with weight chart, temperature chart
- Live data display (latest values)
- Historical data with date range selector
- Battery status indicator
- Responsive design
- BeeMonitor branding (green/yellow theme)
