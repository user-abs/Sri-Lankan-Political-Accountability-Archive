export type StatementType = "promise" | "opinion" | "factual_claim" | "announcement" | "position" | "other";
export type StatementLanguage = "en" | "si" | "ta" | "other";
export type StatementSourceType =
  | "video"
  | "audio"
  | "transcript"
  | "document"
  | "article"
  | "social_post"
  | "press_release"
  | "archived_page"
  | "other";

export interface PublicStatementSummary {
  id: string;
  quotation: string;
  statementDate: string | null;
  language: StatementLanguage;
  statementType: StatementType;
  verificationStatus: string;
  factualAssessment: string;
  politician: { id: string; name: string; nameSi: string | null; nameTa: string | null };
  category: { id: number; name: string; nameSi: string | null; nameTa: string | null } | null;
}

export interface PublicStatement extends PublicStatementSummary {
  location: string | null;
  context: string | null;
  publishedAt: string | null;
  sources: Array<{
    type: StatementSourceType;
    url: string;
    publisher: string | null;
    publicationDate: string | null;
    archivedUrl: string | null;
  }>;
}

export interface StatementListQuery {
  q: string;
  politician: string | undefined;
  categoryId: number | undefined;
  statementType: StatementType | undefined;
  language: StatementLanguage | undefined;
  from: string | undefined;
  to: string | undefined;
  page: number;
  pageSize: number;
}

export interface StatementListResult {
  data: PublicStatementSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface StatementStore {
  listPublic(query: StatementListQuery): Promise<StatementListResult>;
  findPublic(publicId: string): Promise<PublicStatement | null>;
}
