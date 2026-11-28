import { useEffect, useState } from 'react';
import { getComplaints } from '../services/complaintService.js';

export default function Analytics() {
  const [items,setItems]=useState([]); const [demo,setDemo]=useState(false);
  useEffect(()=>{getComplaints().then(r=>{setItems(r.items);setDemo(r.demo);});},[]);
  const categories=['Pothole','Garbage','Water Leakage','Streetlight','Infrastructure'];
  const values=[31,27,18,14,10];
  const trend=[38,44,41,58,52,67,63,71,82,76,91,96];
  return <>
    <div className="page-header"><div><span className="eyebrow">CIVIC ANALYTICS</span><h1>Scientific view of city performance</h1><p>Understand complaint patterns and citywide resolution performance.</p></div></div>
    {demo&&<div className="demo-banner"><strong>DEMO DATA</strong><span>Analytics use representative sample data until live complaint records are available.</span></div>}
    <section className="analytics-grid">
      <article className="panel"><div className="panel-header"><h2>Complaints by category</h2><button className="text-button">This year</button></div><div className="donut-layout"><div className="donut"/><div className="legend-list">{categories.map((c,i)=><div className="legend-item" key={c}><i style={{background:['#c6f36b','#45d6c3','#e8ba67','#84939d','#5f6e79'][i]}}/><span>{c}</span><strong>{values[i]}%</strong></div>)}</div></div></article>
      <article className="panel"><div className="panel-header"><h2>Severity distribution</h2><button className="text-button">All issues</button></div><div className="chart-wrap"><div className="bar-chart">{[68,92,54,38,82,46,72,88,64,79,58,70].map((v,i)=><div className="bar-column" key={i}><i className={i===5?'lime':''} style={{height:`${v}%`}}/><span>{i+1}</span></div>)}</div></div></article>
      <article className="panel tall"><div className="panel-header"><h2>Monthly complaint trend</h2><button className="text-button">Last 12 months</button></div><div className="chart-wrap" style={{height:420}}><div className="line-chart"><svg viewBox="0 0 600 380" preserveAspectRatio="none"><line className="chart-gridline" x1="0" y1="95" x2="600" y2="95"/><line className="chart-gridline" x1="0" y1="190" x2="600" y2="190"/><line className="chart-gridline" x1="0" y1="285" x2="600" y2="285"/><polyline className="chart-line" points={trend.map((v,i)=>`${i*54.5},${350-v*2.7}`).join(' ')}/></svg><div className="chart-labels"><span>DEC</span><span>MAR</span><span>JUN</span><span>SEP</span><span>NOV</span></div></div></div></article>
      <article className="panel"><div className="panel-header"><h2>Resolution statistics</h2><button className="text-button">Current period</button></div><div className="metric-row"><div className="metric"><strong>{items.filter(i=>i.status==='Resolved').length||146}</strong><span>Resolved</span></div><div className="metric"><strong>{items.filter(i=>i.status==='In Progress').length||38}</strong><span>In progress</span></div><div className="metric"><strong>59%</strong><span>Resolution rate</span></div></div></article>
    </section>
  </>;
}
