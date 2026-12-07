import argon2 from "argon2";
import { pool } from "../db/pool.js";

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const displayName = process.env.BOOTSTRAP_ADMIN_NAME?.trim();

if (!email || !password || !displayName) {
  throw new Error("Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, and BOOTSTRAP_ADMIN_NAME");
}
if (password.length < 14) {
  throw new Error("Bootstrap administrator password must contain at least 14 characters");
}

try {
  const [existing] = await pool.execute<Array<{ id: number } & import("mysql2").RowDataPacket>>(
    "SELECT id FROM admin_users WHERE email = ? LIMIT 1",
    [email],
  );
  if (existing.length > 0) {
    throw new Error("An administrator already exists with that email; bootstrap will not modify accounts");
  }
  const [roles] = await pool.execute<Array<{ id: number } & import("mysql2").RowDataPacket>>(
    "SELECT id FROM admin_roles WHERE name = 'Super Administrator' LIMIT 1",
  );
  const roleId = roles[0]?.id;
  if (!roleId) {
    throw new Error("Administrator roles are missing; run database migrations first");
  }
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await pool.execute(
    "INSERT INTO admin_users (email, display_name, password_hash, role_id) VALUES (?, ?, ?, ?)",
    [email, displayName, passwordHash, roleId],
  );
  console.log(`Created initial administrator account for ${email}`);
} finally {
  await pool.end();
}
