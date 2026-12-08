# Sri-Lankan-Political-Accountability-Archive

## Technical blueprint

- [Software requirements specification](docs/SRS.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Recommended project folder structure](docs/FOLDER_STRUCTURE.md)

## Development

Requirements: Node.js 20.19+ and Docker Compose.

1. Copy `.env.example` to `.env`. Its sample credentials are for local development only.
2. Install dependencies with `npm install`.
3. Start MySQL with `npm run db:up`.
4. Apply migrations with `npm run db:migrate`.
5. Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and a unique
   `BOOTSTRAP_ADMIN_PASSWORD` of at least 14 characters in `.env`.
6. Create the initial super administrator with `npm run admin:bootstrap`, then
   remove the bootstrap password from `.env`.
7. Seed sourced sample parties, politicians, and statements in the review queue with
   `npm run db:seed`.
8. Start the API and both web apps with `npm run dev`.

The sample statements remain unpublished and require the normal evidence and
editorial review workflow before they appear on the public site.

The public site runs at `http://localhost:5173`, the restricted editorial
workspace at `http://localhost:5174`, and the API at `http://localhost:3001/api/v1`.
The health endpoint is `/api/v1/health`.
Both web apps include a persistent English, Sinhala, and Tamil interface
selector. Editors can save Sinhala and Tamil party and politician names;
statement quotations remain in their recorded original language and are not
automatically translated.
The sample `.env.example` enables public-key retrieval only for the loopback
development MySQL connection used by the local Docker setup. Keep it disabled
and configure verified TLS for non-local databases.
Admin-created statements remain private drafts until evidence and editorial
reviews by two different reviewers and a Chief Editor publication approval are
complete. This stage stores source links and metadata; uploading preserved
evidence files, changing passwords, account deactivation, and relationship,
correction, or response workflows are not enabled yet.

Run `npm test` for API tests and `npm run build` to build all workspaces.