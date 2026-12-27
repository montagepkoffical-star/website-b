export default function ProductDetailLoading() {
  return (
    <div aria-busy="true" aria-label="Loading product editor" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="admin-page-head">
        <div>
          <div className="admin-skeleton" style={{ width: 120, height: 16 }} />
          <div className="admin-skeleton" style={{ width: 260, height: 34, marginTop: 8 }} />
          <div className="admin-skeleton" style={{ width: 320, height: 16, marginTop: 6 }} />
        </div>
      </div>

      <div className="admin-form-grid">
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="admin-skeleton" style={{ width: 140, height: 24 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 44 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 44 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 110 }} />
        </div>
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="admin-skeleton" style={{ width: 140, height: 24 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 44 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 44 }} />
          <div className="admin-skeleton" style={{ width: "100%", height: 44 }} />
        </div>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="admin-skeleton" style={{ width: 220, height: 24 }} />
        <div className="admin-media-grid">
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="admin-skeleton" style={{ width: "100%", height: 220 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
