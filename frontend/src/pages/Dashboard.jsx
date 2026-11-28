import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, MapPin, Plus, Radio } from 'lucide-react';
import { MapContainer, Marker, TileLayer, Popup } from 'react-leaflet';
import { getComplaints } from '../services/complaintService.js';
import { api } from '../services/api.js';

const demoCounts = { total: 248, pending: 64, progress: 38, resolved: 146 };

function Status({ value }) {
  const type = String(value).toLowerCase().replace(/\s/g, '');
  return <span className={`status ${type}`}><i />{value}</span>;
}
function Severity({ value }) {
  const type = String(value).toLowerCase();
  return <span className={`severity ${type}`}><i />{value}</span>;
}

export default function Dashboard() {
  const [items, setItems] = useState([]);
  const [demo, setDemo] = useState(false);
  const [apiStatus, setApiStatus] = useState('CHECKING');
  const [aiStatus, setAiStatus] = useState('UNAVAILABLE');
  useEffect(() => { getComplaints().then(r => { setItems(r.items); setDemo(r.demo); }); }, []);
  useEffect(() => {
    api.get('/health').then(() => setApiStatus('ONLINE')).catch(() => setApiStatus('OFFLINE'));
  }, []);
  const date = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());
  const stats = [
    { label: 'TOTAL ISSUES', value: items.length ? items.length : demoCounts.total, support: '+12 from last month', icon: AlertTriangle },
    { label: 'PENDING ISSUES', value: items.filter(i => i.status === 'Submitted').length || demoCounts.pending, support: 'Awaiting assignment', icon: Clock3 },
    { label: 'IN PROGRESS', value: items.filter(i => i.status === 'In Progress').length || demoCounts.progress, support: 'Across 12 zones', icon: Radio },
    { label: 'RESOLVED ISSUES', value: items.filter(i => i.status === 'Resolved').length || demoCounts.resolved, support: '59% resolution rate', icon: CheckCircle2 },
  ];
  const bars = [42, 64, 48, 78, 56, 88, 72, 92, 68, 76, 58, 82];
  return (
    <>
      <div className="page-header">
        <div><span className="eyebrow">CIVICLENS / CIVIC INFRASTRUCTURE INTELLIGENCE</span><h1>Understand the City. Act on What Matters.</h1><p>An intelligent operational view of civic infrastructure, public issues and resolution activity.</p></div>
        <div className="header-actions"><span className="date-control">{date}</span><Link className="primary-button" to="/report"><Plus size={15} />NEW REPORT</Link></div>
      </div>
      {demo && <div className="demo-banner"><strong>DEMO DATA</strong><span>Live complaint endpoints are unavailable. This dashboard is showing clearly identified sample records.</span></div>}
      <div className="connection-rail">
        <span><i className={apiStatus === 'ONLINE' ? 'online' : ''}/>API <strong>{apiStatus}</strong></span>
        <span><i/>AI ANALYSIS <strong>{aiStatus}</strong></span>
        <span><i/>DATABASE <strong>{demo ? 'UNAVAILABLE' : 'CONNECTED'}</strong></span>
        <span><i className={demo ? 'demo' : 'online'}/>DATA MODE <strong>{demo ? 'DEMO' : 'LIVE'}</strong></span>
      </div>
      <section className="telemetry-strip">
        {stats.map(({ label, value, support }) => (
          <article className="telemetry-cell" key={label}><span className="telemetry-label">{label}</span><strong>{String(value).padStart(3,'0')}</strong><small>{support}</small></article>
        ))}
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-header"><h2>Incident monitoring rail</h2><Link to="/issues">OPEN REGISTRY</Link></div>
          <table className="complaint-table">
            <thead><tr><th>Complaint</th><th>Location</th><th>Severity</th><th>Reported</th><th>Status</th></tr></thead>
            <tbody>
              {items.slice(0,5).map((item, index) => (
                <tr key={item.id || index}><td><div className="issue-name"><span className="mini-thumb"><MapPin size={14} /></span>{item.issue_type || 'Civic issue'}<small style={{display:'none'}}>{item.id}</small></div></td><td>{item.location || `${item.latitude?.toFixed(4)}, ${item.longitude?.toFixed(4)}`}</td><td><Severity value={item.severity || 'Unknown'} /></td><td>{item.created_at ? new Date(item.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric'}) : 'Recently'}</td><td><Status value={item.status || 'Submitted'} /></td></tr>
              ))}
            </tbody>
          </table>
        </article>
        <article className="panel map-panel">
          <div className="panel-header"><h2>City operations map</h2><Link to="/map">Expand</Link></div>
          <MapContainer className="dashboard-map" center={[28.62,77.215]} zoom={12} scrollWheelZoom={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
            {items.filter(i => i.latitude != null && i.longitude != null).map((item,index)=><Marker key={item.id || index} position={[item.latitude,item.longitude]}><Popup><strong>{item.issue_type}</strong><br />{item.description}</Popup></Marker>)}
          </MapContainer>
          <div className="map-key"><span><i />Pothole</span><span><i />Garbage</span><span><i />Infrastructure</span></div>
        </article>
        <article className="panel" style={{gridColumn:'1 / -1'}}>
          <div className="panel-header"><h2>Recent activity</h2><button className="text-button">Last 24 hours</button></div>
          <div className="activity-list">
            {items.slice(0,4).map((item,index)=><div className="activity-item" key={item.id || index}><i className="activity-dot"/><div><strong>{item.status || 'Submitted'} · {item.issue_type || 'Civic issue'}</strong><small>{item.location || 'Location coordinates recorded'}</small></div><time>{item.created_at ? new Date(item.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : 'Recent'}</time></div>)}
          </div>
        </article>
        <div className="bottom-grid">
          <article className="panel"><div className="panel-header"><h2>Issue distribution</h2><button className="text-button">This year</button></div><div className="chart-wrap"><div className="bar-chart">{bars.map((v,i)=><div className="bar-column" key={i}><i className={i===7?'lime':''} style={{height:`${v}%`}}/><span>{['J','F','M','A','M','J','J','A','S','O','N','D'][i]}</span></div>)}</div></div></article>
          <article className="panel"><div className="panel-header"><h2>Resolution trends</h2><button className="text-button">+18.4%</button></div><div className="chart-wrap"><div className="line-chart"><svg viewBox="0 0 600 180" preserveAspectRatio="none"><line className="chart-gridline" x1="0" y1="45" x2="600" y2="45"/><line className="chart-gridline" x1="0" y1="90" x2="600" y2="90"/><line className="chart-gridline" x1="0" y1="135" x2="600" y2="135"/><path className="chart-area" d="M0,145 C60,130 85,110 130,118 S200,70 250,88 S320,128 360,92 S430,58 480,72 S550,30 600,42 L600,180 L0,180 Z"/><path className="chart-line" d="M0,145 C60,130 85,110 130,118 S200,70 250,88 S320,128 360,92 S430,58 480,72 S550,30 600,42"/></svg><div className="chart-labels"><span>JAN</span><span>MAR</span><span>MAY</span><span>JUL</span><span>SEP</span><span>NOV</span></div></div></div></article>
        </div>
      </section>
    </>
  );
}
