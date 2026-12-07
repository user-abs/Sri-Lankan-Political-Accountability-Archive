import { useCallback, useEffect, useState, type FormEvent } from "react";

interface Admin {
  id: number;
  email: string;
  displayName: string;
  role: string;
  permissions: string[];
}

interface Party {
  id: number;
  slug: string;
  name: string;
}

interface Politician {
  id: string;
  name: string;
}

interface Category {
  id: number;
  slug: string;
  name: string;
}

interface AdminRole {
  id: number;
  name: string;
}

interface AuditLog {
  id: number;
  actor: string | null;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string | null;
  createdAt: string;
}

interface Statement {
  id: string;
  quotation: string;
  publicationStatus: "draft" | "under_review" | "published" | "withdrawn";
  statementDate: string | null;
  categoryId: number | null;
  context: string | null;
  location: string | null;
  statementType: string;
  language: string;
  politician: Politician;
  sourceCount: number;
  createdById: number;
  createdBy: string;
}

interface ApiError {
  detail?: string;
  title?: string;
}

interface WorkspaceData {
  parties: Party[];
  politicians: Politician[];
  categories: Category[];
  statements: Statement[];
}

async function api<T>(url: string, options: RequestInit = {}, csrfToken?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
  const response = await fetch(url, { ...options, headers, credentials: "include" });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as ApiError | null;
    throw new Error(body?.detail ?? body?.title ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function App() {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [workspace, setWorkspace] = useState<WorkspaceData>({
    parties: [],
    politicians: [],
    categories: [],
    statements: [],
  });
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWorkspace = useCallback(async (includeRoles = false) => {
    const [parties, politicians, categories, statements] = await Promise.all([
      api<{ data: Party[] }>("/api/v1/admin/parties"),
      api<{ data: Politician[] }>("/api/v1/admin/politicians"),
      api<{ data: Category[] }>("/api/v1/admin/categories"),
      api<{ data: Statement[] }>("/api/v1/admin/statements"),
    ]);
    setWorkspace({
      parties: parties.data,
      politicians: politicians.data,
      categories: categories.data,
      statements: statements.data,
    });
    if (includeRoles) {
      const roleResponse = await api<{ data: AdminRole[] }>("/api/v1/admin/roles");
      setRoles(roleResponse.data);
    }
  }, []);

  useEffect(() => {
    api<{ data: Admin; csrfToken: string }>("/api/v1/admin/auth/me")
      .then(async (session) => {
        setAdmin(session.data);
        setCsrfToken(session.csrfToken);
        await loadWorkspace(session.data.permissions.includes("admins:manage"));
      })
      .catch(() => setAdmin(null))
      .finally(() => setLoading(false));
  }, [loadWorkspace]);

  async function login(email: string, password: string) {
    setError("");
    try {
      const session = await api<{ data: Admin; csrfToken: string }>("/api/v1/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAdmin(session.data);
      setCsrfToken(session.csrfToken);
      await loadWorkspace(session.data.permissions.includes("admins:manage"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    }
  }

  async function logout() {
    setError("");
    try {
      await api("/api/v1/admin/auth/logout", { method: "POST" }, csrfToken);
      setAdmin(null);
      setCsrfToken("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign out.");
    }
  }

  const runAction = useCallback(async (action: () => Promise<void>, successMessage: string) => {
    setError("");
    setNotice("");
    try {
      await action();
      await loadWorkspace();
      setNotice(successMessage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The action could not be completed.");
    }
  }, [loadWorkspace]);

  if (loading) {
    return <main className="loading-view" role="status">Loading editorial workspace…</main>;
  }

  if (!admin) {
    return <LoginPage onLogin={login} error={error} />;
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <a className="admin-brand" href="/" target="_blank" rel="noreferrer">
          <span className="admin-brand-mark">PA</span>
          <span>EDITORIAL WORKSPACE</span>
        </a>
        <div className="admin-user">
          <span>{admin.displayName}<small>{admin.role}</small></span>
          <button type="button" className="quiet-button" onClick={logout}>Sign out</button>
        </div>
      </header>

      <main className="workspace-main">
        <div className="workspace-title">
          <div>
            <p className="admin-eyebrow">INDEPENDENT ARCHIVE · EDITORIAL</p>
            <h1>Research & review</h1>
          </div>
          <span className="secure-label"><span /> Restricted access</span>
        </div>

        {error && <p className="admin-alert error" role="alert">{error}</p>}
        {notice && <p className="admin-alert success" role="status">{notice}</p>}

        <section className="workflow-grid" aria-label="Create archive records">
          {admin.permissions.includes("admins:manage") && (
            <AdminUserForm csrfToken={csrfToken} roles={roles} runAction={runAction} />
          )}
          {admin.permissions.includes("politicians:write") && (
            <RecordSetup
              csrfToken={csrfToken}
              parties={workspace.parties}
              politicians={workspace.politicians}
              runAction={runAction}
            />
          )}
          {admin.permissions.includes("statements:write") && (
            <StatementForm
              csrfToken={csrfToken}
              politicians={workspace.politicians}
              categories={workspace.categories}
              runAction={runAction}
            />
          )}
        </section>

        <StatementQueue
          admin={admin}
          csrfToken={csrfToken}
          statements={workspace.statements}
          politicians={workspace.politicians}
          categories={workspace.categories}
          runAction={runAction}
        />
        {admin.permissions.includes("audit:read") && <AuditPanel />}
      </main>
      <footer className="admin-footer">
        <span>Records are not public until approved and published.</span>
        <span>All editorial actions are audited.</span>
      </footer>
    </div>
  );
}

function LoginPage({ onLogin, error }: { onLogin: (email: string, password: string) => Promise<void>; error: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    await onLogin(email, password);
    setSubmitting(false);
  }

  return (
    <main className="login-shell">
      <div className="login-panel">
        <a className="admin-brand login-brand" href="/">
          <span className="admin-brand-mark">PA</span>
          <span>EDITORIAL WORKSPACE</span>
        </a>
        <p className="admin-eyebrow">INDEPENDENT ARCHIVE</p>
        <h1>Sign in</h1>
        <p className="login-intro">Access is limited to authorized research and editorial staff.</p>
        {error && <p className="admin-alert error" role="alert">{error}</p>}
        <form className="admin-form login-form" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="primary-button" disabled={submitting}>{submitting ? "Signing in…" : "Sign in securely"}</button>
        </form>
        <a className="return-link" href="/">← Return to public archive</a>
      </div>
    </main>
  );
}

function AdminUserForm({
  csrfToken,
  roles,
  runAction,
}: {
  csrfToken: string;
  roles: AdminRole[];
  runAction: (action: () => Promise<void>, message: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("Researcher");

  return (
    <section className="admin-panel">
      <div className="panel-heading"><span className="step-number">00</span><div><h2>Administrator access</h2><p>Create individual staff accounts with least-privilege roles.</p></div></div>
      <form className="admin-form" onSubmit={(event) => {
        event.preventDefault();
        void runAction(async () => {
          await api("/api/v1/admin/users", {
            method: "POST",
            body: JSON.stringify({ email, displayName, password, roleName }),
          }, csrfToken);
          setEmail("");
          setDisplayName("");
          setPassword("");
        }, "Administrator account created.");
      }}>
        <label>Display name<input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
        <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Initial password<input type="password" minLength={14} required value={password} onChange={(event) => setPassword(event.target.value)} /><span className="inline-note">Use a unique credential and transfer it through a separate secure channel.</span></label>
        <label>Role<select value={roleName} onChange={(event) => setRoleName(event.target.value)}>{roles.map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}</select></label>
        <button className="secondary-button">Create staff account</button>
      </form>
    </section>
  );
}

function RecordSetup({
  csrfToken,
  parties,
  politicians,
  runAction,
}: {
  csrfToken: string;
  parties: Party[];
  politicians: Politician[];
  runAction: (action: () => Promise<void>, message: string) => Promise<void>;
}) {
  const [partyName, setPartyName] = useState("");
  const [partySlug, setPartySlug] = useState("");
  const [politicianName, setPoliticianName] = useState("");
  const [selectedPolitician, setSelectedPolitician] = useState("");
  const [selectedParty, setSelectedParty] = useState("");

  return (
    <section className="admin-panel">
      <div className="panel-heading"><span className="step-number">01</span><div><h2>Profiles & parties</h2><p>Build the reference directory before creating statements.</p></div></div>
      <form className="admin-form" onSubmit={(event) => {
        event.preventDefault();
        void runAction(async () => {
          await api("/api/v1/admin/parties", {
            method: "POST",
            body: JSON.stringify({ name: partyName, slug: partySlug }),
          }, csrfToken);
          setPartyName("");
          setPartySlug("");
        }, "Political party created.");
      }}>
        <h3>Add political party</h3>
        <div className="form-row">
          <label>Party name<input required value={partyName} onChange={(event) => setPartyName(event.target.value)} /></label>
          <label>URL slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={partySlug} onChange={(event) => setPartySlug(event.target.value)} placeholder="party-name" /></label>
        </div>
        <button className="secondary-button">Add party</button>
      </form>
      <form className="admin-form form-divider" onSubmit={(event) => {
        event.preventDefault();
        void runAction(async () => {
          const result = await api<{ data: { id: string } }>("/api/v1/admin/politicians", {
            method: "POST",
            body: JSON.stringify({ fullName: politicianName }),
          }, csrfToken);
          setSelectedPolitician(result.data.id);
          setPoliticianName("");
        }, "Politician profile created.");
      }}>
        <h3>Add politician profile</h3>
        <label>Full name<input required value={politicianName} onChange={(event) => setPoliticianName(event.target.value)} /></label>
        <button className="secondary-button">Create profile</button>
      </form>
      {politicians.length > 0 && parties.length > 0 && (
        <form className="admin-form form-divider" onSubmit={(event) => {
          event.preventDefault();
          void runAction(async () => {
            await api(`/api/v1/admin/politicians/${encodeURIComponent(selectedPolitician)}/party-history`, {
              method: "POST",
              body: JSON.stringify({ partyId: Number(selectedParty), isCurrent: true }),
            }, csrfToken);
          }, "Party affiliation added to profile history.");
        }}>
          <h3>Record current party affiliation</h3>
          <div className="form-row">
            <label>Politician<select required value={selectedPolitician} onChange={(event) => setSelectedPolitician(event.target.value)}>
              <option value="">Select a profile</option>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select></label>
            <label>Party<select required value={selectedParty} onChange={(event) => setSelectedParty(event.target.value)}>
              <option value="">Select a party</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}
            </select></label>
          </div>
          <button className="secondary-button">Add affiliation</button>
        </form>
      )}
    </section>
  );
}

function StatementForm({
  csrfToken,
  politicians,
  categories,
  runAction,
}: {
  csrfToken: string;
  politicians: Politician[];
  categories: Category[];
  runAction: (action: () => Promise<void>, message: string) => Promise<void>;
}) {
  const [politicianId, setPoliticianId] = useState("");
  const [quotation, setQuotation] = useState("");
  const [statementDate, setStatementDate] = useState("");
  const [language, setLanguage] = useState("en");
  const [statementType, setStatementType] = useState("promise");
  const [categoryId, setCategoryId] = useState("");
  const [context, setContext] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [publisher, setPublisher] = useState("");

  return (
    <section className="admin-panel statement-create-panel">
      <div className="panel-heading"><span className="step-number">02</span><div><h2>New statement record</h2><p>Draft, document a source, then send it for independent review.</p></div></div>
      {politicians.length === 0
        ? <p className="inline-note">Create a politician profile before adding statement records.</p>
        : <form className="admin-form" onSubmit={(event) => {
          event.preventDefault();
          void runAction(async () => {
            const created = await api<{ data: { id: string } }>("/api/v1/admin/statements", {
              method: "POST",
              body: JSON.stringify({
                politicianId,
                categoryId: categoryId ? Number(categoryId) : null,
                quotation,
                statementDate: statementDate || null,
                datePrecision: statementDate ? "day" : "unknown",
                language,
                statementType,
                context: context || null,
              }),
            }, csrfToken);
            await api(`/api/v1/admin/statements/${encodeURIComponent(created.data.id)}/sources`, {
              method: "POST",
              body: JSON.stringify({ sourceType: "article", url: sourceUrl, publisher: publisher || null }),
            }, csrfToken);
            await api(`/api/v1/admin/statements/${encodeURIComponent(created.data.id)}/submit`, {
              method: "POST",
              body: JSON.stringify({}),
            }, csrfToken);
            setQuotation("");
            setSourceUrl("");
            setContext("");
            setPublisher("");
          }, "Statement submitted for independent review.");
        }}>
          <label>Politician<select required value={politicianId} onChange={(event) => setPoliticianId(event.target.value)}>
            <option value="">Select a politician</option>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select></label>
          <label>Quotation<textarea required rows={3} maxLength={10000} value={quotation} onChange={(event) => setQuotation(event.target.value)} /></label>
          <div className="form-row">
            <label>Statement date<input type="date" value={statementDate} onChange={(event) => setStatementDate(event.target.value)} /></label>
            <label>Language<select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option><option value="other">Other</option>
            </select></label>
          </div>
          <div className="form-row">
            <label>Statement type<select value={statementType} onChange={(event) => setStatementType(event.target.value)}>
              <option value="promise">Promise</option><option value="factual_claim">Factual claim</option><option value="announcement">Announcement</option><option value="position">Position</option><option value="opinion">Opinion</option><option value="other">Other</option>
            </select></label>
            <label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">No category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select></label>
          </div>
          <label>Context<textarea rows={2} maxLength={10000} value={context} onChange={(event) => setContext(event.target.value)} /></label>
          <div className="form-row">
            <label>Source URL<input type="url" required value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" /></label>
            <label>Publisher<input value={publisher} onChange={(event) => setPublisher(event.target.value)} /></label>
          </div>
          <p className="inline-note">A source link is required. Uploading preserved evidence files is not enabled yet.</p>
          <button className="primary-button">Create & submit for review</button>
        </form>}
    </section>
  );
}

function StatementQueue({
  admin,
  csrfToken,
  statements,
  politicians,
  categories,
  runAction,
}: {
  admin: Admin;
  csrfToken: string;
  statements: Statement[];
  politicians: Politician[];
  categories: Category[];
  runAction: (action: () => Promise<void>, message: string) => Promise<void>;
}) {
  const canEvidenceReview = admin.permissions.includes("statements:evidence_review");
  const canEditorialReview = admin.permissions.includes("statements:editorial_review");
  const canPublish = admin.permissions.includes("statements:publish");
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <section className="queue-section">
      <div className="queue-heading">
        <div><p className="admin-eyebrow">EDITORIAL WORKFLOW</p><h2>Statement queue</h2></div>
        <span>{statements.length} recent {statements.length === 1 ? "record" : "records"}</span>
      </div>
      {statements.length === 0
        ? <div className="queue-empty">No statement records have been created yet.</div>
        : <ul className="queue-list">{statements.map((statement) => (
          <li key={statement.id} className="queue-item">
            <div className="queue-record">
              <div className="queue-meta"><span className={`status-pill status-${statement.publicationStatus}`}>{statement.publicationStatus.replaceAll("_", " ")}</span><span>{statement.statementDate ?? "Date unknown"}</span><span>{statement.politician.name}</span></div>
              <p>{statement.quotation}</p>
              <small>{statement.statementType.replaceAll("_", " ")} · {statement.language.toUpperCase()} · {statement.sourceCount} {statement.sourceCount === 1 ? "source" : "sources"} · Added by {statement.createdBy}</small>
              {statement.publicationStatus === "draft" && statement.createdById === admin.id && (
                <button className="draft-edit-toggle" type="button" onClick={() => setEditingId(editingId === statement.id ? null : statement.id)}>
                  {editingId === statement.id ? "Close editor" : "Edit draft & resubmit"}
                </button>
              )}
              {editingId === statement.id && (
                <DraftEditor
                  statement={statement}
                  csrfToken={csrfToken}
                  politicians={politicians}
                  categories={categories}
                  runAction={runAction}
                  onSaved={() => setEditingId(null)}
                />
              )}
            </div>
            {statement.publicationStatus === "under_review" && (
              <div className="queue-actions">
                {canEvidenceReview && <button className="secondary-button" onClick={() => void runAction(async () => {
                  await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/reviews`, {
                    method: "POST",
                    body: JSON.stringify({
                      stage: "evidence",
                      sourceAssessment: "verified",
                      factualAssessment: "not_assessed",
                      decision: "approved",
                      notes: null,
                    }),
                  }, csrfToken);
                }, "Evidence review saved.")}>Approve evidence</button>}
                {canEditorialReview && <button className="secondary-button" onClick={() => void runAction(async () => {
                  await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/reviews`, {
                    method: "POST",
                    body: JSON.stringify({
                      stage: "editorial",
                      sourceAssessment: "verified",
                      factualAssessment: "not_assessed",
                      decision: "approved",
                      notes: null,
                    }),
                  }, csrfToken);
                }, "Editorial review saved.")}>Approve editorial review</button>}
                {canPublish && <button className="primary-button" onClick={() => void runAction(async () => {
                  await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/publish`, {
                    method: "POST",
                    body: JSON.stringify({}),
                  }, csrfToken);
                }, "Statement published to the public archive.")}>Publish</button>}
              </div>
            )}
            {statement.publicationStatus === "published" && <a className="public-record-link" href={`${import.meta.env.VITE_PUBLIC_SITE_URL ?? "http://localhost:5173"}/statements/${encodeURIComponent(statement.id)}`} target="_blank" rel="noreferrer">Open public record ↗</a>}
          </li>
        ))}</ul>}
    </section>
  );
}

function DraftEditor({
  statement,
  csrfToken,
  politicians,
  categories,
  runAction,
  onSaved,
}: {
  statement: Statement;
  csrfToken: string;
  politicians: Politician[];
  categories: Category[];
  runAction: (action: () => Promise<void>, message: string) => Promise<void>;
  onSaved: () => void;
}) {
  const [quotation, setQuotation] = useState(statement.quotation);
  const [politicianId, setPoliticianId] = useState(statement.politician.id);
  const [statementDate, setStatementDate] = useState(statement.statementDate ?? "");
  const [language, setLanguage] = useState(statement.language);
  const [statementType, setStatementType] = useState(statement.statementType);
  const [categoryId, setCategoryId] = useState(statement.categoryId ? String(statement.categoryId) : "");
  const [context, setContext] = useState(statement.context ?? "");
  const [location, setLocation] = useState(statement.location ?? "");
  const [sourceUrl, setSourceUrl] = useState("");

  return (
    <form className="draft-editor" onSubmit={(event) => {
      event.preventDefault();
      void runAction(async () => {
        await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}`, {
          method: "PUT",
          body: JSON.stringify({
            politicianId,
            quotation,
            statementDate: statementDate || null,
            datePrecision: statementDate ? "day" : "unknown",
            location: location || null,
            language,
            statementType,
            context: context || null,
            categoryId: categoryId ? Number(categoryId) : null,
          }),
        }, csrfToken);
        if (sourceUrl) {
          await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/sources`, {
            method: "POST",
            body: JSON.stringify({ sourceType: "other", url: sourceUrl }),
          }, csrfToken);
        }
        await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/submit`, {
          method: "POST",
          body: JSON.stringify({}),
        }, csrfToken);
        onSaved();
      }, "Updated statement submitted for review.");
    }}>
      <label>Quotation<textarea required rows={3} value={quotation} onChange={(event) => setQuotation(event.target.value)} /></label>
      <div className="form-row">
        <label>Politician<select value={politicianId} onChange={(event) => setPoliticianId(event.target.value)}>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        <label>Statement date<input type="date" value={statementDate} onChange={(event) => setStatementDate(event.target.value)} /></label>
      </div>
      <div className="form-row">
        <label>Type<select value={statementType} onChange={(event) => setStatementType(event.target.value)}><option value="promise">Promise</option><option value="factual_claim">Factual claim</option><option value="announcement">Announcement</option><option value="position">Position</option><option value="opinion">Opinion</option><option value="other">Other</option></select></label>
        <label>Language<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option><option value="other">Other</option></select></label>
      </div>
      <div className="form-row">
        <label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">No category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>Location<input value={location} onChange={(event) => setLocation(event.target.value)} /></label>
      </div>
      <label>Context<textarea rows={2} value={context} onChange={(event) => setContext(event.target.value)} /></label>
      <label>Add another source (optional)<input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" /></label>
      <button className="primary-button">Save draft & submit again</button>
    </form>
  );
}

function AuditPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    setError("");
    api<{ data: AuditLog[] }>("/api/v1/admin/audit-logs?limit=30")
      .then((response) => setLogs(response.data))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load the audit log."));
  }, []);

  useEffect(() => refresh(), [refresh]);

  return (
    <section className="audit-section">
      <div className="queue-heading">
        <div><p className="admin-eyebrow">TRACEABLE EDITORIAL ACTIONS</p><h2>Recent audit log</h2></div>
        <button className="quiet-refresh" type="button" onClick={refresh}>Refresh</button>
      </div>
      {error && <p className="admin-alert error" role="alert">{error}</p>}
      {!error && logs.length === 0
        ? <div className="queue-empty">No administrative actions have been recorded.</div>
        : <ul className="audit-list">{logs.map((log) => (
          <li key={log.id}>
            <span className="audit-action">{log.action.replaceAll("_", " ")}</span>
            <span>{log.entityType.replaceAll("_", " ")} · {log.entityId}</span>
            <span>{log.actor ?? "System"} · {new Date(log.createdAt).toLocaleString()}</span>
          </li>
        ))}</ul>}
    </section>
  );
}

export default App;
