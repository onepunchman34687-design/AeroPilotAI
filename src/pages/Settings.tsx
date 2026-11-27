import { useEffect, useState } from "react";
import {
  Cpu,
  Database,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { api, formatApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { AuditLogEntry } from "../lib/types";
import { formatDateTime, initials } from "../lib/utils";
import {
  Badge,
  Button,
  Field,
  InlineAlert,
  KeyValue,
  LoadingBlock,
  PageHeader,
  Panel,
  RoleBadge,
  SectionTitle,
  TextInput,
  toast,
} from "../components/ui";

export default function SettingsPage() {
  const { user, isAdmin, logout } = useAuth();
  const health = useApi<{ configured: boolean; model: string }>("/chat/health");
  const logs = useApi<{ logs: AuditLogEntry[] }>(isAdmin ? "/audit-logs?limit=40" : null);
  const users = useApi<{ users: Array<{ id: string; name: string; email: string; role: string; active: boolean; createdAt: string }> }>(
    isAdmin ? "/auth/users" : null,
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [currentPassword, newPassword, confirmPassword]);

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api("/auth/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        subtitle="Account, assistant configuration, data provenance and the administrative audit trail."
        actions={
          <Button variant="ghost" size="sm" onClick={logout}>
            Sign out
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel className="p-4 sm:p-5">
          <SectionTitle title="Your profile" subtitle="Role-based access is enforced on every API route" />
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyanx-500/25 to-indigo-500/20 text-[14px] font-semibold text-cyanx-300">
              {user ? initials(user.name) : "AP"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
            </div>
            {user ? <RoleBadge role={user.role} /> : null}
          </div>

          <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-1">
            <KeyValue label="Account id" value={<span className="font-mono text-[10px]">{user?.id}</span>} />
            <KeyValue
              label="Permissions"
              value={
                isAdmin
                  ? "Full schedule, flight, aircraft, gate and passenger control"
                  : "Gates, check-in, boarding and disruption handling"
              }
            />
          </div>

          <div className="mt-5">
            <SectionTitle title="Change password" subtitle="Minimum 10 characters with mixed case and a number" />
            <form onSubmit={changePassword} className="mt-3 space-y-3">
              <Field label="Current password">
                <TextInput
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="New password">
                  <TextInput
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    required
                    minLength={10}
                  />
                </Field>
                <Field label="Confirm new password">
                  <TextInput
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    required
                    minLength={10}
                  />
                </Field>
              </div>
              {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={saving}
                icon={<KeyRound className="h-3.5 w-3.5" />}
                disabled={!currentPassword || !newPassword || !confirmPassword}
              >
                Update password
              </Button>
              <p className="text-[10px] text-slate-600">
                The seeded demo passwords are meant for local use. Change them before sharing this workspace.
              </p>
            </form>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-4 sm:p-5">
            <SectionTitle
              title="AeroPilot AI configuration"
              subtitle="Server-side Gemini integration"
              action={<Badge tone={health.data?.configured ? "emerald" : "amber"}>{health.data?.configured ? "Connected" : "Not configured"}</Badge>}
            />
            <div className="mt-3 space-y-2">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-1">
                <KeyValue label="Model" value={<span className="font-mono">{health.data?.model ?? "—"}</span>} />
                <KeyValue
                  label="API key"
                  value={
                    health.data?.configured ? (
                      <span className="text-emerald-300">Present on the server</span>
                    ) : (
                      <span className="text-amber-300">Missing</span>
                    )
                  }
                />
                <KeyValue label="Tool execution" value="Server-side only" />
                <KeyValue label="Function calling" value="12 read tools · 5 confirmed actions" />
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-ink-950/60 px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-slate-400">
                GEMINI_API_KEY=••••
                <br />
                GEMINI_MODEL={health.data?.model ?? "gemini-flash-latest"}
                <br />
                PORT=5000
              </div>
              <InlineAlert tone="info">
                The key lives only in the backend <span className="font-mono">.env</span>. It is never sent to the
                browser, stored in localStorage, or returned by an API response.
              </InlineAlert>
            </div>
          </Panel>

          <Panel className="p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-cyanx-300" />
              <div>
                <SectionTitle title="Security model" subtitle="Applied to dashboard and assistant requests alike" />
                <ul className="mt-2.5 space-y-1.5 text-[10.5px] leading-relaxed text-slate-400">
                  <li>• Signed, expiring session tokens with scrypt password hashing.</li>
                  <li>• Role checks (ADMIN / OPS) on every mutating endpoint.</li>
                  <li>• Zod validation on all request bodies and AI tool arguments.</li>
                  <li>• Rate limiting on the API and the assistant endpoint.</li>
                  <li>• Gate and aircraft conflict protection inside a transaction window.</li>
                  <li>• Confirmation required before any AI-proposed change is executed.</li>
                  <li>• Audit logs capture actor, action, entity and source.</li>
                </ul>
              </div>
            </div>
          </Panel>

          <Panel className="p-4 sm:p-5">
            <SectionTitle title="Demo dataset" subtitle="Simulated airline operations environment" />
            <div className="mt-3 space-y-2 text-[11px] text-slate-400">
              <p className="flex items-start gap-2">
                <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                SQLite via Prisma. Seeded with 6 airports, 50 gates, 6 aircraft, 28 flights and ~3,800 fictional
                passenger records.
              </p>
              <p className="flex items-start gap-2">
                <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                Rebuild the demo data with{" "}
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  npm run db:seed
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                All passenger names, contact details and schedules are fictional and must not be treated as real
                aviation data.
              </p>
            </div>
          </Panel>
        </div>
      </div>

      {isAdmin ? (
        <>
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3.5">
              <SectionTitle title="Operations users" subtitle="Admin and operations staff accounts" />
              <Badge tone="neutral">{users.data?.users.length ?? 0} users</Badge>
            </div>
            {users.loading && !users.data ? (
              <div className="p-4">
                <LoadingBlock label="Loading users…" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(users.data?.users ?? []).map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <div className="flex items-center gap-2">
                            <Users className="h-3.5 w-3.5 text-slate-500" />
                            <span className="text-[12px] text-slate-200">{entry.name}</span>
                          </div>
                        </td>
                        <td className="text-[11.5px] text-slate-400">{entry.email}</td>
                        <td>
                          <RoleBadge role={entry.role} />
                        </td>
                        <td>
                          <Badge tone={entry.active ? "emerald" : "neutral"}>
                            {entry.active ? "active" : "disabled"}
                          </Badge>
                        </td>
                        <td className="text-[10.5px] text-slate-500">{formatDateTime(entry.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3.5">
              <SectionTitle
                title="Audit log"
                subtitle="Every administrative change, including changes made through the assistant"
              />
              <Button size="sm" variant="ghost" onClick={logs.refetch} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                Refresh
              </Button>
            </div>
            {logs.loading && !logs.data ? (
              <div className="p-4">
                <LoadingBlock label="Loading audit trail…" />
              </div>
            ) : logs.data?.logs.length ? (
              <div className="max-h-[420px] overflow-auto">
                <table className="table-base">
                  <thead className="sticky top-0 bg-ink-900">
                    <tr>
                      <th>When</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Detail</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.data.logs.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap text-[10.5px] text-slate-400">
                          {formatDateTime(entry.createdAt)}
                        </td>
                        <td>
                          <p className="text-[11.5px] text-slate-200">{entry.userName}</p>
                          <p className="text-[9.5px] text-slate-600">{entry.role}</p>
                        </td>
                        <td className="font-mono text-[10.5px] text-cyanx-300/90">{entry.action}</td>
                        <td className="text-[11px] text-slate-400">{entry.entity}</td>
                        <td className="max-w-[380px] text-[10.5px] text-slate-400">{entry.details ?? "—"}</td>
                        <td>
                          <Badge tone={entry.source === "AI_ASSISTANT" ? "cyan" : "neutral"}>
                            {entry.source === "AI_ASSISTANT" ? "AI" : "API"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4">
                <p className="rounded-lg border border-dashed border-white/10 py-8 text-center text-[11px] text-slate-500">
                  No audit entries yet.
                </p>
              </div>
            )}
          </Panel>
        </>
      ) : (
        <InlineAlert tone="info">
          <span className="flex items-center gap-2">
            <UserCog className="h-3.5 w-3.5" />
            Audit logs and user administration are visible to administrators only.
          </span>
        </InlineAlert>
      )}
    </div>
  );
}
