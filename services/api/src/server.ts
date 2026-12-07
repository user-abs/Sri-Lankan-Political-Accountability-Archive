import { createApp } from "./app.js";
import { environment } from "./config/env.js";
import { pool } from "./db/pool.js";
import { MySqlPoliticianStore } from "./politicians/mysql-politician-store.js";
import { AdminAuthService } from "./auth/admin-auth.js";
import { MySqlEditorialStore } from "./statements/editorial-store.js";
import { MySqlStatementStore } from "./statements/mysql-statement-store.js";

const app = createApp({
  politicians: new MySqlPoliticianStore(pool),
  auth: new AdminAuthService(pool),
  editorial: new MySqlEditorialStore(pool),
  statements: new MySqlStatementStore(pool),
  cookieSecure: environment.SESSION_COOKIE_SECURE,
});
const server = app.listen(environment.API_PORT, () => {
  console.log(`Archive API listening on http://localhost:${environment.API_PORT}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received; closing API server`);
  server.close((error) => {
    if (error) {
      console.error("Failed to close API server cleanly", error);
      process.exitCode = 1;
    }
    void pool.end();
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
