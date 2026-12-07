import { useEffect, useState, type FormEvent } from "react";

interface Politician {
  id: string;
  fullName: string;
  fullNameSi: string | null;
  fullNameTa: string | null;
  photographUrl: string | null;
  currentParty: string | null;
  currentPosition: string | null;
}

interface PoliticianProfile extends Politician {
  biography: string | null;
  partyHistory: Array<{ name: string; startDate: string | null; endDate: string | null; isCurrent: boolean }>;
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
  politician: { id: string; name: string };
  category: { id: number; name: string } | null;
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
        <a className="brand" href="/" aria-label="Political Accountability Archive home">
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <nav className="topbar-nav" aria-label="Main navigation">
          <a href="/">Politicians</a>
          <a href="/statements">Statements</a>
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> SRI LANKA · PUBLIC ARCHIVE</p>
            <h1 id="page-title">The public record,<br /><em>preserved.</em></h1>
            <p className="hero-description">
              Explore the public statements and commitments of Sri Lankan politicians.
              Search the archive, follow the evidence, and see the record in context.
            </p>
          </div>
          <div className="hero-aside" aria-hidden="true">
            <span className="aside-index">01 / DIRECTORY</span>
            <span className="aside-rule" />
            <span className="aside-copy">Public information.<br />A lasting record.</span>
          </div>
        </section>

        <section className="directory" aria-labelledby="directory-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">EXPLORE THE ARCHIVE</p>
              <h2 id="directory-title">Politician directory</h2>
            </div>
            <p className="record-count" aria-live="polite">
              {loading ? "Loading profiles" : `${total} ${total === 1 ? "profile" : "profiles"}`}
            </p>
          </div>

          <form className="search-form" onSubmit={handleSearch}>
            <label className="search-field">
              <span className="sr-only">Search names, parties, or positions</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search names, parties, or positions"
              />
            </label>
            <label className="sr-only" htmlFor="party-filter">Filter by party</label>
            <select id="party-filter" value={partyId} onChange={(event) => setPartyId(event.target.value)}>
              <option value="">All parties</option>
              {parties.map((party) => (
                <option key={party.id} value={party.id}>{party.name}</option>
              ))}
            </select>
            <button type="submit">Search <span aria-hidden="true">→</span></button>
          </form>

