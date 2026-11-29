import { useRef, useState } from 'react';
import { supabase } from '../services/supabase.js';

const CATEGORIES = [
  'Pothole',
  'Garbage',
  'Water Leakage',
  'Broken Streetlight',
  'Damaged Infrastructure',
  'Other',
];

export default function ReportForm({ user, onCreated }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [latitude, setLatitude] = useState('28.6139');
  const [longitude, setLongitude] = useState('77.2090');
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const fileInputRef = useRef(null);

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setError('');
      },
      (err) => setError(err.message || 'Unable to retrieve location'),
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return;

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setError('Latitude and longitude must be valid numbers.');
      return;
    }

    setSubmitting(true);
    setError('');
    setStatusNote('Uploading media…');

    try {
      const mediaUrls = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatusNote(`Uploading photo ${i + 1} of ${files.length}…`);
        const path = `${user.id}/${Date.now()}-${i}-${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from('report-media')
          .upload(path, file, { contentType: file.type || undefined, upsert: false });
        if (uploadError) throw uploadError;

        const { data: pub } = supabase.storage.from('report-media').getPublicUrl(path);
        mediaUrls.push(pub.publicUrl);
      }

      setStatusNote('Submitting report…');
      const { data: inserted, error: insertError } = await supabase
        .from('civic_reports')
        .insert({
          reporter_id: user.id,
          title: title.trim(),
          description: description.trim(),
          category,
          status: 'open',
          location: `SRID=4326;POINT(${lng} ${lat})`,
          media_urls: mediaUrls,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      onCreated?.(inserted);
      setTitle('');
      setDescription('');
      setCategory('Other');
      setFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusNote('Report submitted! Waiting for live AI triage…');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report');
      setStatusNote('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <h2>Submit Civic Report</h2>
      {!user ? (
        <p className="muted">Sign in above to upload photos and file a report.</p>
      ) : (
        <form className="form-grid" onSubmit={handleSubmit}>
          <label>
            Title
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Deep pothole near main intersection"
            />
          </label>
          <label>
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the hazard, size, and nearby landmarks…"
            />
          </label>
          <div className="row-2">
            <label>
              Initial Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Photos (optional, max 10 MB each — {files.length} selected)
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  if (picked.length > 0) {
                    setFiles((prev) => [...prev, ...picked]);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {files.length > 0 && (
            <div className="badges">
              {files.map((file, idx) => (
                <span key={`${file.name}-${idx}`} className="badge badge-muted">
                  {file.name}{' '}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== idx))}
                    aria-label={`Remove ${file.name}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="row-3">
            <label>
              Latitude
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
            </label>
            <label>
              Longitude
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </label>
            <div className="align-end">
              <button type="button" className="btn btn-secondary" onClick={handleUseMyLocation}>
                Use My Location
              </button>
            </div>
          </div>
          {error && <p className="msg-error">{error}</p>}
          {statusNote && <p className="msg-ok">{statusNote}</p>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Report'}
          </button>
        </form>
      )}
    </section>
  );
}
