"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Can } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Checkbox, Dialog, EmptyState, Input, Select, Skeleton, StatusPill, buttonVariants } from "@/components/ui";
import { toApiError } from "@/lib/api/errors";
import { useDeleteServer, useSaveServer, useServers, type Server, type ServerPanel } from "@/lib/api/services";
import { toast } from "@/lib/toast";

const PANELS: { value: ServerPanel; label: string; hint: string }[] = [
  { value: "cpanel", label: "cPanel/WHM", hint: "Shared hosting. Client sign-in is usually https://host:2083." },
  { value: "virtualizor", label: "Virtualizor", hint: "VPS. Client sign-in is usually https://host:4083." },
  { value: "manual", label: "Other (by hand)", hint: "Any other panel, always set up by hand." },
];

const textareaClass = "w-full resize-y rounded-control border border-input-border bg-surface p-3 text-sm outline-none focus:border-primary";

export function ServersView() {
  const servers = useServers();
  const [editing, setEditing] = useState<Server | "new" | null>(null);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Servers"
        actions={
          <>
            <Link href="/hosting" className={buttonVariants({ variant: "secondary" })}>
              Hosting services
            </Link>
            <Can permission="servers.create">
              <Button leadingIcon={<Plus aria-hidden="true" className="size-4" />} onClick={() => setEditing("new")}>
                Add server
              </Button>
            </Can>
          </>
        }
      />

      <Alert tone="info" title="The panels are set up by hand for now">
        cPanel/WHM and Virtualizor accounts are created, suspended and removed by staff, and each service shows a to do for it. You can already save the API user and
        token: they are stored encrypted for the automatic set-up later.
      </Alert>

      {servers.isError ? (
        <Alert tone="danger" role="alert">
          {toApiError(servers.error).message}
        </Alert>
      ) : !servers.data ? (
        <div role="status" aria-label="Loading servers" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : servers.data.length === 0 ? (
        <Card padding="none">
          <EmptyState title="No servers yet" text="Add the machines your hosting accounts and VPSes run on. Their name servers and sign-in link are shown to clients." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {servers.data.map((s) => (
            <Card key={s.id} padding="md" className="gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                  <h2 className="truncate text-base font-extrabold">{s.name}</h2>
                  <span className="text-[13px] text-text-muted">
                    {s.panelLabel}
                    {s.hostname ? ` · ${s.hostname}` : ""}
                    {s.ip ? ` · ${s.ip}` : ""}
                  </span>
                </div>
                <StatusPill tone={s.isActive ? "success" : "neutral"}>{s.isActive ? "In use" : "Off"}</StatusPill>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-text-muted">Services</dt>
                <dd className="font-semibold">
                  {s.servicesCount}
                  {s.maxAccounts ? ` of ${s.maxAccounts}` : ""}
                </dd>
                <dt className="text-text-muted">Name servers</dt>
                <dd className="font-semibold break-words">{s.nameservers.length ? s.nameservers.join(", ") : "-"}</dd>
                <dt className="text-text-muted">Client sign-in</dt>
                <dd className="font-semibold break-all">{s.panelUrl ?? "-"}</dd>
                <dt className="text-text-muted">API</dt>
                <dd className="font-semibold">{s.hasApiToken ? `Token saved${s.apiUsername ? ` for ${s.apiUsername}` : ""}` : "Not set"}</dd>
              </dl>
              <Can permission="servers.edit">
                <div>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>
                    Edit
                  </Button>
                </div>
              </Can>
            </Card>
          ))}
        </div>
      )}

      {editing ? <ServerDialog server={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function ServerDialog({ server, onClose }: { server: Server | null; onClose: () => void }) {
  const save = useSaveServer();
  const remove = useDeleteServer();
  const [form, setForm] = useState({
    name: server?.name ?? "",
    panel: server?.panel ?? ("cpanel" as ServerPanel),
    hostname: server?.hostname ?? "",
    ip: server?.ip ?? "",
    panel_url: server?.panelUrl ?? "",
    nameservers: (server?.nameservers ?? []).join("\n"),
    max_accounts: server?.maxAccounts?.toString() ?? "",
    api_username: server?.apiUsername ?? "",
    api_token: "",
    remove_api_token: false,
    is_active: server?.isActive ?? true,
    notes: server?.notes ?? "",
  });
  const [nameError, setNameError] = useState("");
  const error = save.error ? toApiError(save.error) : remove.error ? toApiError(remove.error) : null;
  const fieldError = (name: string) => error?.fieldErrors?.[name]?.[0] ?? error?.fieldErrors?.[`${name}.0`]?.[0];
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const blank = (v: string) => (v.trim() ? v.trim() : null);

  function submit() {
    setNameError("");
    if (!form.name.trim()) return setNameError("Give the server a name, like BD-1.");
    save.mutate(
      {
        id: server?.id,
        body: {
          name: form.name.trim(),
          panel: form.panel,
          hostname: blank(form.hostname),
          ip: blank(form.ip),
          panel_url: blank(form.panel_url),
          nameservers: form.nameservers.split(/\s+/).filter(Boolean),
          max_accounts: form.max_accounts.trim() ? Number(form.max_accounts) : null,
          api_username: blank(form.api_username),
          api_token: form.api_token.trim() || undefined,
          remove_api_token: form.remove_api_token || undefined,
          is_active: form.is_active,
          notes: blank(form.notes),
        },
      },
      {
        onSuccess: (s) => {
          toast({ title: `${s.name} saved`, tone: "success" });
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={server ? `Edit ${server.name}` : "Add a server"}
      footer={
        <>
          {server ? (
            <Can permission="servers.delete">
              <Button
                variant="danger-outline"
                className="mr-auto"
                loading={remove.isPending}
                onClick={() =>
                  remove.mutate(server.id, {
                    onSuccess: () => {
                      toast({ title: `${server.name} removed`, tone: "success" });
                      onClose();
                    },
                  })
                }
              >
                Remove
              </Button>
            </Can>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            Save server
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (!error.fieldErrors || error.code === "server_in_use") ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <Input label="Name" value={form.name} maxLength={100} onChange={(e) => set({ name: e.target.value })} error={nameError || fieldError("name")} placeholder="BD-1" />
        <Select label="Panel" value={form.panel} onChange={(e) => set({ panel: e.target.value as ServerPanel })} hint={PANELS.find((p) => p.value === form.panel)?.hint}>
          {PANELS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Hostname" value={form.hostname} maxLength={190} onChange={(e) => set({ hostname: e.target.value })} error={fieldError("hostname")} placeholder="bd1.everdigitech.host" />
          <Input label="IP address" value={form.ip} onChange={(e) => set({ ip: e.target.value })} error={fieldError("ip")} />
        </div>
        <Input label="Client sign-in link" value={form.panel_url} onChange={(e) => set({ panel_url: e.target.value })} error={fieldError("panel_url")} placeholder="https://bd1.everdigitech.host:2083" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="server-ns" className="text-sm font-semibold">
            Name servers
          </label>
          <textarea id="server-ns" rows={3} value={form.nameservers} onChange={(e) => set({ nameservers: e.target.value })} className={textareaClass} placeholder={"ns1.everdigitech.com\nns2.everdigitech.com"} />
          {fieldError("nameservers") ? <p className="text-[13px] font-semibold text-danger">{fieldError("nameservers")}</p> : <p className="text-[13px] text-text-muted">One for each line. Clients see them.</p>}
        </div>
        <Input label="Most accounts" inputMode="numeric" value={form.max_accounts} onChange={(e) => set({ max_accounts: e.target.value.replace(/\D/g, "") })} hint="Optional." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="API user" value={form.api_username} maxLength={100} onChange={(e) => set({ api_username: e.target.value })} placeholder="root" />
          <Input
            label="API token"
            type="password"
            autoComplete="new-password"
            value={form.api_token}
            onChange={(e) => set({ api_token: e.target.value })}
            hint={server?.hasApiToken ? "Saved. Leave empty to keep it." : "Stored encrypted. For the automatic set-up later."}
          />
        </div>
        {server?.hasApiToken ? <Checkbox label="Remove the saved API token" checked={form.remove_api_token} onChange={(e) => set({ remove_api_token: e.target.checked })} /> : null}
        <Checkbox label="In use (choose it for new services)" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="server-notes" className="text-sm font-semibold">
            Notes for staff
          </label>
          <textarea id="server-notes" rows={2} maxLength={5000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={textareaClass} />
        </div>
      </div>
    </Dialog>
  );
}
