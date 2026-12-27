export default function OrdersLoading() {
  return (
    <div aria-busy="true" aria-label="Loading orders" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="admin-page-head">
        <div>
          <div className="admin-skeleton" style={{ width: 140, height: 34 }} />
          <div className="admin-skeleton" style={{ width: 280, height: 16, marginTop: 8 }} />
        </div>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Array.from({ length: 5 }, (_, idx) => (
            <div key={idx} className="admin-skeleton" style={{ width: 96, height: 36 }} />
          ))}
        </div>
        <div className="admin-skeleton" style={{ width: "100%", height: 42 }} />
        {Array.from({ length: 6 }, (_, idx) => (
          <div key={idx} className="admin-skeleton" style={{ width: "100%", height: 54 }} />
        ))}
      </div>
    </div>
  );
}
