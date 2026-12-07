import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import type { PoliticianStore } from "../politicians/types.js";
import type { StatementStore } from "./types.js";

const politicianStore: PoliticianStore = {
  list: vi.fn(),
  findByPublicId: vi.fn(),
  listParties: vi.fn(),
  checkHealth: vi.fn(),
};

function createStatementStore(): StatementStore {
  return {
    listPublic: vi.fn().mockResolvedValue({
      data: [],
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    }),
    findPublic: vi.fn().mockResolvedValue(null),
  };
}

describe("public statement routes", () => {
  it("exposes published record search without authentication", async () => {
    const statements = createStatementStore();
    const response = await request(createApp({ politicians: politicianStore, statements }))
      .get("/api/v1/statements")
      .query({ q: "electricity", type: "promise", politician: "01ARZ3NDEKTSV4RRFFQ69G5FAV", pageSize: "10" });

    expect(response.status).toBe(200);
    expect(statements.listPublic).toHaveBeenCalledWith(expect.objectContaining({
      q: "electricity",
      statementType: "promise",
      politician: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
      pageSize: 10,
    }));
  });

  it("rejects invalid filters and returns not-found for unpublished or missing records", async () => {
    const statements = createStatementStore();
    const app = createApp({ politicians: politicianStore, statements });
    const invalid = await request(app).get("/api/v1/statements").query({ pageSize: "100" });
    const missing = await request(app).get("/api/v1/statements/unknown");

    expect(invalid.status).toBe(400);
    expect(statements.listPublic).not.toHaveBeenCalled();
    expect(missing.status).toBe(404);
  });
});
