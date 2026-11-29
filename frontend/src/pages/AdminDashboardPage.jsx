import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Search } from 'lucide-react';
import ComplaintCard from '../components/ComplaintCard.jsx';
import ComplaintMap from '../components/ComplaintMap.jsx';
import { getComplaints, updateComplaintStatus } from '../services/api.js';

const categoryLabels = {
  pothole: 'Pothole',
  road_damage: 'Road damage',
  garbage: 'Garbage',
  water_leakage: 'Water leakage',
  drainage_blockage: 'Drainage blockage',
  streetlight: 'Streetlight',
  damaged_infrastructure: 'Infrastructure',
  open_manhole: 'Open manhole',
  other: 'Other',
};

export default function AdminDashboardPage({ highlightedComplaintId, onToast, onModeChange, onComplaintsChange }) {
  const [complaints, setComplaints] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState('All');
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState('priority');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adminKey, setAdminKey] = useState('');

  async function refresh(filters = {}) {
    setLoading(true);
    setError('');
    const nextStatus = filters.status ?? status;
    const nextCategory = filters.category ?? category;
    try {
      const result = await getComplaints({
        status: nextStatus,
        category: nextCategory,
        sortBy: filters.sortBy ?? sortBy,
      });
      setComplaints(result.complaints);
      onModeChange(result.mode);
      if (nextStatus === 'All' && nextCategory === 'All') {
        onComplaintsChange?.(result.complaints);
      }
      if (highlightedComplaintId) {
        const highlighted = result.complaints.find((item) => item.id === highlightedComplaintId);
        if (highlighted) setSelected(highlighted);
      } else if (!selected && result.complaints.length) {
        setSelected(result.complaints[0]);
      }
    } catch {
      setError('Complaint data could not be refreshed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (highlightedComplaintId) {
      const highlighted = complaints.find((item) => item.id === highlightedComplaintId);
      if (highlighted) setSelected(highlighted);
    }
  }, [highlightedComplaintId, complaints]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    let items = [...complaints];
    if (status !== 'All') items = items.filter((item) => item.status === status);
    if (category !== 'All') items = items.filter((item) => item.category === category);
    if (term) items = items.filter((item) =>
      item.description?.toLowerCase().includes(term) ||
      item.category?.toLowerCase().includes(term) ||
      item.id?.toLowerCase().includes(term)
    );
    items.sort(sortBy === 'newest'
      ? (a, b) => new Date(b.created_at) - new Date(a.created_at)
      : (a, b) => b.priority_score - a.priority_score
    );
    return items;
  }, [complaints, status, category, search, sortBy]);

  const criticalCount = complaints.filter((item) => item.severity === 'High' || item.priority_score >= 60).length;
  const inProgressCount = complaints.filter((item) => item.status === 'In Progress').length;
  const resolvedCount = complaints.filter((item) => item.status === 'Resolved').length;
  const resolutionRate = complaints.length ? Math.round((resolvedCount / complaints.length) * 100) : 0;

  async function changeStatus(id, nextStatus) {
    if (!adminKey.trim()) {
      onToast('Enter the admin API key before updating a complaint.');
      return;
    }
    const previous = complaints;
    const previousSelected = selected;
    setComplaints((items) => items.map((item) => item.id === id ? { ...item, status: nextStatus } : item));
    setSelected((item) => item?.id === id ? { ...item, status: nextStatus } : item);
    try {
      const result = await updateComplaintStatus(id, nextStatus, adminKey.trim());
      const updated = complaints.map((item) => item.id === id ? result.complaint : item);
      setComplaints(updated);
      setSelected((item) => item?.id === id ? result.complaint : item);
      onModeChange(result.mode);
      onComplaintsChange?.(status === 'All' && category === 'All' ? updated : null);
      onToast(`Complaint status changed to ${nextStatus}`);
    } catch (requestError) {
      setComplaints(previous);
      setSelected(previousSelected);
      onToast(requestError.response?.status === 401
        ? 'The admin API key was rejected.'
        : 'Status update failed.');
    }
  }

  function applyStatus(nextStatus) {
    setStatus(nextStatus);
    refresh({ status: nextStatus });
  }

  function applyCategory(nextCategory) {
    setCategory(nextCategory);
    refresh({ category: nextCategory });
  }

  function applySort(nextSort) {
    setSortBy(nextSort);
  }

  const kpis = [
    { label: 'Total Reports', value: complaints.length, accent: 'text-slate-900', icon: Search },
    { label: 'Critical & High', value: criticalCount, accent: 'text-orange-600', icon: AlertTriangle },
    { label: 'In Progress', value: inProgressCount, accent: 'text-amber-600', icon: RefreshCw },
    { label: 'Resolved', value: `${resolvedCount}`, accent: 'text-emerald-600', icon: CheckCircle2, detail: `${resolutionRate}% resolution rate` },
  ];

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 lg:px-7">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">Authority Command Center</p>
          <h1 className="mt-1 font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Admin Dashboard</h1>
        </div>
        <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Admin API key
          <input
            type="password"
            autoComplete="off"
            value={adminKey}
            onChange={(event) => setAdminKey(event.target.value)}
            placeholder="Required for status updates"
            className="h-9 w-56 rounded-lg border border-slate-200 px-3 text-xs font-normal normal-case tracking-normal text-slate-800 outline-none focus:border-indigo-400"
          />
        </label>
      </div>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <article key={kpi.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{kpi.label}</span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-500"><Icon size={15} /></span>
              </div>
              <strong className={`mt-3 block text-3xl font-bold tabular-nums ${kpi.accent}`}>{kpi.value}</strong>
              {kpi.detail && <span className="mt-1 block text-[10px] font-semibold text-slate-400">{kpi.detail}</span>}
            </article>
          );
        })}
      </section>

      <section className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Submitted', 'Acknowledged', 'In Review', 'In Progress', 'Resolved', 'Rejected'].map((value) => (
              <button key={value} onClick={() => applyStatus(value)} className={`h-9 rounded-lg px-3 text-[10px] font-bold transition ${status === value ? 'bg-indigo-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200'}`}>{value}</button>
            ))}
          </div>
          <select value={category} onChange={(event) => applyCategory(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-700 outline-none">
            <option>All</option>
            {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <div className="flex rounded-lg border border-slate-200 p-0.5">
            <button onClick={() => applySort('priority')} className={`h-8 rounded-md px-3 text-[10px] font-bold ${sortBy === 'priority' ? 'bg-slate-900 text-white' : 'text-slate-500'}`}>Priority First</button>
            <button onClick={() => applySort('newest')} className={`h-8 rounded-md px-3 text-[10px] font-bold ${sortBy === 'newest' ? 'bg-slate-900 text-white' : 'text-slate-500'}`}>Newest First</button>
          </div>
          <div className="relative min-w-0 flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search complaints..." className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-[11px] outline-none focus:border-indigo-400" />
          </div>
          <button onClick={() => refresh()} disabled={loading} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-indigo-600" aria-label="Refresh complaints">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </section>

      {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">{error}</div>}

      <section className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="max-h-[calc(100vh-270px)] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              [1, 2, 3].map((item) => <div key={item} className="h-[156px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)
            ) : filtered.length ? filtered.map((complaint) => (
              <ComplaintCard
                key={complaint.id}
                complaint={complaint}
                selected={selected?.id === complaint.id}
                highlighted={highlightedComplaintId === complaint.id}
                onSelect={setSelected}
                onStatusChange={changeStatus}
              />
            )) : (
              <div className="grid h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white text-center">
                <div><CheckCircle2 size={24} className="mx-auto text-slate-300" /><p className="mt-2 text-xs font-bold text-slate-500">No complaints match your filters</p></div>
              </div>
            )}
          </div>
        </div>
        <div className="lg:col-span-7">
          <ComplaintMap complaints={filtered} selectedComplaint={selected} />
        </div>
      </section>
    </main>
  );
}
