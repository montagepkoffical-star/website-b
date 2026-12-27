export default function AdminDashboardLoading() {
  return (
    <div aria-busy="true" aria-label="Loading admin overview" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="admin-page-head">
        <div className="admin-skeleton" style={{ width: 150, height: 34 }} />
        <div className="admin-skeleton" style={{ width: 148, height: 40 }} />
      </div>

      <div className="admin-kpi-grid">
        {Array.from({ length: 4 }, (_, idx) => (
          <div key={idx} className="admin-kpi-card">
            <div className="admin-skeleton" style={{ width: "50%", height: 16 }} />
            <div className="admin-skeleton" style={{ width: "70%", height: 32 }} />
            <div className="admin-skeleton" style={{ width: "45%", height: 22 }} />
          </div>
        ))}
      </div>

      <div className="admin-mid-grid">
        <div className="admin-card">
          <div className="admin-skeleton" style={{ width: 140, height: 24, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 240 }} />
        </div>
        <div className="admin-card">
          <div className="admin-skeleton" style={{ width: 140, height: 24, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 52, marginBottom: 10 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 52, marginBottom: 10 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 52 }} />
        </div>
      </div>

      <div className="admin-low-grid">
        <div className="admin-card">
          <div className="admin-skeleton" style={{ width: 150, height: 24, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 220 }} />
        </div>
        <div className="admin-card">
          <div className="admin-skeleton" style={{ width: 180, height: 24, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 220 }} />
        </div>
      </div>
    </div>
  );
}
