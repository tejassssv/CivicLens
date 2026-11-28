import { useRef, useState } from 'react';
import { Check, ImagePlus, LoaderCircle, LocateFixed, Trash2, Upload } from 'lucide-react';
import { analyzeImage } from '../services/aiService.js';
import { createComplaint } from '../services/complaintService.js';

const categories = ['Pothole','Garbage accumulation','Water leakage','Damaged streetlight','Damaged Infrastructure','Other'];

export default function ReportIssue() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [demo, setDemo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ description:'', issue_type:'Pothole', location:'', latitude:'', longitude:'' });

  function selectFile(next) {
    if (!next || !next.type.startsWith('image/')) return;
    setFile(next); setPreview(URL.createObjectURL(next)); setAnalysis(null); setError('');
  }
  function update(key, value) { setForm(v => ({...v,[key]:value})); }

  async function runAnalysis() {
    if (!file) { setError('Select an image before requesting AI analysis.'); return; }
    setAnalyzing(true); setError('');
    try {
      const result = await analyzeImage(file);
      setAnalysis(result.data); setDemo(result.demo);
    } catch {
      setDemo(true);
      setAnalysis({ issue_type:'Pothole', description:'Potential road surface damage detected in uploaded image. Review before submission.', severity:'Medium', confidence:0.82 });
    } finally { setAnalyzing(false); }
  }
  async function submit() {
    if (!form.description.trim()) { setError('Add a description before submitting.'); return; }
    if (!form.latitude || !form.longitude) { setError('Latitude and longitude are required.'); return; }
    setSubmitting(true); setError('');
    try {
      const payload = new FormData();
      if (file) payload.append('image', file);
      payload.append('description', form.description);
      payload.append('issue_type', analysis?.issue_type || form.issue_type);
      payload.append('latitude', form.latitude);
      payload.append('longitude', form.longitude);
      const data = await createComplaint(payload);
      setConfirmed({ id:data.id || data.complaint_id || 'Pending', issue:analysis?.issue_type || form.issue_type, status:data.status || 'Submitted' });
    } catch {
      setError('Submission failed. The backend did not confirm receipt of this report.');
    } finally { setSubmitting(false); }
  }

  if (confirmed) return <div className="confirmation"><div className="confirmation-icon"><Check size={28}/></div><span className="eyebrow">STAGE 04 / SUBMISSION CONFIRMED</span><h2>Your observation is in the system.</h2><p>The complaint has been accepted and is ready for operational review.</p><div className="confirmation-card"><div><span>Complaint ID</span><strong>{confirmed.id}</strong></div><div><span>Category</span><strong>{confirmed.issue}</strong></div><div><span>Location</span><strong>{form.location || `${form.latitude}, ${form.longitude}`}</strong></div><div><span>Status</span><strong>{confirmed.status}</strong></div><div><span>Submission time</span><strong>{new Date().toLocaleString()}</strong></div></div><button className="secondary-button" onClick={()=>setConfirmed(null)}>Create another observation</button></div>;

  return <>
    <div className="page-header"><div><span className="eyebrow">NEW CIVIC OBSERVATION</span><h1>Capture the issue. Let intelligence do the analysis.</h1><p>Secure field reporting with human-reviewed AI classification.</p></div></div>
    <div className="steps"><div className="step active"><span className="step-number">01</span>Image capture</div><div className="step active"><span className="step-number">02</span>Issue details</div><div className="step"><span className="step-number">03</span>AI analysis</div><div className="step"><span className="step-number">04</span>Submission</div></div>
    {error && <div className="error-state" style={{minHeight:42,marginBottom:12,color:'#ff9c9c',border:'1px solid rgba(255,124,124,.25)',borderRadius:7}}>{error}</div>}
    <section className="report-layout">
      <article className="panel" style={{padding:12}}>
        {preview ? <div className="image-preview"><img src={preview} alt="Selected issue preview"/><div className="image-actions"><button className="icon-button" onClick={()=>inputRef.current?.click()} title="Replace"><Upload size={15}/></button><button className="icon-button" onClick={()=>{setFile(null);setPreview('');setAnalysis(null)}} title="Remove"><Trash2 size={15}/></button></div></div> :
          <div className={`uploader ${dragging?'dragging':''}`} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);selectFile(e.dataTransfer.files[0])}}>
            <div className="uploader-inner"><div className="upload-icon"><ImagePlus size={24}/></div><h3>Upload issue image</h3><p>Drag and drop, or choose an image from your device.</p><button className="secondary-button" onClick={()=>inputRef.current?.click()}>Choose image</button></div>
          </div>}
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={e=>selectFile(e.target.files[0])}/>
      </article>
      <article className="panel form-panel">
        <div className="form-grid">
          <div className="field full"><label>Description</label><textarea value={form.description} onChange={e=>update('description',e.target.value)} placeholder="Describe what happened, risks, and nearby landmarks"/></div>
          <div className="field"><label>Issue category</label><select value={analysis?.issue_type || form.issue_type} onChange={e=>update('issue_type',e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></div>
          <div className="field"><label>Location</label><input value={form.location} onChange={e=>update('location',e.target.value)} placeholder="Area or landmark"/></div>
          <div className="field"><label>Latitude</label><input type="number" step="any" value={form.latitude} onChange={e=>update('latitude',e.target.value)} placeholder="28.6139"/></div>
          <div className="field"><label>Longitude</label><input type="number" step="any" value={form.longitude} onChange={e=>update('longitude',e.target.value)} placeholder="77.2090"/></div>
        </div>
        <div className="analysis-panel">
          <div className="analysis-head"><h3>AI issue analysis</h3><div className={`ai-status ${analyzing?'loading':''}`}><i/>{analyzing?'Analyzing image':analysis?(demo?'DEMO MODE':'Analysis complete'):'Awaiting analysis'}</div></div>
          {analyzing ? <><div className="loading-lines"><div className="loading-line"/><div className="loading-line"/><div className="loading-line"/></div><p style={{color:'#94a3b0',fontSize:11}}>Examining image... Identifying civic issue... Estimating severity...</p></> :
          analysis ? <><div className="analysis-body"><div className="analysis-stat"><span>Detected category</span><strong>{analysis.issue_type}</strong></div><div className="analysis-stat"><span>Severity</span><strong>{analysis.severity}</strong></div><div className="analysis-stat"><span>Confidence</span><strong>{analysis.confidence != null ? `${Math.round(analysis.confidence*100)}%`:'Not provided'}</strong></div></div><textarea value={analysis.description} onChange={e=>setAnalysis(v=>({...v,description:e.target.value}))} style={{width:'100%',minHeight:70,padding:10,borderRadius:7,border:'1px solid var(--line)',background:'#0f161e',color:'#edf2ef'}}/></> :
          <p style={{color:'#94a3b0',fontSize:11,marginBottom:0}}>Upload an image to request an assessment. AI results remain estimates requiring human review.</p>}
        </div>
        <div className="submit-row"><button className="secondary-button" onClick={runAnalysis} disabled={analyzing}>{analyzing?<LoaderCircle size={15}/>:<LocateFixed size={15}/>}Analyze Issue with AI</button><button className="primary-button" onClick={submit} disabled={submitting}>{submitting?'Submitting...':'Submit report'}</button></div>
      </article>
    </section>
  </>;
}
