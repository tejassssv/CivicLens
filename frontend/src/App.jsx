import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Navbar from './components/Navbar.jsx';
import Toast from './components/Toast.jsx';
import ReportIssuePage from './pages/ReportIssuePage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import { getComplaints, getHealth } from './services/api.js';

export default function App() {
  const [uiScale, setUiScale] = useState(() => {
    try {
      const savedScale = Number(localStorage.getItem('civiclens-ui-scale'));
      return [25, 50, 75, 90, 100, 200, 300].includes(savedScale) ? savedScale : 100;
    } catch {
      return 100;
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      const savedTheme = localStorage.getItem('civiclens-theme');
      return ['light', 'dark', 'colorblind', 'high-contrast'].includes(savedTheme) ? savedTheme : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeTab, setActiveTab] = useState('report');
  const [mode, setMode] = useState('mock');
  const [openCount, setOpenCount] = useState(0);
  const [highlightedComplaintId, setHighlightedComplaintId] = useState(null);
  const [toast, setToast] = useState(null);
  const [pendingScale, setPendingScale] = useState(null);
  const [scaleCountdown, setScaleCountdown] = useState(15);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('civiclens-theme', theme);
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.uiScale = String(uiScale);
    document.documentElement.style.setProperty('--ui-scale', String(uiScale / 100));
    try {
      localStorage.setItem('civiclens-ui-scale', String(uiScale));
    } catch {
      // The selected scale remains active for this session if storage is unavailable.
    }
  }, [uiScale]);

  useEffect(() => {
    if (pendingScale === null) return undefined;
    const deadline = Date.now() + 15000;
    const timer = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setScaleCountdown(secondsLeft);
      if (secondsLeft === 0) {
        document.documentElement.dataset.uiScale = String(uiScale);
        document.documentElement.style.setProperty('--ui-scale', String(uiScale / 100));
        setPendingScale(null);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [pendingScale, uiScale]);

  function requestUiScale(nextScale) {
    if (nextScale === uiScale) return;
    setPendingScale(nextScale);
    setScaleCountdown(15);
    document.documentElement.dataset.uiScale = String(nextScale);
    document.documentElement.style.setProperty('--ui-scale', String(nextScale / 100));
  }

  function keepUiScale() {
    if (pendingScale !== null) setUiScale(pendingScale);
    setPendingScale(null);
  }

  function revertUiScale() {
    document.documentElement.dataset.uiScale = String(uiScale);
    document.documentElement.style.setProperty('--ui-scale', String(uiScale / 100));
    setPendingScale(null);
  }

  useEffect(() => {
    if (pendingScale === null) return undefined;
    function handleEscape(event) {
      if (event.key === 'Escape') revertUiScale();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [pendingScale, uiScale]);

  function showToast(message) {
    setToast({ id: Date.now(), message });
  }

  useEffect(() => {
    async function refreshStatus() {
      const health = await getHealth();
      setMode(health.mode);
      const result = await getComplaints();
      setOpenCount(result.complaints.filter((item) => item.status !== 'Resolved').length);
      setMode(result.mode);
    }
    refreshStatus();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  async function navigateToAdmin(id) {
    setHighlightedComplaintId(id);
    setActiveTab('admin');
    const result = await getComplaints();
    setOpenCount(result.complaints.filter((item) => item.status !== 'Resolved').length);
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
  }

  async function handleComplaintsUpdate(items) {
    if (Array.isArray(items)) {
      setOpenCount(items.filter((item) => item.status !== 'Resolved').length);
      return;
    }
    const list = await getComplaints();
    setOpenCount(list.complaints.filter((item) => item.status !== 'Resolved').length);
    setMode(list.mode);
  }

  async function handleReportSubmitted(result) {
    setMode(result.mode);
    const list = await getComplaints();
    setOpenCount(list.complaints.filter((item) => item.status !== 'Resolved').length);
    setMode(list.mode);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} openCount={openCount} mode={mode} theme={theme} onThemeChange={setTheme} uiScale={pendingScale ?? uiScale} onUiScaleRequest={requestUiScale} />
      {activeTab === 'report' ? (
        <ReportIssuePage
          onNavigateAdmin={navigateToAdmin}
          onToast={showToast}
          onModeChange={handleModeChange}
          onReportSubmitted={handleReportSubmitted}
        />
      ) : (
        <AdminDashboardPage
          highlightedComplaintId={highlightedComplaintId}
          onToast={showToast}
          onModeChange={handleModeChange}
          onComplaintsChange={handleComplaintsUpdate}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
      {pendingScale !== null && createPortal(
        <div
          className="fixed inset-0 z-[3000] grid place-items-center bg-slate-950/70 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) revertUiScale(); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="scale-confirm-title"
            aria-describedby="scale-confirm-description"
            className="w-full max-w-md border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Display size preview</p>
            <h2 id="scale-confirm-title" className="mt-2 text-xl font-bold">Keep this size?</h2>
            <p id="scale-confirm-description" className="mt-2 text-sm leading-6 text-slate-600">
              The interface is previewing at {pendingScale}%. Keep this setting or revert to {uiScale}%.
            </p>
            <p className="mt-3 text-xs tabular-nums text-slate-500">Reverting in {scaleCountdown} seconds unless confirmed.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={revertUiScale} className="h-10 border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                Revert
              </button>
              <button autoFocus onClick={keepUiScale} className="h-10 bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
                Keep changes
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
