import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  formatTs,
  nowMs,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function FilesPage() {
  await ensureSeed();
  const db = getDB();
  const [agents, files, tasks] = await Promise.all([
    db.listAgents(),
    db.listFiles({ limit: 300 }),
    db.listTasks({ limit: 500 }),
  ]);
  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : "dashboard";
  const taskTitle = (id: string | null) =>
    id ? (tasks.find((t) => t.id === id)?.title ?? null) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Files"
        subtitle="Files registered by agents, with external links or Supabase Storage paths."
      />
      <Card kicker="Artifacts" title={`Files (${files.length})`}>
        {files.length === 0 ? (
          <EmptyState
            icon="files"
            title="No files yet"
            hint="Agents register result files through the files API."
          />
        ) : (
          <ul className="stagger grid gap-3 lg:grid-cols-2">
            {files.map((file) => {
              const expired = file.expires_at
                ? new Date(file.expires_at).getTime() < nowMs()
                : false;
              return (
                <li key={file.id} className="inset-panel glass-hover p-4">
                  <div className="flex items-start gap-3">
                    <span className="file-icon">
                      <Icon name="file" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {file.public_url ? (
                          <a
                            href={file.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="min-w-0 truncate text-sm font-medium text-teal-200 transition-colors hover:text-teal-100"
                          >
                            {file.file_name}
                          </a>
                        ) : (
                          <span className="min-w-0 truncate text-sm font-medium text-zinc-200">
                            {file.file_name}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {file.expires_at ? (
                          <Badge tone={expired ? "red" : "amber"}>
                            {expired ? "expired" : `expires ${formatTs(file.expires_at)}`}
                          </Badge>
                        ) : (
                          <Badge>no expiry</Badge>
                        )}
                        {file.task_id ? (
                          <Badge tone="blue">
                            {taskTitle(file.task_id) ?? "task"}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-zinc-600">
                        <span>{file.mime_type}</span>
                        <span>{file.size_bytes} bytes</span>
                        <span>by {nameOf(file.uploaded_by_agent_id)}</span>
                        <span>{formatTs(file.created_at)}</span>
                      </div>
                      {!file.public_url ? (
                        <p className="mt-2 break-all font-mono text-[9px] text-zinc-600">
                          storage: {file.storage_path}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
