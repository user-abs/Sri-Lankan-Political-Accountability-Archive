import express, { type ErrorRequestHandler } from "express";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import type { PoliticianStore } from "./politicians/types.js";
import { parsePoliticianListQuery } from "./politicians/query.js";
import type { AdminAuthService } from "./auth/admin-auth.js";
import type { MySqlEditorialStore } from "./statements/editorial-store.js";
import type { StatementStore } from "./statements/types.js";
import { createStatementRouter, editorialErrorResponse } from "./statements/routes.js";
import { createPublicStatementRouter } from "./statements/public-routes.js";

export interface AppDependencies {
  politicians: PoliticianStore;
  auth?: AdminAuthService;
  editorial?: MySqlEditorialStore;
  statements?: StatementStore;
  cookieSecure?: boolean;
}

export function createApp(dependencies: AppDependencies | PoliticianStore) {
  const resolved: AppDependencies = "list" in dependencies
    ? { politicians: dependencies }
    : dependencies;
  const app = express();
  app.set("trust proxy", "loopback");
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use((request, _response, next) => {
    request.requestId = randomUUID();
    next();
  });

  app.get("/api/v1/health", async (_request, response) => {
    try {
      await resolved.politicians.checkHealth();
    } catch (error) {
      console.error("Database health check failed", error);
      response.status(503).json({
        type: "about:blank",
        title: "Service Unavailable",
        status: 503,
        detail: "The database is unavailable.",
      });
      return;
    }
    response.json({ status: "ok" });
  });

  app.get("/api/v1/parties", async (_request, response) => {
    response.json({ data: await resolved.politicians.listParties() });
  });

  app.get("/api/v1/politicians", async (request, response) => {
    const query = parsePoliticianListQuery(request.query);
    response.json(await resolved.politicians.list(query));
  });

  app.get("/api/v1/politicians/:id", async (request, response) => {
    const politician = await resolved.politicians.findByPublicId(String(request.params.id));
    if (!politician) {
      response.status(404).json({
        type: "about:blank",
        title: "Not Found",
        status: 404,
        detail: "No politician profile exists with that identifier.",
      });
      return;
    }

    response.json({ data: politician });
  });

  if (resolved.statements) {
    app.use(createPublicStatementRouter(resolved.statements));
  }

  if (resolved.auth && resolved.editorial && resolved.statements) {
    app.use(
      createStatementRouter(
        resolved.auth,
        resolved.editorial,
        resolved.cookieSecure ?? true,
      ),
    );
  }

  app.use((_request, response) => {
    response.status(404).json({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "The requested API resource does not exist.",
    });
  });

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    if (editorialErrorResponse(error, response)) return;

    if (error instanceof ZodError) {
      response.status(400).json({
        type: "about:blank",
        title: "Invalid Request",
        status: 400,
        detail: "One or more query parameters are invalid.",
        errors: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      response.status(409).json({
        type: "about:blank",
        title: "Conflict",
        status: 409,
        detail: "A record with the same unique value already exists.",
      });
      return;
    }

    console.error("Unhandled API error", error);
    response.status(500).json({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      detail: "The request could not be completed.",
    });
  };
  app.use(errorHandler);

  return app;
}
