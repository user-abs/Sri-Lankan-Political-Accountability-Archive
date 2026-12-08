import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LanguageProvider, LanguageSwitcher, useLanguage } from "./i18n.js";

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

function AppContent() {
  const { t } = useLanguage();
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
    return <main className="loading-view" role="status">{t("Loading editorial workspace…")}</main>;
  }

  if (!admin) {
    return <LoginPage onLogin={login} error={error} />;
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <a className="admin-brand" href="/" target="_blank" rel="noreferrer">
          <span className="admin-brand-mark">PA</span>
          <span>{t("EDITORIAL WORKSPACE")}</span>
        </a>
        <div className="admin-user">
          <span>{admin.displayName}<small>{t(admin.role)}</small></span>
          <LanguageSwitcher />
          <button type="button" className="quiet-button" onClick={logout}>{t("Sign out")}</button>
        </div>
      </header>

      <main className="workspace-main">
        <div className="workspace-title">
          <div>
            <p className="admin-eyebrow">{t("INDEPENDENT ARCHIVE · EDITORIAL")}</p>
            <h1>{t("Research & review")}</h1>
          </div>
          <span className="secure-label"><span /> {t("Restricted access")}</span>
        </div>

        {error && <p className="admin-alert error" role="alert">{error}</p>}
        {notice && <p className="admin-alert success" role="status">{notice}</p>}

        <section className="workflow-grid" aria-label={t("Create archive records")}>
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
        <span>{t("Records are not public until approved and published.")}</span>
        <span>{t("All editorial actions are audited.")}</span>
      </footer>
    </div>
  );
}

