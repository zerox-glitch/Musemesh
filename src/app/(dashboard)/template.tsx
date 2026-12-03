// Re-mounts on navigation so each dashboard page gets a cinematic entrance.
export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="hq-page-in">{children}</div>;
}
