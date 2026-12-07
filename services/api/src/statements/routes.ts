import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import type { AdminAuthService } from "../auth/admin-auth.js";
import { getCookie, requireAdmin, requireCsrf, requirePermission, SESSION_COOKIE } from "../auth/middleware.js";
import type { AdminIdentity } from "../auth/admin-auth.js";
import type { MySqlEditorialStore } from "./editorial-store.js";
import {
  EditorialConflictError,
  EditorialNotFoundError,
  EditorialValidationError,
} from "./editorial-store.js";

const loginSchema = z.object({
  email: z.email().max(255),
  password: z.string().min(1).max(200),
});

const adminUserSchema = z.object({
  email: z.email().max(255),
  displayName: z.string().trim().min(2).max(255),
  password: z.string().min(14).max(200),
  roleName: z.enum(["Researcher", "Verifier", "Editor", "Chief Editor", "Super Administrator"]),
});

const partySchema = z.object({
  name: z.string().trim().min(2).max(255),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  nameSi: z.string().trim().max(255).nullable().optional(),
  nameTa: z.string().trim().max(255).nullable().optional(),
});

const politicianSchema = z.object({
  fullName: z.string().trim().min(2).max(255),
  fullNameSi: z.string().trim().max(255).nullable().optional(),
  fullNameTa: z.string().trim().max(255).nullable().optional(),
  biography: z.string().trim().max(10000).nullable().optional(),
});

const partyHistorySchema = z.object({
  partyId: z.coerce.number().int().positive(),
  startDate: z.iso.date().nullable().optional(),
  isCurrent: z.boolean().default(false),
});

const statementSchema = z.object({
  politicianId: z.string().length(26),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  quotation: z.string().trim().min(2).max(10000),
  statementDate: z.iso.date().nullable().optional(),
  datePrecision: z.enum(["day", "month", "year", "unknown"]).default("unknown"),
  location: z.string().trim().max(255).nullable().optional(),
  language: z.enum(["en", "si", "ta", "other"]),
  statementType: z.enum(["promise", "opinion", "factual_claim", "announcement", "position", "other"]),
  context: z.string().trim().max(10000).nullable().optional(),
});

const httpUrl = z.url().max(2048).refine((value) => ["http:", "https:"].includes(new URL(value).protocol));

