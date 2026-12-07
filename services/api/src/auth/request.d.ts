import type { AdminIdentity } from "./admin-auth.js";

declare global {
  namespace Express {
    interface Request {
      admin?: AdminIdentity;
      adminCsrfTokenHash?: string;
      requestId?: string;
    }
  }
}

export {};
