import { timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";
import type { AdminAuthService } from "./admin-auth.js";
import { verifyCsrfToken } from "./admin-auth.js";

export function getCookie(request: Request, name: string): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...valueParts] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(valueParts.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export const SESSION_COOKIE = "archive_session";

export function requireAdmin(auth: AdminAuthService): RequestHandler {
  return async (request, response, next) => {
    const token = getCookie(request, SESSION_COOKIE);
    if (!token) {
      response.status(401).json({ type: "about:blank", title: "Unauthorized", status: 401 });
      return;
    }
    const session = await auth.getSession(token);
    if (!session) {
      response.clearCookie(SESSION_COOKIE, { path: "/", sameSite: "strict", httpOnly: true });
      response.status(401).json({ type: "about:blank", title: "Unauthorized", status: 401 });
      return;
    }
    request.admin = session.identity;
    request.adminCsrfTokenHash = session.csrfTokenHash;
    next();
  };
}

export function requirePermission(permission: string): RequestHandler {
  return (request, response, next) => {
    if (!request.admin?.permissions.includes(permission)) {
      response.status(403).json({ type: "about:blank", title: "Forbidden", status: 403 });
      return;
    }
    next();
  };
}

export const requireCsrf: RequestHandler = (request, response, next) => {
  const token = request.get("x-csrf-token");
  const expectedHash = request.adminCsrfTokenHash;
  if (!token || !expectedHash || !verifyCsrfToken(token, expectedHash)) {
    response.status(403).json({ type: "about:blank", title: "CSRF token invalid", status: 403 });
    return;
  }

  const origin = request.get("origin");
  const trustProxy = request.app.get("trust proxy fn");
  const isTrustedProxy = typeof trustProxy === "function"
    && trustProxy(request.socket.remoteAddress ?? "", 0);
  if (origin && !isTrustedProxy) {
    try {
      const originUrl = new URL(origin);
      const originHost = originUrl.host;
      const originBuffer = Buffer.from(originHost);
      const host = request.get("host");
      if (!host) {
        response.status(403).json({ type: "about:blank", title: "Origin not allowed", status: 403 });
        return;
      }
      const hostBuffer = Buffer.from(new URL(`${originUrl.protocol}//${host}`).host);
      if (hostBuffer.length !== originBuffer.length || !timingSafeEqual(hostBuffer, originBuffer)) {
        response.status(403).json({ type: "about:blank", title: "Origin not allowed", status: 403 });
        return;
      }
    } catch {
      response.status(403).json({ type: "about:blank", title: "Origin not allowed", status: 403 });
      return;
    }
  }

  next();
};
