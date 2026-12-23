import { BRAND } from '../../config/brand';

export function AuthLayout({ title, subtitle, error, success, footer, children }) {
  return (
    <main className="page-shell">
      <section className="auth-card" aria-labelledby="auth-page-title">
        <header className="brand-header">
          <div className="brand-mark" aria-hidden="true">
            {BRAND.mark}
          </div>
          <p className="brand-name">{BRAND.name}</p>
          <h1 id="auth-page-title" className="auth-title">
            {title}
          </h1>
          <p className="auth-subtitle">{subtitle}</p>
        </header>

        {error ? (
          <div className="alert alert-error" role="alert">
            <svg
              className="alert-icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        ) : null}

        {success ? (
          <div className="alert alert-success" role="status" aria-live="polite">
            <svg
              className="alert-icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span>{success}</span>
          </div>
        ) : null}

        {children}

        {footer ? <div className="auth-footer">{footer}</div> : null}
      </section>
    </main>
  );
}
