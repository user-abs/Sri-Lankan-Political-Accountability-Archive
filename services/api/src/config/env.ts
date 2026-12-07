import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { z } from "zod";

const repositoryEnvPath = fileURLToPath(new URL("../../../../.env", import.meta.url));
config({ path: resolve(repositoryEnvPath) });

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DB_HOST: z.string().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().min(1).default("political_archive"),
  DB_USER: z.string().min(1).default("root"),
  DB_PASSWORD: z.string(),
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  SESSION_COOKIE_SECURE: z.enum(["true", "false"])
    .default(process.env.NODE_ENV === "production" ? "true" : "false")
    .transform((value) => value === "true"),
});

export const environment = environmentSchema.parse(process.env);
