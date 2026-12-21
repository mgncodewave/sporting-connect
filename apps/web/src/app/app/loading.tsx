export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <span className="sr-only">Chargement…</span>
      <div className="h-72 animate-pulse rounded-2xl bg-surface/70" />
      <div className="h-72 animate-pulse rounded-2xl bg-surface/70" />
    </div>
  );
}
