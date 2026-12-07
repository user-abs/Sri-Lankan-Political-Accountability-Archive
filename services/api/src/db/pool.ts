import mysql from "mysql2/promise";
import { environment } from "../config/env.js";

export const pool = mysql.createPool({
  host: environment.DB_HOST,
  port: environment.DB_PORT,
  database: environment.DB_NAME,
  user: environment.DB_USER,
  password: environment.DB_PASSWORD,
  allowPublicKeyRetrieval: environment.DB_ALLOW_PUBLIC_KEY_RETRIEVAL,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4",
  timezone: "Z",
  dateStrings: true,
});
