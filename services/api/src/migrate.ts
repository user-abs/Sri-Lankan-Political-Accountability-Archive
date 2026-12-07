import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import mysql from "mysql2/promise";
import { environment } from "./config/env.js";

const connection = await mysql.createConnection({
  host: environment.DB_HOST,
  port: environment.DB_PORT,
  database: environment.DB_NAME,
  user: environment.DB_USER,
  password: environment.DB_PASSWORD,
  allowPublicKeyRetrieval: environment.DB_ALLOW_PUBLIC_KEY_RETRIEVAL,
  charset: "utf8mb4",
  timezone: "Z",
});

try {
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) ENGINE=InnoDB
  `);

  const migrationDirectory = resolve("migrations");
  const migrations = (await readdir(migrationDirectory))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const name of migrations) {
    const [appliedRows] = await connection.execute<mysql.RowDataPacket[]>(
      "SELECT name FROM schema_migrations WHERE name = ?",
      [name],
    );
    if (appliedRows.length > 0) {
      continue;
    }

    const sql = await readFile(resolve(migrationDirectory, name), "utf8");
    console.log(`Applying ${name}`);
    await connection.query(sql);
    await connection.execute("INSERT INTO schema_migrations (name) VALUES (?)", [name]);
  }

  console.log("Database migrations are up to date");
} finally {
  await connection.end();
}