          <div className="results">
            {error && <p className="notice error" role="alert">{error}. Please try again later.</p>}
            {!error && loading && <p className="notice" role="status">Loading the public directory…</p>}
            {!error && !loading && politicians.length === 0 && (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">—</span>
                <h3>No profiles found</h3>
                <p>
                  {filters.query || filters.partyId
                    ? "Try another name or clear the party filter."
                    : "Politician profiles will appear here as records are reviewed and published."}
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
                        <span className="card-name">{politician.fullName}</span>
                        {politician.fullNameSi && <span className="card-native" lang="si">{politician.fullNameSi}</span>}
                        {politician.fullNameTa && <span className="card-native" lang="ta">{politician.fullNameTa}</span>}
                        <span className="card-meta">{politician.currentPosition ?? "Public figure"}</span>
                        {politician.currentParty && <span className="party-tag">{politician.currentParty}</span>}
                      </span>
                      <span className="card-arrow" aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="principle" aria-label="Archive principle">
          <span className="principle-mark" aria-hidden="true">“</span>
          <p>Politicians may change their positions.<br /><strong>The historical record should remain.</strong></p>
          <span className="principle-credit">OUR FOUNDING PRINCIPLE</span>
        </section>
      </main>

      <footer className="footer">
        <span>Independent civic information for Sri Lanka</span>
        <span>Evidence first. Context always.</span>
      </footer>
    </div>
  );
}

function PoliticianPage({ id }: { id: string }) {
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
        <a className="brand" href="/" aria-label="Political Accountability Archive home">
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <a className="back-link" href="/statements">Browse statements ↗</a>
      </header>
      <main className="profile-page">
        {error && <p className="notice error" role="alert">{error}</p>}
        {!error && !politician && <p className="notice" role="status">Loading profile…</p>}
        {politician && (
          <>
            <p className="eyebrow"><span className="eyebrow-line" /> PUBLIC PROFILE</p>
            <div className="profile-heading">
              <span className="portrait profile-portrait">
                {politician.photographUrl
                  ? <img src={politician.photographUrl} alt="" />
                  : <span aria-hidden="true">{politician.fullName.slice(0, 1)}</span>}
              </span>
              <div>
                <h1 className="profile-name">{politician.fullName}</h1>
                {politician.fullNameSi && <p className="profile-native" lang="si">{politician.fullNameSi}</p>}
                {politician.fullNameTa && <p className="profile-native" lang="ta">{politician.fullNameTa}</p>}
                {politician.currentPosition && <p className="profile-current">{politician.currentPosition}</p>}
              </div>
            </div>
            {politician.biography && <p className="profile-biography">{politician.biography}</p>}
            <div className="profile-sections">
              <section>
                <h2>Political affiliations</h2>
                {politician.partyHistory.length === 0
                  ? <p className="profile-empty">No affiliations have been published.</p>
                  : <ul className="history-list">{politician.partyHistory.map((entry, index) => (
                    <li key={`${entry.name}-${entry.startDate ?? index}`}>
                      <strong>{entry.name}</strong>
                      <span>{formatPeriod(entry.startDate, entry.endDate, entry.isCurrent)}</span>
                    </li>
                  ))}</ul>}
              </section>
              <section>
                <h2>Public positions</h2>
                {politician.positions.length === 0
                  ? <p className="profile-empty">No positions have been published.</p>
                  : <ul className="history-list">{politician.positions.map((entry, index) => (
                    <li key={`${entry.title}-${entry.startDate ?? index}`}>
                      <strong>{entry.title}</strong>
                      {entry.constituency && <span>{entry.constituency}</span>}
                      <span>{formatPeriod(entry.startDate, entry.endDate, entry.isCurrent)}</span>
                    </li>
                  ))}</ul>}
              </section>
            </div>
            <section className="profile-statements" aria-labelledby="profile-statements-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">PUBLIC RECORD</p>
                  <h2 id="profile-statements-title">Published statements</h2>
                </div>
                <p className="record-count" aria-live="polite">
                  {statementsLoading
                    ? "Loading records"
                    : `${statements?.total ?? 0} ${(statements?.total ?? 0) === 1 ? "record" : "records"}`}
                </p>
              </div>
              <a className="text-link profile-statements-link" href={`/statements?politician=${encodeURIComponent(id)}`}>
                Browse all in the statement archive <span aria-hidden="true">↗</span>
              </a>
              <div className="statement-results" aria-live="polite">
                {statementsError && <p className="notice error" role="alert">{statementsError}</p>}
                {!statementsError && statementsLoading && <p className="notice" role="status">Loading published statements…</p>}
                {!statementsError && !statementsLoading && statements?.data.length === 0 && (
                  <p className="profile-empty">No statements have been published for this profile yet.</p>
                )}
                {!statementsError && statements && statements.data.length > 0 && (
                  <>
                    <ul className="statement-list">
                      {statements.data.map((statement) => (
                        <li key={statement.id}>
                          <a className="statement-card" href={`/statements/${encodeURIComponent(statement.id)}`}>
                            <span className="statement-card-meta">
                              <span>{formatStatementType(statement.statementType)}</span>
                              <span>{statement.statementDate ? formatDate(statement.statementDate) : "Date not recorded"}</span>
                            </span>
                            <span className="statement-quote">{statement.quotation}</span>
                            <span className="statement-card-footer">
                              {statement.category && <span>{statement.category.name}</span>}
                              <span className="verification-tag">{formatStatus(statement.verificationStatus)}</span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    <div className="pagination">
                      <button type="button" disabled={statementPage <= 1} onClick={() => setStatementPage(statementPage - 1)}>← Previous</button>
                      <span>Page {statements.page} of {Math.max(statements.totalPages, 1)}</span>
                      <button type="button" disabled={statementPage >= statements.totalPages} onClick={() => setStatementPage(statementPage + 1)}>Next →</button>
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="footer">
        <span>Independent civic information for Sri Lanka</span>
        <span>Evidence first. Context always.</span>
      </footer>
    </div>
  );
}

function StatementDirectoryPage() {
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
        <a className="brand" href="/" aria-label="Political Accountability Archive home">
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <a className="back-link" href="/">← Politician directory</a>
      </header>
      <main>
        <section className="hero statement-hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> PUBLIC RECORDS</p>
            <h1>Statements,<br /><em>in context.</em></h1>
            <p className="hero-description">
              Search published statements and commitments. Each record links to its available sources and review status.
            </p>
            <a className="text-link" href="/">Browse politician profiles <span aria-hidden="true">↗</span></a>
          </div>
          <div className="hero-aside" aria-hidden="true">
            <span className="aside-index">02 / STATEMENTS</span>
            <span className="aside-rule" />
            <span className="aside-copy">Source first.<br />Context always.</span>
          </div>
        </section>

        <section className="directory" aria-labelledby="statements-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SEARCH THE ARCHIVE</p>
              <h2 id="statements-title">Published statements</h2>
            </div>
            <p className="record-count" aria-live="polite">
              {loading ? "Loading records" : `${result?.total ?? 0} ${result?.total === 1 ? "record" : "records"}`}
            </p>
          </div>
          {politicianFilter && <a className="text-link archive-clear-filter" href="/statements">Clear politician filter ↗</a>}
          <form className="search-form statement-search" onSubmit={submitSearch}>
            <label className="search-field">
              <span className="sr-only">Search statements</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" />
              </svg>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search quotations or politician names" />
            </label>
            <label className="sr-only" htmlFor="statement-type">Statement type</label>
            <select id="statement-type" value={filters.type} onChange={(event) => { setPage(1); setFilters({ ...filters, type: event.target.value }); }}>
              <option value="">All statement types</option>
              <option value="promise">Promise</option>
              <option value="factual_claim">Factual claim</option>
              <option value="announcement">Announcement</option>
              <option value="position">Position</option>
              <option value="opinion">Opinion</option>
              <option value="other">Other</option>
            </select>
            <button type="submit">Search <span aria-hidden="true">→</span></button>
          </form>
          <div className="language-filters" aria-label="Filter by language">
            <span>Language</span>
            {([
              ["", "All"],
              ["en", "English"],
              ["si", "Sinhala"],
              ["ta", "Tamil"],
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
            {!error && loading && <p className="notice" role="status">Loading published statements…</p>}
            {!error && !loading && result?.data.length === 0 && (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">—</span>
                <h3>No statements found</h3>
                <p>{filters.query || filters.type || filters.language
                  ? "Try a different search or clear a filter."
                  : "Published statement records will appear here after independent review."}</p>
              </div>
            )}
            {!error && result && result.data.length > 0 && (
              <>
                <ul className="statement-list">
                  {result.data.map((statement) => (
                    <li key={statement.id}>
                      <a className="statement-card" href={`/statements/${encodeURIComponent(statement.id)}`}>
                        <span className="statement-card-meta">
                          <span>{formatStatementType(statement.statementType)}</span>
                          <span>{statement.statementDate ? formatDate(statement.statementDate) : "Date not recorded"}</span>
                        </span>
                        <span className="statement-quote">{statement.quotation}</span>
                        <span className="statement-card-footer">
                          <span>{statement.politician.name}</span>
                          <span className="verification-tag">{formatStatus(statement.verificationStatus)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="pagination">
                  <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
                  <span>Page {result.page} of {Math.max(result.totalPages, 1)}</span>
                  <button type="button" disabled={page >= result.totalPages} onClick={() => setPage(page + 1)}>Next →</button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <footer className="footer">
        <span>Independent civic information for Sri Lanka</span>
        <span>Evidence first. Context always.</span>
      </footer>
    </div>
  );
}

function StatementPage({ id }: { id: string }) {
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
        <a className="brand" href="/" aria-label="Political Accountability Archive home">
          <span className="brand-mark" aria-hidden="true">PA</span>
          <span className="brand-name">Political Accountability<br />Archive</span>
        </a>
        <a className="back-link" href="/statements">← Statement archive</a>
      </header>
      <main className="detail-page">
        {error && <div className="empty-state detail-empty"><h2>Record unavailable</h2><p>{error}</p></div>}
        {!error && !statement && <p className="notice" role="status">Loading statement record…</p>}
        {statement && (
          <>
            <p className="eyebrow"><span className="eyebrow-line" /> STATEMENT RECORD · {statement.id}</p>
            <div className="detail-meta">
              <span>{formatStatementType(statement.statementType)}</span>
              <span>{statement.statementDate ? formatDate(statement.statementDate) : "Date not recorded"}</span>
              {statement.location && <span>{statement.location}</span>}
            </div>
            <blockquote className="statement-detail-quote">“{statement.quotation}”</blockquote>
            <p className="statement-attribution">
              <a href={`/politicians/${encodeURIComponent(statement.politician.id)}`}>{statement.politician.name}</a>
              {statement.category && <span> · {statement.category.name}</span>}
            </p>
            <div className="assessment-panel">
              <div><span>Source status</span><strong>{formatStatus(statement.verificationStatus)}</strong></div>
              <div><span>Factual assessment</span><strong>{formatStatus(statement.factualAssessment)}</strong></div>
            </div>
            {statement.context && <section className="detail-section"><h2>Context</h2><p>{statement.context}</p></section>}
            <section className="detail-section">
              <h2>Sources & evidence</h2>
              {statement.sources.length === 0
                ? <p className="profile-empty">No source links are currently available.</p>
                : <ul className="source-list">{statement.sources.map((source, index) => (
                  <li key={`${source.url}-${index}`}>
                    <span className="source-type">{formatStatementType(source.type)}</span>
                    {source.publisher && <strong>{source.publisher}</strong>}
                    <a href={source.url} target="_blank" rel="noreferrer">{source.url}</a>
                    {source.publicationDate && <span>Published {formatDate(source.publicationDate)}</span>}
                    {source.archivedUrl && <a href={source.archivedUrl} target="_blank" rel="noreferrer">Archived copy ↗</a>}
                  </li>
                ))}</ul>}
            </section>
            <p className="record-note">This record reflects the archive’s review at publication. Source verification and factual assessment are distinct.</p>
          </>
        )}
      </main>
      <footer className="footer">
        <span>Independent civic information for Sri Lanka</span>
        <span>Evidence first. Context always.</span>
      </footer>
    </div>
  );
}

function formatDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatStatementType(value: string): string {
  return value.replaceAll("_", " ");
}

function formatStatus(value: string): string {
  return value.replaceAll("_", " ");
}

function formatPeriod(startDate: string | null, endDate: string | null, isCurrent: boolean): string {
  if (!startDate && !endDate) return isCurrent ? "Current" : "Dates not recorded";
  const start = startDate?.slice(0, 4) ?? "Unknown";
  const end = isCurrent ? "Present" : endDate?.slice(0, 4) ?? "Unknown";
  return `${start} – ${end}`;
}

function App() {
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

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

export default App;
