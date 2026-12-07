import { z } from "zod";
import type { PoliticianListQuery } from "./types.js";

const querySchema = z.object({
  q: z.string().trim().max(100).default(""),
  partyId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export function parsePoliticianListQuery(input: unknown): PoliticianListQuery {
  return querySchema.parse(input);
}

export function escapeLikeQuery(query: string): string {
  return query.replace(/[!%_]/g, "!$&");
}
