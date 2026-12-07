import { createHash, randomBytes } from "node:crypto";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createCsrfToken, verifyCsrfToken } from "./admin-auth.js";
import { requireCsrf } from "./middleware.js";

describe("CSRF token verification", () => {
  it("accepts only the token matching the stored digest", () => {
    const token = randomBytes(32).toString("base64url");
    const digest = createHash("sha256").update(token).digest("hex");

    expect(verifyCsrfToken(token, digest)).toBe(true);
    expect(verifyCsrfToken(`${token}x`, digest)).toBe(false);
    expect(verifyCsrfToken(token, "invalid")).toBe(false);
  });

  it("recovers the same CSRF token for repeated session checks", () => {
    const sessionToken = randomBytes(32).toString("base64url");
    const csrfToken = createCsrfToken(sessionToken);

    expect(createCsrfToken(sessionToken)).toBe(csrfToken);
    expect(csrfToken).not.toBe(sessionToken);
    expect(verifyCsrfToken(csrfToken, createHash("sha256").update(csrfToken).digest("hex"))).toBe(true);
  });

  describe("CSRF middleware", () => {
    it("blocks missing or mismatched tokens and allows the stored token", async () => {
      const token = randomBytes(32).toString("base64url");
      const digest = createHash("sha256").update(token).digest("hex");
      const app = express();
      app.use((request, _response, next) => {
        request.adminCsrfTokenHash = digest;
        next();
      });
      app.post("/mutate", requireCsrf, (_request, response) => response.status(204).end());

      expect((await request(app).post("/mutate")).status).toBe(403);
      expect((await request(app).post("/mutate").set("X-CSRF-Token", "wrong")).status).toBe(403);
      expect((await request(app).post("/mutate")
        .set("X-CSRF-Token", token)
        .set("Origin", "https://attacker.example")).status).toBe(403);
      expect((await request(app).post("/mutate").set("X-CSRF-Token", token)).status).toBe(204);
    });

    it("accepts a valid session token behind a trusted proxy when public and API hosts differ", async () => {
      const token = randomBytes(32).toString("base64url");
      const digest = createHash("sha256").update(token).digest("hex");
      const app = express();
      app.set("trust proxy", "loopback");
      app.use((request, _response, next) => {
        request.adminCsrfTokenHash = digest;
        next();
      });
      app.post("/mutate", requireCsrf, (_request, response) => response.status(204).end());

      const response = await request(app).post("/mutate")
        .set("Host", "localhost:3001")
        .set("X-Forwarded-Host", "localhost:5174")
        .set("Origin", "https://orange-disco-77x64jw74995c49w-5174.app.github.dev")
        .set("X-CSRF-Token", token);
      expect(response.status).toBe(204);
    });

    it("does not trust forwarded host headers from an untrusted proxy", async () => {
      const token = randomBytes(32).toString("base64url");
      const digest = createHash("sha256").update(token).digest("hex");
      const app = express();
      app.use((request, _response, next) => {
        request.adminCsrfTokenHash = digest;
        next();
      });
      app.post("/mutate", requireCsrf, (_request, response) => response.status(204).end());

      const response = await request(app).post("/mutate")
        .set("Host", "localhost:3001")
        .set("X-Forwarded-Host", "localhost:5174")
        .set("Origin", "http://localhost:5174")
        .set("X-CSRF-Token", token);
      expect(response.status).toBe(403);
    });
  });
});
