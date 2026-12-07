import { Router } from "express";
import { parseStatementListQuery } from "./query.js";
import type { StatementStore } from "./types.js";

export function createPublicStatementRouter(statements: StatementStore) {
  const router = Router();

  router.get("/api/v1/statements", async (request, response) => {
    const query = parseStatementListQuery(request.query);
    response.json(await statements.listPublic(query));
  });

  router.get("/api/v1/statements/:id", async (request, response) => {
    const statement = await statements.findPublic(String(request.params.id));
    if (!statement) {
      response.status(404).json({
        type: "about:blank",
        title: "Not Found",
        status: 404,
        detail: "No published statement exists with that identifier.",
      });
      return;
    }
    response.json({ data: statement });
  });

  return router;
}