function LoginPage({ onLogin, error }: { onLogin: (email: string, password: string) => Promise<void>; error: string }) {
  const { t } = useLanguage();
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
          <span>{t("EDITORIAL WORKSPACE")}</span>
        </a>
        <div className="login-language"><LanguageSwitcher /></div>
        <p className="admin-eyebrow">{t("INDEPENDENT ARCHIVE")}</p>
        <h1>{t("Sign in")}</h1>
        <p className="login-intro">{t("Access is limited to authorized research and editorial staff.")}</p>
        {error && <p className="admin-alert error" role="alert">{error}</p>}
        <form className="admin-form login-form" onSubmit={submit}>
          <label>{t("Email address")}<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>{t("Password")}<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="primary-button" disabled={submitting}>{submitting ? t("Signing in…") : t("Sign in securely")}</button>
        </form>
        <a className="return-link" href="/">{t("← Return to public archive")}</a>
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
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("Researcher");

  return (
    <section className="admin-panel">
      <div className="panel-heading"><span className="step-number">00</span><div><h2>{t("Administrator access")}</h2><p>{t("Create individual staff accounts with least-privilege roles.")}</p></div></div>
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
        }, t("Administrator account created."));
      }}>
        <label>{t("Display name")}<input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
        <label>{t("Email address")}<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>{t("Initial password")}<input type="password" minLength={14} required value={password} onChange={(event) => setPassword(event.target.value)} /><span className="inline-note">{t("Use a unique credential and transfer it through a separate secure channel.")}</span></label>
        <label>{t("Role")}<select value={roleName} onChange={(event) => setRoleName(event.target.value)}>{roles.map((role) => <option key={role.id} value={role.name}>{t(role.name)}</option>)}</select></label>
        <button className="secondary-button">{t("Create staff account")}</button>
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
  const { t } = useLanguage();
  const [partyName, setPartyName] = useState("");
  const [partyNameSi, setPartyNameSi] = useState("");
  const [partyNameTa, setPartyNameTa] = useState("");
  const [partySlug, setPartySlug] = useState("");
  const [politicianName, setPoliticianName] = useState("");
  const [politicianNameSi, setPoliticianNameSi] = useState("");
  const [politicianNameTa, setPoliticianNameTa] = useState("");
  const [selectedPolitician, setSelectedPolitician] = useState("");
  const [selectedParty, setSelectedParty] = useState("");

  return (
    <section className="admin-panel">
      <div className="panel-heading"><span className="step-number">01</span><div><h2>{t("Profiles & parties")}</h2><p>{t("Build the reference directory before creating statements.")}</p></div></div>
      <form className="admin-form" onSubmit={(event) => {
        event.preventDefault();
        void runAction(async () => {
          await api("/api/v1/admin/parties", {
            method: "POST",
            body: JSON.stringify({ name: partyName, nameSi: partyNameSi || null, nameTa: partyNameTa || null, slug: partySlug }),
          }, csrfToken);
          setPartyName("");
          setPartyNameSi("");
          setPartyNameTa("");
          setPartySlug("");
        }, t("Political party created."));
      }}>
        <h3>{t("Add political party")}</h3>
        <div className="form-row">
          <label>{t("Party name")}<input required value={partyName} onChange={(event) => setPartyName(event.target.value)} /></label>
          <label>{t("URL slug")}<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={partySlug} onChange={(event) => setPartySlug(event.target.value)} placeholder="party-name" /></label>
        </div>
        <div className="form-row">
          <label>{t("Sinhala name (optional)")}<input lang="si" value={partyNameSi} onChange={(event) => setPartyNameSi(event.target.value)} /></label>
          <label>{t("Tamil name (optional)")}<input lang="ta" value={partyNameTa} onChange={(event) => setPartyNameTa(event.target.value)} /></label>
        </div>
        <button className="secondary-button">{t("Add party")}</button>
      </form>
      <form className="admin-form form-divider" onSubmit={(event) => {
        event.preventDefault();
        void runAction(async () => {
          const result = await api<{ data: { id: string } }>("/api/v1/admin/politicians", {
            method: "POST",
            body: JSON.stringify({ fullName: politicianName, fullNameSi: politicianNameSi || null, fullNameTa: politicianNameTa || null }),
          }, csrfToken);
          setSelectedPolitician(result.data.id);
          setPoliticianName("");
          setPoliticianNameSi("");
          setPoliticianNameTa("");
        }, t("Politician profile created."));
      }}>
        <h3>{t("Add politician profile")}</h3>
        <div className="form-row">
          <label>{t("Full name")}<input required value={politicianName} onChange={(event) => setPoliticianName(event.target.value)} /></label>
          <label>{t("Sinhala name (optional)")}<input lang="si" value={politicianNameSi} onChange={(event) => setPoliticianNameSi(event.target.value)} /></label>
        </div>
        <label>{t("Tamil name (optional)")}<input lang="ta" value={politicianNameTa} onChange={(event) => setPoliticianNameTa(event.target.value)} /></label>
        <button className="secondary-button">{t("Create profile")}</button>
      </form>
      {politicians.length > 0 && parties.length > 0 && (
        <form className="admin-form form-divider" onSubmit={(event) => {
          event.preventDefault();
          void runAction(async () => {
            await api(`/api/v1/admin/politicians/${encodeURIComponent(selectedPolitician)}/party-history`, {
              method: "POST",
              body: JSON.stringify({ partyId: Number(selectedParty), isCurrent: true }),
            }, csrfToken);
          }, t("Party affiliation added to profile history."));
        }}>
          <h3>{t("Record current party affiliation")}</h3>
          <div className="form-row">
            <label>{t("Politician")}<select required value={selectedPolitician} onChange={(event) => setSelectedPolitician(event.target.value)}>
              <option value="">{t("Select a profile")}</option>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select></label>
            <label>{t("Party")}<select required value={selectedParty} onChange={(event) => setSelectedParty(event.target.value)}>
              <option value="">{t("Select a party")}</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}
            </select></label>
          </div>
          <button className="secondary-button">{t("Add affiliation")}</button>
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
  const { t } = useLanguage();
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
      <div className="panel-heading"><span className="step-number">02</span><div><h2>{t("New statement record")}</h2><p>{t("Draft, document a source, then send it for independent review.")}</p></div></div>
      {politicians.length === 0
        ? <p className="inline-note">{t("Create a politician profile before adding statement records.")}</p>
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
          }, t("Statement submitted for independent review."));
        }}>
          <label>{t("Politician")}<select required value={politicianId} onChange={(event) => setPoliticianId(event.target.value)}>
            <option value="">{t("Select a politician")}</option>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select></label>
          <label>{t("Quotation")}<textarea required rows={3} maxLength={10000} lang={language === "other" ? undefined : language} value={quotation} onChange={(event) => setQuotation(event.target.value)} /><span className="inline-note">{t("Enter the statement in its original language; it will not be auto-translated.")}</span></label>
          <div className="form-row">
            <label>{t("Statement date")}<input type="date" value={statementDate} onChange={(event) => setStatementDate(event.target.value)} /></label>
            <label>{t("Language")}<select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="en">{t("English")}</option><option value="si">{t("Sinhala")}</option><option value="ta">{t("Tamil")}</option><option value="other">{t("Other")}</option>
            </select></label>
          </div>
          <div className="form-row">
            <label>{t("Statement type")}<select value={statementType} onChange={(event) => setStatementType(event.target.value)}>
              <option value="promise">{t("Promise")}</option><option value="factual_claim">{t("Factual claim")}</option><option value="announcement">{t("Announcement")}</option><option value="position">{t("Position")}</option><option value="opinion">{t("Opinion")}</option><option value="other">{t("Other")}</option>
            </select></label>
            <label>{t("Category")}<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">{t("No category")}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select></label>
          </div>
          <label>{t("Context")}<textarea rows={2} maxLength={10000} value={context} onChange={(event) => setContext(event.target.value)} /></label>
          <div className="form-row">
            <label>{t("Source URL")}<input type="url" required value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" /></label>
            <label>{t("Publisher")}<input value={publisher} onChange={(event) => setPublisher(event.target.value)} /></label>
          </div>
          <p className="inline-note">{t("A source link is required. Uploading preserved evidence files is not enabled yet.")}</p>
          <button className="primary-button">{t("Create & submit for review")}</button>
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
  const { t } = useLanguage();
  const canEvidenceReview = admin.permissions.includes("statements:evidence_review");
  const canEditorialReview = admin.permissions.includes("statements:editorial_review");
  const canPublish = admin.permissions.includes("statements:publish");
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <section className="queue-section">
      <div className="queue-heading">
        <div><p className="admin-eyebrow">{t("EDITORIAL WORKFLOW")}</p><h2>{t("Statement queue")}</h2></div>
        <span>{statements.length} {t("recent")} {t(statements.length === 1 ? "record" : "records")}</span>
      </div>
      {statements.length === 0
        ? <div className="queue-empty">{t("No statement records have been created yet.")}</div>
        : <ul className="queue-list">{statements.map((statement) => (
          <li key={statement.id} className="queue-item">
            <div className="queue-record">
              <div className="queue-meta"><span className={`status-pill status-${statement.publicationStatus}`}>{t(statement.publicationStatus.replaceAll("_", " "))}</span><span>{statement.statementDate ?? t("Date unknown")}</span><span>{statement.politician.name}</span></div>
              <p lang={statement.language === "other" ? undefined : statement.language}>{statement.quotation}</p>
              <small>{translateStatementType(statement.statementType, t)} · {statement.language.toUpperCase()} · {statement.sourceCount} {t(statement.sourceCount === 1 ? "source" : "sources")} · {t("Added by")} {statement.createdBy}</small>
              {statement.publicationStatus === "draft" && statement.createdById === admin.id && (
                <button className="draft-edit-toggle" type="button" onClick={() => setEditingId(editingId === statement.id ? null : statement.id)}>
                  {editingId === statement.id ? t("Close editor") : t("Edit draft & resubmit")}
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
                }, t("Evidence review saved."))}>{t("Approve evidence")}</button>}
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
                }, t("Editorial review saved."))}>{t("Approve editorial review")}</button>}
                {canPublish && <button className="primary-button" onClick={() => void runAction(async () => {
                  await api(`/api/v1/admin/statements/${encodeURIComponent(statement.id)}/publish`, {
                    method: "POST",
                    body: JSON.stringify({}),
                  }, csrfToken);
                }, t("Statement published to the public archive."))}>{t("Publish")}</button>}
              </div>
            )}
            {statement.publicationStatus === "published" && <a className="public-record-link" href={`${import.meta.env.VITE_PUBLIC_SITE_URL ?? "http://localhost:5173"}/statements/${encodeURIComponent(statement.id)}`} target="_blank" rel="noreferrer">{t("Open public record ↗")}</a>}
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
  const { t } = useLanguage();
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
      }, t("Updated statement submitted for review."));
    }}>
      <label>{t("Quotation")}<textarea required rows={3} lang={language === "other" ? undefined : language} value={quotation} onChange={(event) => setQuotation(event.target.value)} /><span className="inline-note">{t("Enter the statement in its original language; it will not be auto-translated.")}</span></label>
      <div className="form-row">
        <label>{t("Politician")}<select value={politicianId} onChange={(event) => setPoliticianId(event.target.value)}>{politicians.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        <label>{t("Statement date")}<input type="date" value={statementDate} onChange={(event) => setStatementDate(event.target.value)} /></label>
      </div>
      <div className="form-row">
        <label>{t("Type")}<select value={statementType} onChange={(event) => setStatementType(event.target.value)}><option value="promise">{t("Promise")}</option><option value="factual_claim">{t("Factual claim")}</option><option value="announcement">{t("Announcement")}</option><option value="position">{t("Position")}</option><option value="opinion">{t("Opinion")}</option><option value="other">{t("Other")}</option></select></label>
        <label>{t("Language")}<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">{t("English")}</option><option value="si">{t("Sinhala")}</option><option value="ta">{t("Tamil")}</option><option value="other">{t("Other")}</option></select></label>
      </div>
      <div className="form-row">
        <label>{t("Category")}<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">{t("No category")}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>{t("Location")}<input value={location} onChange={(event) => setLocation(event.target.value)} /></label>
      </div>
      <label>{t("Context")}<textarea rows={2} value={context} onChange={(event) => setContext(event.target.value)} /></label>
      <label>{t("Add another source (optional)")}<input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" /></label>
      <button className="primary-button">{t("Save draft & submit again")}</button>
    </form>
  );
}

