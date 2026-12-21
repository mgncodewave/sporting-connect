/** Re-mounted on every navigation: each page rises in (ADR 004). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-rise">{children}</div>;
}
