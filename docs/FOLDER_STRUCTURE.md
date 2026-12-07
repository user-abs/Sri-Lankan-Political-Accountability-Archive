# Recommended Project Folder Structure

```text
.
├── apps/
│   ├── public-web/
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   ├── search/
│   │   │   │   ├── politicians/
│   │   │   │   └── statements/
│   │   │   ├── layouts/
│   │   │   ├── lib/
│   │   │   └── pages/
│   │   ├── test/
│   │   └── package.json
│   └── admin-web/
│       ├── public/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   ├── features/
│       │   │   ├── dashboard/
│       │   │   ├── politicians/
│       │   │   ├── statements/
│       │   │   ├── evidence/
│       │   │   ├── verification/
│       │   │   ├── relations/
│       │   │   └── audit/
│       │   ├── layouts/
│       │   ├── lib/
│       │   └── pages/
│       │   └── test/
│       └── package.json
├── services/
│   └── api/
│       ├── src/
│       │   ├── config/
│       │   ├── domain/
│       │   │   ├── politicians/
│       │   │   ├── statements/
│       │   │   ├── evidence/
│       │   │   ├── verification/
│       │   │   ├── relations/
│       │   │   ├── corrections/
│       │   │   └── auth/
│       │   ├── middleware/
│       │   ├── modules/
│       │   ├── repositories/
│       │   ├── routes/
│       │   ├── services/
│       │   ├── jobs/
│       │   └── server.ts
│       ├── migrations/
│       ├── test/
│       │   ├── integration/
│       │   └── unit/
│       └── package.json
├── packages/
│   ├── api-contract/
│   ├── domain-types/
│   ├── ui/
│   └── config/
├── docs/
│   ├── SRS.md
│   ├── DATABASE_SCHEMA.md
│   ├── ARCHITECTURE.md
│   └── FOLDER_STRUCTURE.md
├── infra/
│   ├── docker/
│   └── environments/
├── scripts/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

## Module ownership

- `apps/public-web`: public rendering and public search only
- `apps/admin-web`: internal workflows and no direct database access
- `services/api`: all domain rules and mutations
- `packages/api-contract`: OpenAPI or generated types shared by clients
- `packages/ui`: accessible design-system components
- `infra`: deployment configuration and environment templates
- `docs`: requirements and operational architecture

## Initial implementation order

1. Monorepo and local runtime configuration
2. Database migrations and domain types
3. Session authentication and RBAC
4. Public and administrative politician management
5. Statement and evidence management
6. Verification workflow and audit logs
7. Public search and permanent statement pages
8. Basic statement relationships
9. Corrections and public submissions after MVP hardening