function AuditPanel() {
  const { language, t } = useLanguage();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    setError("");
    api<{ data: AuditLog[] }>("/api/v1/admin/audit-logs?limit=30")
      .then((response) => setLogs(response.data))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : t("Could not load the audit log.")));
  }, [t]);

  useEffect(() => refresh(), [refresh]);

  return (
    <section className="audit-section">
      <div className="queue-heading">
        <div><p className="admin-eyebrow">{t("TRACEABLE EDITORIAL ACTIONS")}</p><h2>{t("Recent audit log")}</h2></div>
        <button className="quiet-refresh" type="button" onClick={refresh}>{t("Refresh")}</button>
      </div>
      {error && <p className="admin-alert error" role="alert">{error}</p>}
      {!error && logs.length === 0
        ? <div className="queue-empty">{t("No administrative actions have been recorded.")}</div>
        : <ul className="audit-list">{logs.map((log) => (
          <li key={log.id}>
            <span className="audit-action">{t(log.action.replaceAll("_", " "))}</span>
            <span>{t(log.entityType.replaceAll("_", " "))} · {log.entityId}</span>
            <span>{log.actor ?? t("System")} · {new Date(log.createdAt).toLocaleString(language === "si" ? "si-LK" : language === "ta" ? "ta-LK" : "en-LK")}</span>
          </li>
        ))}</ul>}
    </section>
  );
}

function translateStatementType(value: string, t: (text: string) => string): string {
  const labels: Record<string, string> = {
    promise: "Promise",
    factual_claim: "Factual claim",
    announcement: "Announcement",
    position: "Position",
    opinion: "Opinion",
    other: "Other",
  };
  return t(labels[value] ?? value.replaceAll("_", " "));
}

function App() {
  return <LanguageProvider><AppContent /></LanguageProvider>;
}

export default App;
