import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { getComplaints } from '../services/complaintService.js';

export default function MapExplorer() {
  const [items,setItems]=useState([]); const [demo,setDemo]=useState(false); const [filter,setFilter]=useState('All');
  useEffect(()=>{getComplaints().then(r=>{setItems(r.items);setDemo(r.demo);});},[]);
  const filtered=items.filter(i=>i.latitude!=null&&i.longitude!=null&&(filter==='All'||i.issue_type===filter));
  return <>
    <div className="page-header"><div><span className="eyebrow">GEOSPATIAL INTELLIGENCE</span><h1>CIVIC TERRAIN WORKSTATION</h1><p>Explore complaint density and verify location-based priorities.</p></div></div>
    {demo&&<div className="demo-banner"><strong>DEMO MARKERS</strong><span>Coordinates shown are representative demonstration locations, not live reports.</span></div>}
    <section className="map-layout">
      <MapContainer className="full-map" center={[28.62,77.215]} zoom={12}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap"/>
        {filtered.map((item,index)=><Marker key={item.id||index} position={[item.latitude,item.longitude]}><Popup><strong>{item.issue_type||'Civic issue'}</strong><br/><span>{item.description||'No description'}</span><br/><small>{item.status||'Submitted'} · {item.severity||'Unknown'} severity</small></Popup></Marker>)}
      </MapContainer>
      <aside className="map-sidebar"><div className="panel-header"><h2>Synchronized complaints</h2><strong style={{fontSize:10,color:'#94a3b0'}}>{filtered.length}</strong></div><div className="map-filters">{['All','Pothole','Garbage','Water Leakage','Damaged Streetlight'].map(f=><button key={f} className={`filter-chip ${filter===f?'active':''}`} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="map-list">{filtered.map((item,index)=><button className="map-list-item" key={item.id||index}><i/><span><strong>{item.issue_type||'Civic issue'} · {item.id}</strong><small>{item.location||`${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`}</small></span></button>)}</div></aside>
    </section>
  </>;
}
