import { useEffect, useState, type FormEvent } from "react";
import { LanguageProvider, LanguageSwitcher, localizedName, useLanguage } from "./i18n.js";

interface Politician {
  id: string;
  fullName: string;
  fullNameSi: string | null;
  fullNameTa: string | null;
  photographUrl: string | null;
  currentParty: string | null;
  currentPartySi: string | null;
  currentPartyTa: string | null;
  currentPosition: string | null;
}

interface PoliticianProfile extends Politician {
  biography: string | null;
  partyHistory: Array<{ name: string; nameSi: string | null; nameTa: string | null; startDate: string | null; endDate: string | null; isCurrent: boolean }>;
  positions: Array<{ title: string; constituency: string | null; startDate: string | null; endDate: string | null; isCurrent: boolean }>;
}

interface Party {
  id: number;
  slug: string;
  name: string;
  nameSi: string | null;
  nameTa: string | null;
}

interface PoliticianResponse {
  data: Politician[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface StatementSummary {
  id: string;
  quotation: string;
  statementDate: string | null;
  language: "en" | "si" | "ta" | "other";
  statementType: string;
  verificationStatus: string;
  factualAssessment: string;
  politician: { id: string; name: string; nameSi: string | null; nameTa: string | null };
  category: { id: number; name: string; nameSi: string | null; nameTa: string | null } | null;
}

interface StatementProfile extends StatementSummary {
  location: string | null;
  context: string | null;
  publishedAt: string | null;
  sources: Array<{
    type: string;
    url: string;
    publisher: string | null;
    publicationDate: string | null;
    archivedUrl: string | null;
  }>;
}

interface StatementResponse {
  data: StatementSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface PartyResponse {
  data: Party[];
}

interface Filters {
  query: string;
  partyId: string;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
      throw new Error(body.detail);
    }
    throw new Error(`Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function DirectoryPage() {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [partyId, setPartyId] = useState("");
  const [filters, setFilters] = useState<Filters>({ query: "", partyId: "" });
  const [parties, setParties] = useState<Party[]>([]);
  const [politicians, setPoliticians] = useState<Politician[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson<PartyResponse>("/api/v1/parties", controller.signal)
      .then((response) => setParties(response.data))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load political parties.");
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (filters.query) params.set("q", filters.query);
    if (filters.partyId) params.set("partyId", filters.partyId);

    setLoading(true);
    setError(null);
    fetchJson<PoliticianResponse>(`/api/v1/politicians?${params}`, controller.signal)
      .then((response) => {
        setPoliticians(response.data);
        setTotal(response.total);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load politician profiles.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters({ query: query.trim(), partyId });
  }

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("Political Accountability Archive home")}>
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <nav className="topbar-nav" aria-label={t("Main navigation")}>
          <a href="/">{t("Politicians")}</a>
          <a href="/statements">{t("Statements")}</a>
          <LanguageSwitcher />
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> {t("SRI LANKA · PUBLIC ARCHIVE")}</p>
            <h1 id="page-title">{t("The public record,")}<br /><em>{t("preserved.")}</em></h1>
            <p className="hero-description">
              {t("Explore the public statements and commitments of Sri Lankan politicians. Search the archive, follow the evidence, and see the record in context.")}
            </p>
          </div>
          <div className="hero-aside" aria-hidden="true">
            <span className="aside-index">{t("01 / DIRECTORY")}</span>
            <span className="aside-rule" />
            <span className="aside-copy">{t("Public information.")}<br />{t("A lasting record.")}</span>
          </div>
        </section>

        <section className="directory" aria-labelledby="directory-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t("EXPLORE THE ARCHIVE")}</p>
              <h2 id="directory-title">{t("Politician directory")}</h2>
            </div>
            <p className="record-count" aria-live="polite">
              {loading ? t("Loading profiles") : `${total} ${t(total === 1 ? "profile" : "profiles")}`}
            </p>
          </div>

          <form className="search-form" onSubmit={handleSearch}>
            <label className="search-field">
              <span className="sr-only">{t("Search names, parties, or positions")}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Search names, parties, or positions")}
              />
            </label>
            <label className="sr-only" htmlFor="party-filter">{t("Filter by party")}</label>
            <select id="party-filter" value={partyId} onChange={(event) => setPartyId(event.target.value)}>
              <option value="">{t("All parties")}</option>
              {parties.map((party) => (
                <option key={party.id} value={party.id}>{localizedName(party.name, party.nameSi, party.nameTa, language)}</option>
              ))}
            </select>
            <button type="submit">{t("Search")} <span aria-hidden="true">→</span></button>
          </form>

          <div className="results">
            {error && <p className="notice error" role="alert">{error}. {t("Please try again later.")}</p>}
            {!error && loading && <p className="notice" role="status">{t("Loading the public directory…")}</p>}
            {!error && !loading && politicians.length === 0 && (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">—</span>
                <h3>{t("No profiles found")}</h3>
                <p>
                  {filters.query || filters.partyId
                    ? t("Try another name or clear the party filter.")
                    : t("Politician profiles will appear here as records are reviewed and published.")}
                </p>
              </div>
            )}
            {!error && politicians.length > 0 && (
              <ul className="politician-grid">
                {politicians.map((politician) => (
                  <li key={politician.id}>
                    <a className="politician-card" href={`/politicians/${encodeURIComponent(politician.id)}`}>
                      <span className="portrait">
                        {politician.photographUrl
                          ? <img src={politician.photographUrl} alt="" loading="lazy" />
                          : <span aria-hidden="true">{politician.fullName.slice(0, 1)}</span>}
                      </span>
                      <span className="card-content">
                        <span className="card-name">{localizedName(politician.fullName, politician.fullNameSi, politician.fullNameTa, language)}</span>
                        {language !== "en" && <span className="card-native" lang="en">{politician.fullName}</span>}
                        {language !== "si" && politician.fullNameSi && <span className="card-native" lang="si">{politician.fullNameSi}</span>}
                        {language !== "ta" && politician.fullNameTa && <span className="card-native" lang="ta">{politician.fullNameTa}</span>}
                        <span className="card-meta">{politician.currentPosition ?? t("Public figure")}</span>
                        {politician.currentParty && <span className="party-tag">{localizedName(politician.currentParty, politician.currentPartySi, politician.currentPartyTa, language)}</span>}
                      </span>
                      <span className="card-arrow" aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="principle" aria-label={t("Archive principle")}>
          <span className="principle-mark" aria-hidden="true">“</span>
          <p>{t("Politicians may change their positions.")}<br /><strong>{t("The historical record should remain.")}</strong></p>
          <span className="principle-credit">{t("OUR FOUNDING PRINCIPLE")}</span>
        </section>
      </main>

      <footer className="footer">
        <span>{t("Independent civic information for Sri Lanka")}</span>
        <span>{t("Evidence first. Context always.")}</span>
      </footer>
    </div>
  );
}

function PoliticianPage({ id }: { id: string }) {
  const { language, t } = useLanguage();
  const [politician, setPolitician] = useState<PoliticianProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statementPage, setStatementPage] = useState(1);
  const [statements, setStatements] = useState<StatementResponse | null>(null);
  const [statementsError, setStatementsError] = useState<string | null>(null);
  const [statementsLoading, setStatementsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson<{ data: PoliticianProfile }>(`/api/v1/politicians/${encodeURIComponent(id)}`, controller.signal)
      .then((response) => setPolitician(response.data))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load this politician profile.");
        }
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      politician: id,
      page: String(statementPage),
      pageSize: "10",
    });

    setStatementsLoading(true);
    setStatementsError(null);
    fetchJson<StatementResponse>(`/api/v1/statements?${params}`, controller.signal)
      .then(setStatements)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setStatementsError(cause instanceof Error ? cause.message : "Could not load this politician's statements.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatementsLoading(false);
      });
    return () => controller.abort();
  }, [id, statementPage]);

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("Political Accountability Archive home")}>
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <div className="topbar-actions"><a className="back-link" href="/statements">{t("Browse statements ↗")}</a><LanguageSwitcher /></div>
      </header>
      <main className="profile-page">
        {error && <p className="notice error" role="alert">{error}</p>}
        {!error && !politician && <p className="notice" role="status">{t("Loading profile…")}</p>}
        {politician && (
          <>
            <p className="eyebrow"><span className="eyebrow-line" /> {t("PUBLIC PROFILE")}</p>
            <div className="profile-heading">
              <span className="portrait profile-portrait">
                {politician.photographUrl
                  ? <img src={politician.photographUrl} alt="" />
                  : <span aria-hidden="true">{politician.fullName.slice(0, 1)}</span>}
              </span>
              <div>
                <h1 className="profile-name">{localizedName(politician.fullName, politician.fullNameSi, politician.fullNameTa, language)}</h1>
                {language !== "en" && <p className="profile-native" lang="en">{politician.fullName}</p>}
                {language !== "si" && politician.fullNameSi && <p className="profile-native" lang="si">{politician.fullNameSi}</p>}
                {language !== "ta" && politician.fullNameTa && <p className="profile-native" lang="ta">{politician.fullNameTa}</p>}
                {politician.currentPosition && <p className="profile-current">{politician.currentPosition}</p>}
              </div>
            </div>
            {politician.biography && <p className="profile-biography">{politician.biography}</p>}
            <div className="profile-sections">
              <section>
                <h2>{t("Political affiliations")}</h2>
                {politician.partyHistory.length === 0
                  ? <p className="profile-empty">{t("No affiliations have been published.")}</p>
                  : <ul className="history-list">{politician.partyHistory.map((entry, index) => (
                    <li key={`${entry.name}-${entry.startDate ?? index}`}>
                      <strong>{localizedName(entry.name, entry.nameSi, entry.nameTa, language)}</strong>
                      <span>{formatPeriod(entry.startDate, entry.endDate, entry.isCurrent, t)}</span>
                    </li>
                  ))}</ul>}
              </section>
              <section>
                <h2>{t("Public positions")}</h2>
                {politician.positions.length === 0
                  ? <p className="profile-empty">{t("No positions have been published.")}</p>
                  : <ul className="history-list">{politician.positions.map((entry, index) => (
                    <li key={`${entry.title}-${entry.startDate ?? index}`}>
                      <strong>{entry.title}</strong>
                      {entry.constituency && <span>{entry.constituency}</span>}
                      <span>{formatPeriod(entry.startDate, entry.endDate, entry.isCurrent, t)}</span>
                    </li>
                  ))}</ul>}
              </section>
            </div>
            <section className="profile-statements" aria-labelledby="profile-statements-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{t("PUBLIC RECORD")}</p>
                  <h2 id="profile-statements-title">{t("Published statements")}</h2>
                </div>
                <p className="record-count" aria-live="polite">
                  {statementsLoading
                    ? t("Loading records")
                    : `${statements?.total ?? 0} ${t((statements?.total ?? 0) === 1 ? "record" : "records")}`}
                </p>
              </div>
              <a className="text-link profile-statements-link" href={`/statements?politician=${encodeURIComponent(id)}`}>
                {t("Browse all in the statement archive")} <span aria-hidden="true">↗</span>
              </a>
              <div className="statement-results" aria-live="polite">
                {statementsError && <p className="notice error" role="alert">{statementsError}</p>}
                {!statementsError && statementsLoading && <p className="notice" role="status">{t("Loading published statements…")}</p>}
                {!statementsError && !statementsLoading && statements?.data.length === 0 && (
                  <p className="profile-empty">{t("No statements have been published for this profile yet.")}</p>
                )}
                {!statementsError && statements && statements.data.length > 0 && (
                  <>
                    <ul className="statement-list">
                      {statements.data.map((statement) => (
                        <li key={statement.id}>
                          <a className="statement-card" href={`/statements/${encodeURIComponent(statement.id)}`}>
                            <span className="statement-card-meta">
                              <span>{formatStatementType(statement.statementType, t)}</span>
                              <span>{statement.statementDate ? formatDate(statement.statementDate, language) : t("Date not recorded")}</span>
                              <span>{formatLanguage(statement.language, t)}</span>
                            </span>
                            <span className="statement-quote" lang={statement.language === "other" ? undefined : statement.language}>{statement.quotation}</span>
                            <span className="statement-card-footer">
                              {statement.category && <span>{localizedName(statement.category.name, statement.category.nameSi, statement.category.nameTa, language)}</span>}
                              <span className="verification-tag">{formatStatus(statement.verificationStatus, t)}</span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    <div className="pagination">
                      <button type="button" disabled={statementPage <= 1} onClick={() => setStatementPage(statementPage - 1)}>{t("← Previous")}</button>
                      <span>{t("Page")} {statements.page} {t("of")} {Math.max(statements.totalPages, 1)}</span>
                      <button type="button" disabled={statementPage >= statements.totalPages} onClick={() => setStatementPage(statementPage + 1)}>{t("Next →")}</button>
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="footer">
        <span>{t("Independent civic information for Sri Lanka")}</span>
        <span>{t("Evidence first. Context always.")}</span>
      </footer>
    </div>
  );
}

function StatementDirectoryPage() {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ query: "", type: "", language: "" });
  const [politicianFilter] = useState(() => new URLSearchParams(window.location.search).get("politician")?.trim() ?? "");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<StatementResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (filters.query) params.set("q", filters.query);
    if (filters.type) params.set("type", filters.type);
    if (filters.language) params.set("language", filters.language);
    if (politicianFilter) params.set("politician", politicianFilter);
    setLoading(true);
    setError(null);
    fetchJson<StatementResponse>(`/api/v1/statements?${params}`, controller.signal)
      .then(setResult)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load statements.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, page, politicianFilter]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters({ ...filters, query: query.trim() });
  }

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("Political Accountability Archive home")}>
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <div className="topbar-actions"><a className="back-link" href="/">{t("← Politician directory")}</a><LanguageSwitcher /></div>
      </header>
      <main>
        <section className="hero statement-hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> {t("PUBLIC RECORDS")}</p>
            <h1>{t("Statements,")}<br /><em>{t("in context.")}</em></h1>
            <p className="hero-description">
              {t("Search published statements and commitments. Each record links to its available sources and review status.")}
            </p>
            <a className="text-link" href="/">{t("Browse politician profiles ↗")}</a>
          </div>
          <div className="hero-aside" aria-hidden="true">
            <span className="aside-index">{t("02 / STATEMENTS")}</span>
            <span className="aside-rule" />
            <span className="aside-copy">{t("Source first.")}<br />{t("Context always.")}</span>
          </div>
        </section>

        <section className="directory" aria-labelledby="statements-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t("SEARCH THE ARCHIVE")}</p>
              <h2 id="statements-title">{t("Published statements")}</h2>
            </div>
            <p className="record-count" aria-live="polite">
              {loading ? t("Loading records") : `${result?.total ?? 0} ${t(result?.total === 1 ? "record" : "records")}`}
            </p>
          </div>
          {politicianFilter && <a className="text-link archive-clear-filter" href="/statements">{t("Clear politician filter ↗")}</a>}
          <form className="search-form statement-search" onSubmit={submitSearch}>
            <label className="search-field">
              <span className="sr-only">{t("Search statements")}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" />
              </svg>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search quotations or politician names")} />
            </label>
            <label className="sr-only" htmlFor="statement-type">{t("Statement type")}</label>
            <select id="statement-type" value={filters.type} onChange={(event) => { setPage(1); setFilters({ ...filters, type: event.target.value }); }}>
              <option value="">{t("All statement types")}</option>
              <option value="promise">{t("Promise")}</option>
              <option value="factual_claim">{t("Factual claim")}</option>
              <option value="announcement">{t("Announcement")}</option>
              <option value="position">{t("Position")}</option>
              <option value="opinion">{t("Opinion")}</option>
              <option value="other">{t("Other")}</option>
            </select>
            <button type="submit">{t("Search")} <span aria-hidden="true">→</span></button>
          </form>
          <div className="language-filters" aria-label={t("Filter by language")}>
            <span>{t("Language")}</span>
            {([
              ["", t("All")],
              ["en", t("English")],
              ["si", t("Sinhala")],
              ["ta", t("Tamil")],
            ] as const).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={filters.language === value ? "language-chip selected" : "language-chip"}
                aria-pressed={filters.language === value}
                onClick={() => { setPage(1); setFilters({ ...filters, language: value }); }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="statement-results" aria-live="polite">
            {error && <p className="notice error" role="alert">{error}</p>}
            {!error && loading && <p className="notice" role="status">{t("Loading published statements…")}</p>}
            {!error && !loading && result?.data.length === 0 && (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">—</span>
                <h3>{t("No statements found")}</h3>
                <p>{filters.query || filters.type || filters.language
                  ? t("Try a different search or clear a filter.")
                  : t("Published statement records will appear here after independent review.")}</p>
              </div>
            )}
            {!error && result && result.data.length > 0 && (
              <>
                <ul className="statement-list">
                  {result.data.map((statement) => (
                    <li key={statement.id}>
                      <a className="statement-card" href={`/statements/${encodeURIComponent(statement.id)}`}>
                        <span className="statement-card-meta">
                          <span>{formatStatementType(statement.statementType, t)}</span>
                          <span>{statement.statementDate ? formatDate(statement.statementDate, language) : t("Date not recorded")}</span>
                          <span>{formatLanguage(statement.language, t)}</span>
                        </span>
                        <span className="statement-quote" lang={statement.language === "other" ? undefined : statement.language}>{statement.quotation}</span>
                        <span className="statement-card-footer">
                          <span>{localizedName(statement.politician.name, statement.politician.nameSi, statement.politician.nameTa, language)}</span>
                          <span className="verification-tag">{formatStatus(statement.verificationStatus, t)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="pagination">
                  <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("← Previous")}</button>
                  <span>{t("Page")} {result.page} {t("of")} {Math.max(result.totalPages, 1)}</span>
                  <button type="button" disabled={page >= result.totalPages} onClick={() => setPage(page + 1)}>{t("Next →")}</button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <footer className="footer">
        <span>{t("Independent civic information for Sri Lanka")}</span>
        <span>{t("Evidence first. Context always.")}</span>
      </footer>
    </div>
  );
}

function StatementPage({ id }: { id: string }) {
  const { language, t } = useLanguage();
  const [statement, setStatement] = useState<StatementProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson<{ data: StatementProfile }>(`/api/v1/statements/${encodeURIComponent(id)}`, controller.signal)
      .then((response) => setStatement(response.data))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load this statement.");
        }
      });
    return () => controller.abort();
  }, [id]);

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("Political Accountability Archive home")}>
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <div className="topbar-actions"><a className="back-link" href="/statements">{t("← Statement archive")}</a><LanguageSwitcher /></div>
      </header>
      <main className="detail-page">
        {error && <div className="empty-state detail-empty"><h2>{t("Record unavailable")}</h2><p>{error}</p></div>}
        {!error && !statement && <p className="notice" role="status">{t("Loading statement record…")}</p>}
        {statement && (
          <>
            <p className="eyebrow"><span className="eyebrow-line" /> {t("STATEMENT RECORD")} · {statement.id}</p>
            <div className="detail-meta">
              <span>{formatStatementType(statement.statementType, t)}</span>
              <span>{statement.statementDate ? formatDate(statement.statementDate, language) : t("Date not recorded")}</span>
              <span>{formatLanguage(statement.language, t)}</span>
              {statement.location && <span>{statement.location}</span>}
            </div>
            <blockquote className="statement-detail-quote" lang={statement.language === "other" ? undefined : statement.language}>“{statement.quotation}”</blockquote>
            <p className="statement-attribution">
              <a href={`/politicians/${encodeURIComponent(statement.politician.id)}`}>{localizedName(statement.politician.name, statement.politician.nameSi, statement.politician.nameTa, language)}</a>
              {statement.category && <span> · {localizedName(statement.category.name, statement.category.nameSi, statement.category.nameTa, language)}</span>}
            </p>
            <div className="assessment-panel">
              <div><span>{t("Source status")}</span><strong>{formatStatus(statement.verificationStatus, t)}</strong></div>
              <div><span>{t("Factual assessment")}</span><strong>{formatStatus(statement.factualAssessment, t)}</strong></div>
            </div>
            {statement.context && <section className="detail-section"><h2>{t("Context")}</h2><p>{statement.context}</p></section>}
            <section className="detail-section">
              <h2>{t("Sources & evidence")}</h2>
              {statement.sources.length === 0
                ? <p className="profile-empty">{t("No source links are currently available.")}</p>
                : <ul className="source-list">{statement.sources.map((source, index) => (
                  <li key={`${source.url}-${index}`}>
                    <span className="source-type">{formatStatementType(source.type, t)}</span>
                    {source.publisher && <strong>{source.publisher}</strong>}
                    <a href={source.url} target="_blank" rel="noreferrer">{source.url}</a>
                    {source.publicationDate && <span>{t("Published")} {formatDate(source.publicationDate, language)}</span>}
                    {source.archivedUrl && <a href={source.archivedUrl} target="_blank" rel="noreferrer">{t("Archived copy ↗")}</a>}
                  </li>
                ))}</ul>}
            </section>
            <p className="record-note">{t("This record reflects the archive’s review at publication. Source verification and factual assessment are distinct.")}</p>
          </>
        )}
      </main>
      <footer className="footer">
        <span>{t("Independent civic information for Sri Lanka")}</span>
        <span>{t("Evidence first. Context always.")}</span>
      </footer>
    </div>
  );
}

function formatDate(value: string, language: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  const locale = language === "si" ? "si-LK" : language === "ta" ? "ta-LK" : "en-LK";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatStatementType(value: string, t: (text: string) => string): string {
  const labels: Record<string, string> = {
    promise: "Promise",
    factual_claim: "Factual claim",
    announcement: "Announcement",
    position: "Position",
    opinion: "Opinion",
    other: "Other",
    video: "Video",
    audio: "Audio",
    transcript: "Transcript",
    document: "Document",
    article: "Article",
    social_post: "Social post",
    press_release: "Press release",
    archived_page: "Archived page",
  };
  return t(labels[value] ?? value.replaceAll("_", " "));
}

function formatLanguage(value: string, t: (text: string) => string): string {
  const labels: Record<string, string> = { en: "English", si: "Sinhala", ta: "Tamil", other: "Other" };
  return `${t("Language")}: ${t(labels[value] ?? "Other")}`;
}

function formatStatus(value: string, t: (text: string) => string): string {
  return t(value.replaceAll("_", " "));
}

function formatPeriod(startDate: string | null, endDate: string | null, isCurrent: boolean, t: (text: string) => string): string {
  if (!startDate && !endDate) return isCurrent ? t("Current") : t("Dates not recorded");
  const start = startDate?.slice(0, 4) ?? t("Unknown");
  const end = isCurrent ? t("Present") : endDate?.slice(0, 4) ?? t("Unknown");
  return `${start} – ${end}`;
}

function AppContent() {
  if (window.location.pathname === "/statements" || window.location.pathname === "/statements/") {
    return <StatementDirectoryPage />;
  }
  const statementMatch = window.location.pathname.match(/^\/statements\/([^/]+)\/?$/);
  if (statementMatch) {
    return <StatementPage id={decodePathSegment(statementMatch[1] ?? "")} />;
  }
  const match = window.location.pathname.match(/^\/politicians\/([^/]+)\/?$/);
  if (!match) return <DirectoryPage />;

  return <PoliticianPage id={decodePathSegment(match[1] ?? "")} />;
}

function App() {
  return <LanguageProvider><AppContent /></LanguageProvider>;
}

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

export default App;
