import { CheckCircle2, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[2000] flex max-w-[calc(100vw-40px)] items-center gap-3 rounded-xl border border-slate-200 bg-slate-950 px-4 py-3 text-white shadow-2xl">
      <CheckCircle2 size={18} className="text-emerald-400" />
      <span className="text-xs font-semibold">{toast.message}</span>
      <button onClick={onClose} className="ml-2 text-slate-400 hover:text-white" aria-label="Close notification"><X size={15} /></button>
    </div>
  );
}
