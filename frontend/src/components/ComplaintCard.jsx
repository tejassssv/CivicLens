import { Clock3, MapPin, Users } from 'lucide-react';
import SeverityBadge from './SeverityBadge.jsx';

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

const statusStyles = {
  Submitted: 'bg-slate-100 text-slate-700',
  Acknowledged: 'bg-blue-50 text-blue-700',
  'In Review': 'bg-violet-50 text-violet-700',
  'In Progress': 'bg-amber-50 text-amber-700',
  Resolved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-rose-50 text-rose-700',
};

export default function ComplaintCard({ complaint, selected, highlighted, onSelect, onStatusChange }) {
  const ring = highlighted
    ? 'ring-2 ring-indigo-500 ring-offset-2'
    : selected
      ? 'ring-2 ring-indigo-300'
      : '';
  return (
    <article
      onClick={() => onSelect(complaint)}
      className={`cursor-pointer rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md ${ring}`}
    >
      <div className="flex gap-3">
        {complaint.image_url ? (
          <img src={complaint.image_url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="h-20 w-20 shrink-0 rounded-xl bg-slate-100" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-600">{categoryLabels[complaint.category] || complaint.category}</span>
            <SeverityBadge severity={complaint.severity} priorityScore={complaint.priority_score} />
          </div>
          <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-slate-800">{complaint.description}</p>
          <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
            {complaint.duplicate_count > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-1 font-bold text-indigo-700">
                <Users size={10} />+{complaint.duplicate_count} reports
              </span>
            )}
            <span className={`rounded-full px-2 py-1 font-bold ${statusStyles[complaint.status] || statusStyles.Submitted}`}>{complaint.status}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
        <span className="flex min-w-0 items-center gap-1 text-[9px] tabular-nums text-slate-500">
          <MapPin size={10} />{Number(complaint.latitude).toFixed(4)}, {Number(complaint.longitude).toFixed(4)}
        </span>
        <span className="flex items-center gap-1 text-[9px] text-slate-400">
          <Clock3 size={10} />{new Date(complaint.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <select
        value={complaint.status}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => { event.stopPropagation(); onStatusChange(complaint.id, event.target.value); }}
        className="mt-2 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-bold text-slate-700 outline-none focus:border-indigo-400"
        aria-label={`Update status for complaint ${complaint.id}`}
      >
        <option>Submitted</option>
        <option>Acknowledged</option>
        <option>In Review</option>
        <option>In Progress</option>
        <option>Resolved</option>
        <option>Rejected</option>
      </select>
    </article>
  );
}
