import "./Skeleton.css";

export default function Skeleton({ variant = "list", rows = 4, label = "Loading content" }) {
  return (
    <div className={`app-skeleton app-skeleton--${variant}`} role="status" aria-label={label}>
      <span className="app-skeleton-sr">{label}</span>
      {variant === "form" ? (
        <>
          <span className="app-skeleton-line app-skeleton-line--title" />
          {Array.from({ length: rows }, (_, index) => (
            <div className="app-skeleton-field" key={index}>
              <span className="app-skeleton-line app-skeleton-line--label" />
              <span className="app-skeleton-line app-skeleton-line--input" />
            </div>
          ))}
        </>
      ) : variant === "cards" ? (
        Array.from({ length: rows }, (_, index) => (
          <div className="app-skeleton-card" key={index}>
            <span className="app-skeleton-line app-skeleton-line--image" />
            <span className="app-skeleton-line app-skeleton-line--title" />
            <span className="app-skeleton-line app-skeleton-line--short" />
          </div>
        ))
      ) : (
        <>
          <span className="app-skeleton-line app-skeleton-line--title" />
          {Array.from({ length: rows }, (_, index) => (
            <div className="app-skeleton-row" key={index}>
              <span className="app-skeleton-line app-skeleton-line--cell" />
              <span className="app-skeleton-line app-skeleton-line--cell" />
              <span className="app-skeleton-line app-skeleton-line--cell" />
            </div>
          ))}
        </>
      )}
    </div>
  );
}
