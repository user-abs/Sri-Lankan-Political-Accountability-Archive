import { describe, expect, it } from "vitest";
import { escapeStatementSearch, parseStatementListQuery } from "./query.js";

describe("parseStatementListQuery", () => {
  it("uses safe defaults and accepts supported filters", () => {
    expect(parseStatementListQuery({
      q: "  promise ",
      type: "promise",
      language: "si",
      from: "2024-01-01",
      to: "2024-12-31",
    })).toEqual({
      q: "promise",
      politician: undefined,
      categoryId: undefined,
      statementType: "promise",
      language: "si",
      from: "2024-01-01",
      to: "2024-12-31",
      page: 1,
      pageSize: 20,
    });
  });

  it("rejects oversized pages, unsupported filters, and reversed dates", () => {
    expect(() => parseStatementListQuery({ pageSize: "100" })).toThrow();
    expect(() => parseStatementListQuery({ type: "unsupported" })).toThrow();
    expect(() => parseStatementListQuery({ from: "2025-01-01", to: "2024-01-01" })).toThrow();
  });
});

it("escapes SQL LIKE wildcards in searches", () => {
  expect(escapeStatementSearch("promise%_!")).toBe("promise!%!_!!");
});
