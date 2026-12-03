// Re-mounts on navigation so every page gets a soft cinematic entrance.
export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="page-enter">{children}</div>;
}
