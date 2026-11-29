import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ClipboardList, Contrast, Eye, Moon, Radio, ShieldCheck, Sun, Type } from 'lucide-react';

const themes = [
  { id: 'light', label: 'Light', description: 'Default light interface', icon: Sun },
  { id: 'dark', label: 'Dark', description: 'Low-light interface', icon: Moon },
  { id: 'colorblind', label: 'Colorblind', description: 'Color-vision-safe palette', icon: Eye },
  { id: 'high-contrast', label: 'High Contrast', description: 'Maximum contrast', icon: Contrast },
];

export default function Navbar({ activeTab, setActiveTab, openCount, mode, theme, onThemeChange, uiScale, onUiScaleRequest }) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
  const themeMenuRef = useRef(null);
  const scaleMenuRef = useRef(null);
  const activeTheme = themes.find((option) => option.id === theme) || themes[0];
  const ActiveThemeIcon = activeTheme.icon;
  const scaleOptions = [25, 50, 75, 90, 100, 200, 300];

  useEffect(() => {
    function handlePointerDown(event) {
      if (!themeMenuRef.current?.contains(event.target)) setThemeMenuOpen(false);
      if (!scaleMenuRef.current?.contains(event.target)) setScaleMenuOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setThemeMenuOpen(false);
        setScaleMenuOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-[1000] border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center px-4 lg:px-7">
        <button onClick={() => setActiveTab('report')} className="flex min-w-0 items-center gap-3 text-left" aria-label="CivicLens home">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
            <ShieldCheck size={21} strokeWidth={2.2} />
          </span>
          <span className="hidden sm:block">
            <strong className="block font-['Space_Grotesk'] text-[17px] leading-tight text-slate-900">CivicLens</strong>
            <small className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">AI Civic Command</small>
          </span>
        </button>

        <nav className="mx-auto flex rounded-xl border border-slate-200 bg-slate-100 p-1" aria-label="Primary navigation">
          <button
            onClick={() => setActiveTab('report')}
            className={`flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold transition sm:px-4 ${activeTab === 'report' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <ClipboardList size={15} />
            <span className="hidden sm:inline">Report Issue</span>
            <span className="sm:hidden">Report</span>
          </button>
          <button
            onClick={() => setActiveTab('admin')}
            className={`flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold transition sm:px-4 ${activeTab === 'admin' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Radio size={15} />
            <span className="hidden md:inline">Admin Dashboard</span>
            <span className="md:hidden">Admin</span>
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-indigo-100 px-1 text-[9px] tabular-nums text-indigo-700">{openCount}</span>
          </button>
        </nav>

        <div className="relative mr-2 shrink-0" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setThemeMenuOpen((open) => !open)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
            title="Choose appearance theme"
            aria-label="Choose appearance theme"
            aria-haspopup="menu"
            aria-expanded={themeMenuOpen}
          >
            <ActiveThemeIcon size={16} />
            <span className="hidden text-[10px] font-semibold sm:inline">{activeTheme.label}</span>
            <ChevronDown size={13} className={`transition-transform ${themeMenuOpen ? 'rotate-180' : ''}`} />
          </button>
          {themeMenuOpen && (
            <div className="absolute right-0 top-full z-[1100] mt-2 w-56 border border-slate-200 bg-white p-1 shadow-xl" role="menu" aria-label="Appearance theme">
              {themes.map(({ id, label, description, icon: ThemeIcon }) => (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === id}
                  onClick={() => { onThemeChange(id); setThemeMenuOpen(false); }}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${theme === id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  <ThemeIcon size={16} />
                  <span className="min-w-0 flex-1">
                    <strong className="block text-xs font-semibold">{label}</strong>
                    <small className="mt-0.5 block text-[9px] text-slate-500">{description}</small>
                  </span>
                  {theme === id && <Check size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative mr-2 shrink-0" ref={scaleMenuRef}>
          <button
            type="button"
            onClick={() => setScaleMenuOpen((open) => !open)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
            title="Change text and image size"
            aria-label={`Interface size ${uiScale} percent`}
            aria-haspopup="menu"
            aria-expanded={scaleMenuOpen}
          >
            <Type size={16} />
            <span className="font-mono text-[10px] font-semibold tabular-nums">{uiScale}%</span>
            <ChevronDown size={13} className={`hidden transition-transform sm:block ${scaleMenuOpen ? 'rotate-180' : ''}`} />
          </button>
          {scaleMenuOpen && (
            <div className="absolute right-0 top-full z-[1100] mt-2 w-44 border border-slate-200 bg-white p-1 shadow-xl" role="menu" aria-label="Interface size">
              <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">Text & image size</p>
              {scaleOptions.map((scale) => (
                <button
                  key={scale}
                  type="button"
                  role="menuitemradio"
                  aria-checked={uiScale === scale}
                  onClick={() => { onUiScaleRequest(scale); setScaleMenuOpen(false); }}
                  className={`flex h-9 w-full items-center justify-between px-3 text-left text-xs transition ${uiScale === scale ? 'bg-indigo-50 font-bold text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  <span className="font-mono tabular-nums">{scale}%</span>
                  {uiScale === scale && <Check size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={`flex h-9 items-center gap-2 rounded-full border px-3 text-[11px] font-bold ${mode === 'live' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
          <span className={`h-2 w-2 rounded-full ${mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span className="hidden lg:inline">{mode === 'live' ? 'API Live' : 'Demo Fallback'}</span>
        </div>
      </div>
    </header>
  );
}
