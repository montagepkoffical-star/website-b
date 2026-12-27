export default function ProductsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading products" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="admin-page-head">
        <div>
          <div className="admin-skeleton" style={{ width: 150, height: 34 }} />
          <div className="admin-skeleton" style={{ width: 260, height: 16, marginTop: 8 }} />
        </div>
        <div className="admin-skeleton" style={{ width: 138, height: 44 }} />
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="admin-skeleton" style={{ width: 92, height: 36 }} />
          ))}
        </div>
        {Array.from({ length: 6 }, (_, idx) => (
          <div key={idx} className="admin-skeleton" style={{ width: "100%", height: 60 }} />
        ))}
      </div>
    </div>
  );
}
