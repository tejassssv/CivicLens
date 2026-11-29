import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Crosshair, ImagePlus, LoaderCircle, LocateFixed, MapPin, Sparkles, Trash2, Upload } from 'lucide-react';
import {
  analyzeImage,
  createComplaint,
  issueTypeForCategory,
  severityLabel,
} from '../services/api.js';

const categories = [
  ['pothole', 'Pothole'],
  ['road_damage', 'Road damage'],
  ['garbage', 'Garbage'],
  ['garbage_accumulation', 'Garbage accumulation'],
  ['water_leakage', 'Water leakage'],
  ['drainage_blockage', 'Drainage blockage'],
  ['streetlight', 'Streetlight failure'],
  ['damaged_infrastructure', 'Infrastructure'],
  ['open_manhole', 'Open manhole'],
  ['other', 'Other'],
];

const presets = [
 { name: 'Main Highway', latitude: 23.2626, longitude: 77.4074 },
 { name: 'Market Square', latitude: 23.2518, longitude: 77.4191 },
 { name: 'Ward 12 Junction', latitude: 23.2742, longitude: 77.3987 },
];

function apiErrorDetail(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join(' ');
  return null;
}

export default function ReportIssuePage({ onNavigateAdmin, onToast, onModeChange, onReportSubmitted }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('pothole');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState(3);
  const [latitude, setLatitude] = useState('23.2599');
  const [longitude, setLongitude] = useState('77.4126');
  const [duplicate, setDuplicate] = useState(null);
  const [confirmed, setConfirmed] = useState(null);

  const priority = useMemo(() => {
    const severityPoints = severity * 14;
    const locationPoints = latitude && longitude ? 12 : 0;
    return Math.min(100, severityPoints + locationPoints + (category === 'pothole' || category === 'water_leakage' ? 12 : 6));
  }, [severity, latitude, longitude, category]);

  function selectFile(nextFile) {
    if (!nextFile) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(nextFile.type)) {
      setError('Choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (nextFile.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller.');
      return;
    }
    setFile(nextFile);
    setPreview(URL.createObjectURL(nextFile));
    setAnalysis(null);
    setDuplicate(null);
    setConfirmed(null);
    setError('');
  }

  async function runAnalysis() {
    if (!file) {
      setError('Select or drop a photo before running AI Vision.');
      return;
    }
    setAnalyzing(true);
    setError('');
    try {
      const result = await analyzeImage(file);
      onModeChange?.(result.mode);
      setAnalysis(result);
      setCategory(result.category || 'other');
      setDescription(result.description || '');
      setSeverity(Number(result.severity) || 3);
    } catch (analysisError) {
      const detail = apiErrorDetail(analysisError);
      setError(detail
        ? `AI analysis failed: ${detail}`
        : 'AI analysis could not be completed. Edit the complaint details manually.');
    } finally {
      setAnalyzing(false);
    }
  }

  function useLocation() {
    if (!navigator.geolocation) {
      setError('Browser geolocation is unavailable. Choose a preset or enter coordinates.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setError('');
      },
      () => setError('Location permission was denied. Choose a preset or enter coordinates.')
    );
  }

  async function submitReport() {
    if (!file) { setError('Add a photo before submitting.'); return; }
    if (!description.trim()) { setError('Add a complaint description.'); return; }
    if (!latitude || !longitude) { setError('Latitude and longitude are required.'); return; }
    setSubmitting(true);
    setError('');
    setDuplicate(null);
    try {
      const payload = new FormData();
      payload.append('image', file);
      payload.append('issue_type', issueTypeForCategory(category));
      payload.append('description', description.trim());
      payload.append('severity', severityLabel(severity));
      payload.append('confidence', String(analysis?.confidence || 0));
      payload.append('latitude', latitude);
      payload.append('longitude', longitude);
      const response = await createComplaint(payload);
      setConfirmed(response.complaint);
      onReportSubmitted?.(response);
      if (response.duplicate_detected) {
        const duplicateId = response.complaint.possible_duplicates[0];
        setDuplicate({ ...response.complaint, id: duplicateId });
      } else {
        onToast('Civic report submitted successfully');
      }
    } catch (submitError) {
      const message = apiErrorDetail(submitError);
      setError(message
        ? `Submission failed: ${message}`
        : 'Submission failed. The backend did not confirm receipt of this report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 lg:px-7">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">Citizen Reporting / 30 sec workflow</p>
          <h1 className="mt-1 font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">New Civic Report</h1>
        </div>
        <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-500 sm:block">CAMERA READY</span>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <AlertTriangle size={16} />{error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-12">
        <section className="xl:col-span-7">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div
              className={`relative flex min-h-[340px] overflow-hidden rounded-xl border-2 border-dashed transition lg:min-h-[470px] ${dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-slate-50'}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files?.[0]); }}
            >
              {preview ? (
                <>
                  <img src={preview} alt="Selected civic issue" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-slate-950/5" />
                  {analyzing && (
                    <>
                      <div className="ai-scan-line" />
                      <div className="absolute left-1/2 top-5 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white shadow-xl">
                        <Sparkles size={13} />AI Vision inspecting infrastructure...
                      </div>
                    </>
                  )}
                  <div className="absolute bottom-3 right-3 z-20 flex gap-2">
                    <button onClick={() => inputRef.current?.click()} className="flex h-9 items-center gap-2 rounded-lg border border-white/50 bg-white/95 px-3 text-xs font-bold text-slate-800 shadow-lg backdrop-blur hover:bg-white">
                      <Upload size={14} />Change Photo
                    </button>
                    <button onClick={() => { setFile(null); setPreview(''); setAnalysis(null); }} className="grid h-9 w-9 place-items-center rounded-lg border border-white/50 bg-white/95 text-slate-600 shadow-lg backdrop-blur hover:text-red-600" aria-label="Remove photo">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="m-auto px-6 text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><ImagePlus size={26} /></span>
                  <h2 className="mt-4 text-sm font-bold text-slate-900">Drop a civic issue photo</h2>
                  <p className="mt-1 text-xs text-slate-500">High-resolution JPG or PNG recommended</p>
                  <button onClick={() => inputRef.current?.click()} className="mt-4 h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-sm hover:border-indigo-300">Choose photo</button>
                </div>
              )}
            </div>
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={(event) => selectFile(event.target.files?.[0])} />
            <button
              onClick={runAnalysis}
              disabled={!file || analyzing}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-sm font-bold text-white shadow-lg shadow-indigo-100 transition hover:from-indigo-700 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {analyzing ? <><LoaderCircle size={17} className="animate-spin" />Inspecting infrastructure...</> : <><Sparkles size={17} />Analyze with Gemini Vision</>}
            </button>
          </div>

          {analysis && (
            <div className={`mt-4 rounded-2xl border p-4 ${analysis.ai_fallback ? 'border-amber-200 bg-amber-50' : 'border-indigo-100 bg-indigo-50/60'}`}>
              {analysis.ai_fallback && <div className="mb-3 flex items-center gap-2 text-xs font-bold text-amber-800"><AlertTriangle size={15} />AI analysis unavailable — select the category manually</div>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{analysis.ai_fallback ? 'Selected category' : 'AI Detection'}</span>
                  <strong className="mt-1 block text-sm text-slate-900">{category.replaceAll('_', ' ')}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{analysis.ai_fallback ? 'AI confidence' : 'Confidence'}</span>
                  <strong className="mt-1 block text-sm tabular-nums text-indigo-700">{analysis.ai_fallback ? 'Unavailable' : `${Math.round((analysis.confidence || 0) * 100)}%`}</strong>
                </div>
              </div>
              {!analysis.ai_fallback && <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${(analysis.confidence || 0) * 100}%` }} />
              </div>}
              <div className="mt-3 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((level) => (
                  <div key={level} className={`h-2 flex-1 rounded-full ${level <= severity ? severity >= 4 ? 'bg-orange-500' : severity === 3 ? 'bg-yellow-400' : 'bg-emerald-500' : 'bg-slate-200'}`} />
                ))}
              </div>
              {!analysis.ai_fallback && analysis.recommended_action && (
                <p className="mt-3 text-xs leading-5 text-slate-700">
                  <strong className="font-semibold text-slate-900">Recommended action: </strong>
                  {analysis.recommended_action}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="xl:col-span-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-4">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Crosshair size={16} /></span>
              <div><h2 className="text-sm font-bold text-slate-900">Complaint Details</h2><p className="text-[10px] text-slate-500">Review and edit AI suggestions</p></div>
            </div>

            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Category</label>
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-400">
              {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>

            <label className="mt-4 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Description</label>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the civic issue, hazard, and nearby landmark..." className="mt-2 min-h-[96px] w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm leading-6 text-slate-800 outline-none focus:border-indigo-400" />

            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between"><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Severity</label><span className="text-[10px] font-bold text-slate-600">{severity}/5 · {severity === 5 ? 'Critical Hazard' : severity === 4 ? 'Serious' : severity === 3 ? 'Moderate' : severity === 2 ? 'Minor' : 'Low Impact'}</span></div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button key={level} onClick={() => setSeverity(level)} className={`h-10 rounded-lg border text-xs font-bold transition ${level === severity ? level >= 4 ? 'border-orange-400 bg-orange-500 text-white' : level === 3 ? 'border-yellow-400 bg-yellow-400 text-slate-900' : 'border-emerald-400 bg-emerald-500 text-white' : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'}`}>
                    {level}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2">
                <span className="text-[10px] font-bold text-indigo-700">Priority Preview</span>
                <strong className="text-lg tabular-nums text-indigo-700">{priority}/100</strong>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between"><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Location</label><button onClick={useLocation} className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-600"><LocateFixed size={13} />Use My Location</button></div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="any" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Latitude" className="h-10 rounded-lg border border-slate-200 px-3 text-xs tabular-nums outline-none focus:border-indigo-400" />
                <input type="number" step="any" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Longitude" className="h-10 rounded-lg border border-slate-200 px-3 text-xs tabular-nums outline-none focus:border-indigo-400" />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {presets.map((preset) => (
                  <button key={preset.name} onClick={() => { setLatitude(String(preset.latitude)); setLongitude(String(preset.longitude)); }} className="flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 text-[9px] font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-700">
                    <MapPin size={10} />{preset.name}
                  </button>
                ))}
              </div>
            </div>

            {duplicate && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex items-start gap-2"><AlertTriangle size={18} className="shrink-0 text-amber-600" /><div><strong className="text-xs text-amber-900">A possible duplicate was found.</strong><p className="mt-1 text-[11px] text-amber-800">Your report was saved and flagged for review; reports are never merged automatically.</p></div></div>
                <button onClick={() => onNavigateAdmin(duplicate.id)} className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-amber-600 text-xs font-bold text-white hover:bg-amber-700">Inspect on Admin Dashboard <ArrowRight size={13} /></button>
              </div>
            )}

            {confirmed && !duplicate && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex items-center gap-2"><CheckCircle2 size={17} className="text-emerald-600" /><div><strong className="block text-[11px] text-emerald-900">Report confirmed</strong><span className="text-[9px] text-emerald-700">{confirmed.id}</span></div></div>
                <button onClick={() => onNavigateAdmin(confirmed.id)} className="text-[10px] font-bold text-indigo-700">View on Admin Dashboard</button>
              </div>
            )}

            <button onClick={submitReport} disabled={submitting} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-lg shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? <><LoaderCircle size={17} className="animate-spin" />Submitting report...</> : 'Submit Civic Report'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
