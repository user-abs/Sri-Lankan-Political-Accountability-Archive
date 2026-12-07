import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import type { PoliticianStore } from "./politicians/types.js";

function createStore(): PoliticianStore {
  return {
    list: vi.fn<PoliticianStore["list"]>().mockResolvedValue({
      data: [],
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    }),
    findByPublicId: vi.fn<PoliticianStore["findByPublicId"]>().mockResolvedValue(null),
    listParties: vi.fn<PoliticianStore["listParties"]>().mockResolvedValue([]),
    checkHealth: vi.fn<PoliticianStore["checkHealth"]>().mockResolvedValue(),
  };
}

describe("public API", () => {
  it("passes validated directory filters to the store", async () => {
    const store = createStore();
    const response = await request(createApp(store))
      .get("/api/v1/politicians")
      .query({ q: "  search term ", partyId: "4", page: "2", pageSize: "10" });

    expect(response.status).toBe(200);
    expect(store.list).toHaveBeenCalledWith({
      q: "search term",
      partyId: 4,
      page: 2,
      pageSize: 10,
    });
  });

  it("returns a client error for invalid filters without querying the store", async () => {
    const store = createStore();
    const response = await request(createApp(store))
      .get("/api/v1/politicians")
      .query({ pageSize: "100" });

    expect(response.status).toBe(400);
    expect(response.body.title).toBe("Invalid Request");
    expect(store.list).not.toHaveBeenCalled();
  });

  it("returns not found for an unknown permanent profile identifier", async () => {
    const store = createStore();
    const response = await request(createApp(store)).get("/api/v1/politicians/unknown");

    expect(response.status).toBe(404);
    expect(response.body.title).toBe("Not Found");
  });
});
