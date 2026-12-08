export interface PoliticianSummary {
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

export interface PoliticianParty {
  name: string;
  nameSi: string | null;
  nameTa: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
}

export interface PoliticianPosition {
  title: string;
  constituency: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
}

export interface PoliticianProfile extends PoliticianSummary {
  biography: string | null;
  partyHistory: PoliticianParty[];
  positions: PoliticianPosition[];
}

export interface PartySummary {
  id: number;
  slug: string;
  name: string;
  nameSi: string | null;
  nameTa: string | null;
}

export interface PoliticianListQuery {
  q: string;
  partyId?: number;
  page: number;
  pageSize: number;
}

export interface PoliticianListResult {
  data: PoliticianSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PoliticianStore {
  list(query: PoliticianListQuery): Promise<PoliticianListResult>;
  findByPublicId(publicId: string): Promise<PoliticianProfile | null>;
  listParties(): Promise<PartySummary[]>;
  checkHealth(): Promise<void>;
}
