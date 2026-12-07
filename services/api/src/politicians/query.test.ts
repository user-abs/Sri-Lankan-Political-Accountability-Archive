import { describe, expect, it } from "vitest";
import { escapeLikeQuery, parsePoliticianListQuery } from "./query.js";

describe("parsePoliticianListQuery", () => {
  it("applies safe defaults and trims the search query", () => {
    expect(parsePoliticianListQuery({ q: "  president  " })).toEqual({
      q: "president",
      partyId: undefined,
      page: 1,
      pageSize: 20,
    });
  });

  it("rejects unbounded page sizes and invalid party IDs", () => {
    expect(() => parsePoliticianListQuery({ pageSize: "51" })).toThrow();
    expect(() => parsePoliticianListQuery({ partyId: "0" })).toThrow();
  });
});

describe("escapeLikeQuery", () => {
  it("treats SQL LIKE wildcard characters as literal search text", () => {
    expect(escapeLikeQuery("100%_!")).toBe("100!%!_!!");
  });
});
