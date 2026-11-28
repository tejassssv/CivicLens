import { useEffect, useState } from 'react';
import { Grid2X2, List, MapPin } from 'lucide-react';
import { getComplaints, updateComplaintStatus } from '../services/complaintService.js';

function Status({value}) { return <span className={`status ${String(value).toLowerCase().replace(/\s/g,'')}`}><i/>{value}</span>; }
function Severity({value}) { return <span className={`severity ${String(value).toLowerCase()}`}><i/>{value}</span>; }

export default function IssueManagement() {
  const [items,setItems]=useState([]); const [demo,setDemo]=useState(false); const [view,setView]=useState('grid');
  const [search,setSearch]=useState(''); const [category,setCategory]=useState('All'); const [status,setStatus]=useState('All'); const [severity,setSeverity]=useState('All'); const [sort,setSort]=useState('Newest'); const [selected,setSelected]=useState(null); const [notice,setNotice]=useState('');
  useEffect(()=>{getComplaints().then(r=>{setItems(r.items);setDemo(r.demo);setSelected(r.items[0]||null);});},[]);
  let filtered=items.filter(i=>(i.description||i.issue_type||'').toLowerCase().includes(search.toLowerCase())&&(category==='All'||i.issue_type===category)&&(status==='All'||i.status===status)&&(severity==='All'||i.severity===severity));
  if(sort==='Newest') filtered=[...filtered].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  async function changeStatus(value) {
    if(demo){setItems(v=>v.map(i=>i.id===selected.id?{...i,status:value}:i));setSelected(s=>({...s,status:value}));setNotice('Demo status updated locally. Backend is not connected.');return;}
    try { await updateComplaintStatus(selected.id,value); setItems(v=>v.map(i=>i.id===selected.id?{...i,status:value}:i)); setSelected(s=>({...s,status:value}));setNotice('Status updated.'); }
    catch {setNotice('Status update failed. The backend did not confirm the change.');}
  }
  return <>
    <div className="page-header"><div><span className="eyebrow">INCIDENT OPERATIONS</span><h1>CIVIC INCIDENT OPERATIONS</h1><p>Search, prioritize, assign, and resolve city complaints.</p></div></div>
    {demo&&<div className="demo-banner"><strong>DEMO DATA</strong><span>Complaint endpoints are unavailable. Status changes remain local-only.</span></div>}
    {notice&&<div className="demo-banner">{notice}</div>}
    <div className="toolbar">
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search complaints..." />
      <select value={category} onChange={e=>setCategory(e.target.value)}><option>All</option><option>Pothole</option><option>Garbage</option><option>Water Leakage</option><option>Damaged Streetlight</option><option>Damaged Infrastructure</option></select>
      <select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option><option>Submitted</option><option>Assigned</option><option>In Progress</option><option>Resolved</option></select>
      <select value={severity} onChange={e=>setSeverity(e.target.value)}><option>All</option><option>High</option><option>Medium</option><option>Low</option><option>Unknown</option></select>
      <div className="view-toggle"><button className={view==='list'?'active':''} onClick={()=>setView('list')} aria-label="List view"><List size={15}/></button><button className={view==='grid'?'active':''} onClick={()=>setView('grid')} aria-label="Grid view"><Grid2X2 size={15}/></button></div>
    </div>
    <section className="issue-layout">
      {view==='grid'?<div className="issue-grid">{filtered.map(item=><article className="complaint-card" key={item.id} onClick={()=>setSelected(item)}><div className="card-image"><MapPin size={24}/></div><div className="card-body"><div className="card-meta"><span>{item.id}</span><span>{item.created_at?new Date(item.created_at).toLocaleDateString():''}</span></div><h3>{item.issue_type||'Civic issue'}</h3><p>{item.description||'No description provided.'}</p><div className="card-foot"><Severity value={item.severity||'Unknown'}/><Status value={item.status||'Submitted'}/></div></div></article>)}</div>:
      <table className="complaint-table panel"><thead><tr><th>Complaint</th><th>Location</th><th>Severity</th><th>Status</th></tr></thead><tbody>{filtered.map(item=><tr key={item.id} onClick={()=>setSelected(item)}><td><strong>{item.issue_type||'Civic issue'}</strong><br/><small style={{color:'#94a3b0'}}>{item.id}</small></td><td>{item.location||`${item.latitude}, ${item.longitude}`}</td><td><Severity value={item.severity||'Unknown'}/></td><td><Status value={item.status||'Submitted'}/></td></tr>)}</tbody></table>}
      {filtered.length===0&&<div className="empty-state panel">No complaints match these filters.</div>}
      {selected&&<aside className="panel detail-panel"><h2>{selected.issue_type||'Civic issue'}</h2><div className="detail-location">{selected.location||`${selected.latitude}, ${selected.longitude}`}</div><div className="detail-section"><label>Complaint</label><strong style={{fontSize:12}}>{selected.id}</strong></div><div className="detail-section"><label>Description</label><p style={{color:'#b3bebb',fontSize:11,lineHeight:1.6}}>{selected.description||'No description provided.'}</p></div><div className="detail-section"><label>Severity</label><Severity value={selected.severity||'Unknown'}/></div><div className="detail-section"><label>Update status</label><select value={selected.status||'Submitted'} onChange={e=>changeStatus(e.target.value)}><option>Submitted</option><option>Assigned</option><option>In Progress</option><option>Resolved</option></select></div></aside>}
    </section>
  </>;
}
