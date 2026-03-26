import { Hexagon, Cpu, Wifi, Database, Monitor, Battery, Thermometer, Weight, Sun } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-bee-text">Über BeeMonitor</h2>
        <p className="text-sm text-bee-muted mt-1">
          Intelligentes Bienenstock-Monitoring System
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-bee-green-pale flex items-center justify-center">
            <Hexagon size={24} className="text-bee-green-dark" fill="#ffd166" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-bee-text">BeeMonitor</h3>
            <p className="text-xs text-bee-muted">Diplomarbeit von Matthias Ploder</p>
          </div>
        </div>
        <p className="text-sm text-bee-muted leading-relaxed">
          BeeMonitor ist ein intelligentes IoT-System zur Überwachung von Bienenstöcken.
          Das System erfasst kontinuierlich Gewicht, Temperatur (innen &amp; außen) sowie
          den Batteriestatus und überträgt die Daten per LTE-M/NB-IoT an ein cloudbasiertes
          Dashboard.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-bee-text mb-4">Hardware-Komponenten</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { icon: Cpu, label: 'ESP32 DevKit V1', desc: 'Mikrocontroller (Espressif)' },
            { icon: Weight, label: 'HX711 + 4× 50kg Wägezellen', desc: 'Wheatstone-Brücke, 24-Bit ADC' },
            { icon: Thermometer, label: '2× DS18B20', desc: 'Digitale Temperatursensoren' },
            { icon: Wifi, label: 'Quectel BG95', desc: 'LTE-M/NB-IoT Modul' },
            { icon: Sun, label: 'Solarpanel + LiPo', desc: '3.7V Batterie mit Laderegler' },
            { icon: Battery, label: 'Spannungsteiler', desc: 'Batterie-Monitoring (ADC)' },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
              <item.icon size={16} className="text-bee-green-dark mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-medium text-bee-text">{item.label}</p>
                <p className="text-[11px] text-bee-muted">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-bee-text mb-4">System-Architektur</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { icon: Cpu, label: 'ESP32 + Sensoren', desc: 'Datenerfassung alle 15 Min.' },
            { icon: Database, label: 'MQTT → PostgreSQL', desc: 'Node.js Backend mit REST API' },
            { icon: Monitor, label: 'React Dashboard', desc: 'Echtzeit-Visualisierung' },
          ].map((item, i) => (
            <div key={item.label} className="text-center p-4 rounded-lg bg-gray-50 relative">
              <div className="w-10 h-10 rounded-lg bg-bee-green-pale flex items-center justify-center mx-auto mb-2">
                <item.icon size={18} className="text-bee-green-dark" />
              </div>
              <p className="text-xs font-medium text-bee-text">{item.label}</p>
              <p className="text-[11px] text-bee-muted mt-0.5">{item.desc}</p>
              {i < 2 && (
                <div className="hidden sm:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 text-bee-muted z-10">
                  →
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-bee-text mb-3">Messzyklus</h3>
        <ol className="space-y-2">
          {[
            'Aufwachen aus Deep Sleep (RTC Timer, alle 15 Min.)',
            'Sensoren initialisieren',
            'Gewicht lesen (10 Proben, Medianfilter)',
            'Temperaturen lesen (DS18B20, 12-Bit)',
            'Batteriespannung lesen (ADC, gemittelt)',
            'BG95 einschalten',
            'LTE → MQTT verbinden',
            'JSON-Datenpaket senden',
            'Trennen → BG95 ausschalten',
            'Deep Sleep aktivieren',
          ].map((step, i) => (
            <li key={i} className="flex items-start gap-3 text-xs text-bee-muted">
              <span className="w-5 h-5 rounded-full bg-bee-green-pale text-bee-green-dark flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <p className="text-xs text-bee-muted text-center py-4">
        BeeMonitor &copy; 2026 — Matthias Ploder &middot; Diplomarbeit
      </p>
    </div>
  );
}
