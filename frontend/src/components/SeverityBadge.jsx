const severityStyles = {
  1: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  2: 'border-lime-200 bg-lime-50 text-lime-700',
  3: 'border-yellow-200 bg-yellow-50 text-yellow-700',
  4: 'border-orange-200 bg-orange-50 text-orange-700',
  5: 'border-red-200 bg-red-50 text-red-700',
};

export default function SeverityBadge({ severity, priorityScore }) {
  const level = Math.max(1, Math.min(5, Number(severity) || 1));
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-bold ${severityStyles[level]}`}>
      <span>S{level}</span>
      {priorityScore != null && <span className="tabular-nums text-slate-700">{priorityScore}/100</span>}
    </span>
  );
}
