import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, History, Hexagon, Activity, Info } from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/history', icon: History, label: 'Verlauf' },
  { to: '/about', icon: Info, label: 'Über' },
];

function HoneycombLogo() {
  return (
    <div className="flex items-center gap-3 px-4 py-5">
      <div className="relative">
        <svg
          width="40"
          height="40"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-sm"
        >
          {/* Outer hexagon */}
          <path
            d="M20 2 L35.32 11 L35.32 29 L20 38 L4.68 29 L4.68 11 Z"
            fill="#2d6a4f"
            stroke="#1a5438"
            strokeWidth="0.5"
          />
          {/* Inner hexagon pattern */}
          <path
            d="M20 10 L28 15 L28 25 L20 30 L12 25 L12 15 Z"
            fill="#40916c"
            stroke="#2d6a4f"
            strokeWidth="0.5"
          />
          {/* Honey cell */}
          <path
            d="M20 15 L24 17.5 L24 22.5 L20 25 L16 22.5 L16 17.5 Z"
            fill="#ffd166"
          />
          {/* Bee accent */}
          <circle cx="20" cy="20" r="2" fill="#1a1a2e" opacity="0.6" />
        </svg>
      </div>
      <div>
        <h1 className="text-lg font-bold text-white tracking-tight leading-tight">
          BeeMonitor
        </h1>
        <p className="text-[10px] text-bee-green-lightest tracking-widest uppercase mt-0.5">
          Bienenstock Monitor
        </p>
      </div>
    </div>
  );
}

function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 bottom-0 w-60 bg-bee-green-dark flex flex-col z-30 shadow-lg">
      <HoneycombLogo />

      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-bee-green-lightest hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <item.icon size={18} strokeWidth={2} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Status indicator */}
      <div className="px-4 py-3 border-t border-white/10">
        <div className="flex items-center gap-2 text-xs text-bee-green-lightest">
          <Activity size={12} className="text-green-400 animate-pulse-dot" />
          <span>System aktiv</span>
        </div>
      </div>
    </aside>
  );
}

function MobileHeader({ onMenuToggle, menuOpen }) {
  return (
    <header className="fixed top-0 left-0 right-0 h-14 bg-bee-green-dark flex items-center px-4 z-40 lg:hidden shadow-md">
      <button
        onClick={onMenuToggle}
        className="text-white p-1.5 rounded-md hover:bg-white/10 transition-colors"
        aria-label="Menü öffnen"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          {menuOpen ? (
            <path d="M18 6L6 18M6 6l12 12" />
          ) : (
            <path d="M3 12h18M3 6h18M3 18h18" />
          )}
        </svg>
      </button>
      <div className="flex items-center gap-2 ml-3">
        <Hexagon size={22} className="text-bee-gold" fill="#ffd166" strokeWidth={2} />
        <span className="text-white font-bold text-base">BeeMonitor</span>
      </div>
    </header>
  );
}

function MobileSidebar({ open, onClose }) {
  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 z-40 lg:hidden"
        onClick={onClose}
      />
      <aside className="fixed left-0 top-0 bottom-0 w-60 bg-bee-green-dark flex flex-col z-50 lg:hidden shadow-2xl animate-fade-in">
        <HoneycombLogo />
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-bee-green-lightest hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <item.icon size={18} strokeWidth={2} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}

export default function Layout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-bee-bg">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile header + sidebar */}
      <MobileHeader
        onMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)}
        menuOpen={mobileMenuOpen}
      />
      <MobileSidebar
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Main content */}
      <main className="lg:ml-60 min-h-screen pt-14 lg:pt-0">
        <div className="honeycomb-bg min-h-screen">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {children}
          </div>

          {/* Footer */}
          <footer className="border-t border-gray-200 bg-white/60 backdrop-blur-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="text-xs text-bee-muted">
                BeeMonitor &copy; 2026 &mdash; Matthias Ploder
              </p>
              <p className="text-xs text-bee-muted">
                Diplomarbeit &middot; Intelligentes Bienenstock-Monitoring
              </p>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}


