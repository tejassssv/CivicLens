import { useEffect, useState } from 'react';
import { api } from './services/api.js';

export default function App() {
  const [status, setStatus] = useState('Checking backend…');
  useEffect(() => { api.get('/health').then(r => setStatus(r.data.status)).catch(() => setStatus('Backend unavailable')); }, []);
  return <main className="app"><h1>CivicLens</h1><p>AI-assisted civic issue reporting and resolution.</p><p>Backend status: <strong>{status}</strong></p></main>;
}
