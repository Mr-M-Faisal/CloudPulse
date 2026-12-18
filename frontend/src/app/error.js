"use client";

// Errors in the authenticated layout occur above its nested page boundary.
export default function AppError() {
  return (
    <main className="panel mx-auto my-12 max-w-md p-6" role="alert">
      <h1 className="text-xl font-semibold">CloudPulse is unavailable</h1>
      <p className="my-4 text-muted">Check your connection and try loading this page again.</p>
      <button className="action action-secondary" onClick={() => window.location.reload()}>Try again</button>
    </main>
  );
}
