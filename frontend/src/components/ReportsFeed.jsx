export default function ReportsFeed({ reports, loading }) {
  return (
    <section className="card">
      <div className="row-between">
        <h2>Live Civic Reports</h2>
        <span className="badge">Realtime</span>
      </div>
      {loading ? (
        <p className="muted">Loading reports…</p>
      ) : reports.length === 0 ? (
        <p className="muted">No reports yet. Submit one above to see live AI triage.</p>
      ) : (
        <div className="reports-list">
          {reports.map((report) => {
            const triaged = Boolean(report.ai_summary && report.ai_priority_score != null);
            return (
              <article key={report.id} className="report-item">
                <div className="row-between">
                  <h3>{report.title}</h3>
                  <div className="badges">
                    <span className="badge">{report.category}</span>
                    <span className="badge badge-muted">{report.status}</span>
                    {triaged ? (
                      <span className={`badge priority-${report.ai_priority_score}`}>
                        Priority {report.ai_priority_score}/5
                      </span>
                    ) : (
                      <span className="badge badge-pending">Triaging with AI…</span>
                    )}
                  </div>
                </div>
                {report.description && <p className="report-desc">{report.description}</p>}
                {triaged && (
                  <div className="ai-box">
                    <strong>AI Summary:</strong> {report.ai_summary}
                  </div>
                )}
                {Array.isArray(report.media_urls) && report.media_urls.length > 0 && (
                  <div className="media-grid">
                    {report.media_urls.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt={report.title} className="media-thumb" />
                      </a>
                    ))}
                  </div>
                )}
                <small className="muted">
                  Filed {new Date(report.created_at).toLocaleString()}
                </small>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
