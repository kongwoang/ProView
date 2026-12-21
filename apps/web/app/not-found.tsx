import Link from 'next/link';

/** Adapted from OpenReview components/ErrorDisplay.js (AGPL-3.0-or-later). */
export default function NotFound() {
  return (
    <main className="legal-page error-display">
      <header className="page-header">
        <div>
          <h1>Error 404</h1>
        </div>
      </header>
      <p className="error-message">
        The page could not be found. The link may have changed, or the resource may no longer be
        available.
      </p>
      <p className="error-help">
        <Link href="/dashboard">Return to the ProView homepage</Link>
      </p>
    </main>
  );
}
