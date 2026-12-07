import { z } from "zod";
import type { StatementLanguage, StatementListQuery, StatementType } from "./types.js";

const querySchema = z.object({
  q: z.string().trim().max(100).default(""),
  politician: z.string().trim().min(1).max(26).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  type: z.enum(["promise", "opinion", "factual_claim", "announcement", "position", "other"]).optional(),
  language: z.enum(["en", "si", "ta", "other"]).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).refine((value) => !value.from || !value.to || value.from <= value.to, {
  path: ["to"],
  message: "Must be on or after the from date",
});

export function parseStatementListQuery(input: unknown): StatementListQuery {
  const parsed = querySchema.parse(input);
  return {
    q: parsed.q,
    politician: parsed.politician,
    categoryId: parsed.categoryId,
    statementType: parsed.type as StatementType | undefined,
    language: parsed.language as StatementLanguage | undefined,
    from: parsed.from,
    to: parsed.to,
    page: parsed.page,
    pageSize: parsed.pageSize,
  };
}

export function escapeStatementSearch(query: string): string {
  return query.replace(/[!%_]/g, "!$&");
}
