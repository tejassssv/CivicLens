const severityStyles = {
  Unknown: 'border-slate-200 bg-slate-50 text-slate-600',
  Low: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Medium: 'border-yellow-200 bg-yellow-50 text-yellow-700',
  High: 'border-red-200 bg-red-50 text-red-700',
};

export default function SeverityBadge({ severity, priorityScore }) {
  const label = ['Low', 'Medium', 'High', 'Unknown'].includes(severity)
    ? severity
    : Number(severity) >= 4 ? 'High' : Number(severity) === 3 ? 'Medium' : 'Low';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-bold ${severityStyles[label]}`}>
      <span>{label}</span>
      {priorityScore != null && <span className="tabular-nums text-slate-700">{priorityScore}/100</span>}
    </span>
  );
}
