import { useState } from 'react';
import { supabase } from '../services/supabase.js';

export default function AuthPanel({ user, authError }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage('Account created. Check your email to confirm, then sign in.');
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    await supabase.auth.signOut();
    setBusy(false);
  }

  if (user) {
    return (
      <section className="card auth-bar">
        <div>
          <span className="badge badge-ok">
            {user.is_anonymous ? 'Guest Session' : 'Authenticated'}
          </span>{' '}
          <strong>{user.email || `Guest (${user.id.slice(0, 8)})`}</strong>
        </div>
        {!user.is_anonymous && (
          <button type="button" className="btn btn-secondary" onClick={handleSignOut} disabled={busy}>
            Sign out
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="card">
      {authError && (
        <p className="msg-error" style={{ marginBottom: '0.75rem' }}>
          Guest sign-in unavailable: {authError} (Enable Anonymous Sign-Ins in Supabase Studio → Authentication → Providers, or sign in below.)
        </p>
      )}
      <div className="row-between">
        <h2>{mode === 'signin' ? 'Sign In to Report' : 'Create Citizen Account'}</h2>
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            setError('');
            setMessage('');
          }}
        >
          {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
        </button>
      </div>
      <form className="form-grid" onSubmit={handleSubmit}>
        {mode === 'signup' && (
          <label>
            Full name
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="citizen@example.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
        </label>
        {error && <p className="msg-error">{error}</p>}
        {message && <p className="msg-ok">{message}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Working…' : mode === 'signin' ? 'Sign In' : 'Sign Up'}
        </button>
      </form>
    </section>
  );
}
