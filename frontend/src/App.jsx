import { useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import ReportForm from './components/ReportForm.jsx';
import ReportsFeed from './components/ReportsFeed.jsx';
import { api } from './services/api.js';
import { supabase } from './services/supabase.js';

function upsertReport(list, incoming) {
  const idx = list.findIndex((item) => item.id === incoming.id);
  if (idx === -1) return [incoming, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...incoming };
  return next;
}

export default function App() {
  const [backendStatus, setBackendStatus] = useState('Checking backend…');
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);

  useEffect(() => {
    api
      .get('/health')
      .then((r) => setBackendStatus(r.data.status))
      .catch(() => setBackendStatus('Unavailable'));
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (data.session?.user) {
        setUser(data.session.user);
        return;
      }
      const { data: anonData, error } = await supabase.auth.signInAnonymously();
      if (!active) return;
      if (error) {
        setAuthError(error.message);
      } else {
        setUser(anonData.user ?? anonData.session?.user ?? null);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setAuthError('');
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    supabase
      .from('civic_reports')
      .select('id, title, description, category, status, media_urls, ai_summary, ai_priority_score, created_at')
      .order('created_at', { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (active && data) setReports(data);
        if (active) setLoadingReports(false);
      });

    const channel = supabase
      .channel('civic_reports_live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'civic_reports' },
        (payload) => {
          setReports((prev) => upsertReport(prev, payload.new));
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'civic_reports' },
        (payload) => {
          setReports((prev) => upsertReport(prev, payload.new));
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <main className="app">
      <header className="row-between header">
        <div>
          <h1>CivicLens</h1>
          <p className="muted">AI-assisted civic issue reporting and live triage.</p>
        </div>
        <span className="badge badge-muted">FastAPI: {backendStatus}</span>
      </header>
      <AuthPanel user={user} authError={authError} />
      <ReportForm user={user} onCreated={(row) => setReports((prev) => upsertReport(prev, row))} />
      <ReportsFeed reports={reports} loading={loadingReports} />
    </main>
  );
}