const sourceSchema = z.object({
  sourceType: z.enum(["video", "audio", "transcript", "document", "article", "social_post", "press_release", "archived_page", "other"]),
  url: httpUrl,
  publisher: z.string().trim().max(255).nullable().optional(),
  publicationDate: z.iso.date().nullable().optional(),
  archivedUrl: httpUrl.nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

const reviewSchema = z.object({
  stage: z.enum(["evidence", "editorial"]),
  sourceAssessment: z.enum(["not_reviewed", "verified", "disputed", "insufficient_evidence"]),
  factualAssessment: z.enum(["not_applicable", "supported", "disputed", "misleading", "false", "insufficient_evidence", "not_assessed"]),
  decision: z.enum(["approved", "changes_required", "disputed", "rejected"]),
  notes: z.string().trim().max(5000).nullable().optional(),
}).superRefine((review, context) => {
  if (review.stage === "evidence" && review.decision === "approved" && review.sourceAssessment !== "verified") {
    context.addIssue({
      code: "custom",
      path: ["sourceAssessment"],
      message: "Evidence review approval requires a verified source assessment",
    });
  }
});

function nullable(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

function setSessionCookie(response: Response, token: string, secure: boolean): void {
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000,
  });
}

function adminIdentity(request: Request): AdminIdentity {
  if (!request.admin) throw new Error("Authenticated route missing administrator identity");
  return request.admin;
}

export function createStatementRouter(
  auth: AdminAuthService,
  editorial: MySqlEditorialStore,
  cookieSecure: boolean,
) {
  const router = Router();
  router.use("/api/v1/admin", (_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { type: "about:blank", title: "Too Many Requests", status: 429 },
  });

  router.post("/api/v1/admin/auth/login", loginLimiter, async (request, response) => {
    const input = loginSchema.parse(request.body);
    const session = await auth.login(input.email, input.password);
    if (!session) {
      response.status(401).json({
        type: "about:blank",
        title: "Unauthorized",
        status: 401,
        detail: "Email or password is incorrect.",
      });
      return;
    }
    setSessionCookie(response, session.token, cookieSecure);
    response.json({ data: session.identity, csrfToken: session.csrfToken });
  });

  router.get("/api/v1/admin/auth/me", requireAdmin(auth), async (request, response) => {
    const token = getCookie(request, SESSION_COOKIE);
    if (!token) {
      response.status(401).json({ type: "about:blank", title: "Unauthorized", status: 401 });
      return;
    }
    const csrfToken = await auth.getCsrfToken(token);
    response.json({ data: adminIdentity(request), csrfToken });
  });

  router.post("/api/v1/admin/auth/logout", requireAdmin(auth), requireCsrf, async (request, response) => {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) await auth.logout(token);
    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: "strict",
      path: "/",
    });
    response.status(204).end();
  });

  router.get(
    "/api/v1/admin/roles",
    requireAdmin(auth),
    requirePermission("admins:manage"),
    async (_request, response) => {
      response.json({ data: await editorial.listRoles() });
    },
  );

  router.post(
    "/api/v1/admin/users",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("admins:manage"),
    async (request, response) => {
      const input = adminUserSchema.parse(request.body);
      const result = await editorial.createAdminUser(
        adminIdentity(request).id,
        input,
        request.requestId,
      );
      response.status(201).json({ data: result });
    },
  );

  router.get(
    "/api/v1/admin/audit-logs",
    requireAdmin(auth),
    requirePermission("audit:read"),
    async (request, response) => {
      const { limit } = z.object({
        limit: z.coerce.number().int().min(1).max(100).default(50),
      }).parse(request.query);
      response.json({ data: await editorial.listAuditLogs(limit) });
    },
  );

  router.get("/api/v1/admin/parties", requireAdmin(auth), async (_request, response) => {
    response.json({ data: await editorial.listParties() });
  });

  router.post(
    "/api/v1/admin/parties",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("politicians:write"),
    async (request, response) => {
      const input = partySchema.parse(request.body);
      const id = await editorial.createParty(
        adminIdentity(request).id,
        input.name,
        input.slug,
        nullable(input.nameSi),
        nullable(input.nameTa),
        request.requestId,
      );
      response.status(201).json({ data: { id, ...input } });
    },
  );

  router.get("/api/v1/admin/politicians", requireAdmin(auth), async (_request, response) => {
    response.json({ data: await editorial.listPoliticians() });
  });

  router.post(
    "/api/v1/admin/politicians",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("politicians:write"),
    async (request, response) => {
      const input = politicianSchema.parse(request.body);
      const politician = await editorial.createPolitician(
        adminIdentity(request).id,
        {
          fullName: input.fullName,
          fullNameSi: nullable(input.fullNameSi),
          fullNameTa: nullable(input.fullNameTa),
          biography: nullable(input.biography),
        },
        request.requestId,
      );
      response.status(201).json({ data: politician });
    },
  );

  router.post(
    "/api/v1/admin/politicians/:id/party-history",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("politicians:write"),
    async (request, response) => {
      const input = partyHistorySchema.parse(request.body);
      await editorial.addPartyToPolitician(
        adminIdentity(request).id,
        String(request.params.id),
        input.partyId,
        input.startDate ?? null,
        input.isCurrent,
        request.requestId,
      );
      response.status(204).end();
    },
  );

  router.get("/api/v1/admin/categories", requireAdmin(auth), async (_request, response) => {
    response.json({ data: await editorial.listCategories() });
  });

  router.get("/api/v1/admin/statements", requireAdmin(auth), async (_request, response) => {
    response.json({ data: await editorial.listAdminStatements() });
  });

  router.post(
    "/api/v1/admin/statements",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("statements:write"),
    async (request, response) => {
      const input = statementSchema.parse(request.body);
      const result = await editorial.createStatement(adminIdentity(request).id, {
        politicianId: input.politicianId,
        categoryId: input.categoryId ?? null,
        quotation: input.quotation,
        statementDate: input.statementDate ?? null,
        datePrecision: input.datePrecision,
        location: nullable(input.location),
        language: input.language,
        statementType: input.statementType,
        context: nullable(input.context),
      }, request.requestId);
      response.status(201).json({ data: result });
    },
  );

  router.post(
    "/api/v1/admin/statements/:id/sources",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("statements:write"),
    async (request, response) => {
      const input = sourceSchema.parse(request.body);
      await editorial.addSource(adminIdentity(request).id, String(request.params.id), {
        sourceType: input.sourceType,
        url: input.url,
        publisher: nullable(input.publisher),
        publicationDate: input.publicationDate ?? null,
        archivedUrl: input.archivedUrl ?? null,
        notes: nullable(input.notes),
      }, request.requestId);
      response.status(204).end();
    },
  );

  router.put(
    "/api/v1/admin/statements/:id",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("statements:write"),
    async (request, response) => {
      const input = statementSchema.parse(request.body);
      await editorial.updateDraftStatement(adminIdentity(request).id, String(request.params.id), {
        politicianId: input.politicianId,
        categoryId: input.categoryId ?? null,
        quotation: input.quotation,
        statementDate: input.statementDate ?? null,
        datePrecision: input.datePrecision,
        location: nullable(input.location),
        language: input.language,
        statementType: input.statementType,
        context: nullable(input.context),
      }, request.requestId);
      response.status(204).end();
    },
  );

  router.post(
    "/api/v1/admin/statements/:id/submit",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("statements:write"),
    async (request, response) => {
      await editorial.submitForReview(adminIdentity(request).id, String(request.params.id), request.requestId);
      response.status(204).end();
    },
  );

  router.post(
    "/api/v1/admin/statements/:id/reviews",
    requireAdmin(auth),
    requireCsrf,
    async (request, response) => {
      const input = reviewSchema.parse(request.body);
      const permission = input.stage === "evidence" ? "statements:evidence_review" : "statements:editorial_review";
      if (!adminIdentity(request).permissions.includes(permission)) {
        response.status(403).json({ type: "about:blank", title: "Forbidden", status: 403 });
        return;
      }
      await editorial.reviewStatement(adminIdentity(request).id, String(request.params.id), {
        ...input,
        notes: nullable(input.notes),
      }, request.requestId);
      response.status(201).json({ data: { accepted: true } });
    },
  );

  router.post(
    "/api/v1/admin/statements/:id/publish",
    requireAdmin(auth),
    requireCsrf,
    requirePermission("statements:publish"),
    async (request, response) => {
      await editorial.publishStatement(adminIdentity(request).id, String(request.params.id), request.requestId);
      response.status(204).end();
    },
  );

  return router;
}

export function editorialErrorResponse(error: unknown, response: Response): boolean {
  if (error instanceof EditorialNotFoundError) {
    response.status(404).json({ type: "about:blank", title: "Not Found", status: 404, detail: error.message });
    return true;
  }
  if (error instanceof EditorialConflictError) {
    response.status(409).json({ type: "about:blank", title: "Conflict", status: 409, detail: error.message });
    return true;
  }
  if (error instanceof EditorialValidationError) {
    response.status(422).json({ type: "about:blank", title: "Unprocessable Content", status: 422, detail: error.message });
    return true;
  }
  return false;
}
