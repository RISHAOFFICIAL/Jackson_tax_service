import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createDbConnection } from "./db/index.js";
import { ensureDatabaseSetup } from "./db/setup.js";
import { createContext } from "./trpc/index.js";
import { publicRouter } from "./trpc/routers/public.js";
import { protectedRouter } from "./trpc/routers/protected.js";
import { adminRouter } from "./trpc/routers/admin.js";
import { router } from "./trpc/index.js";
import * as trpcExpress from "@trpc/server/adapters/express";
import { getDb, schema } from "./db/index.js";
import { eq } from "drizzle-orm";
import { generateToken } from "./auth/index.js";
import {
  getGoogleConfig,
  buildGoogleAuthUrl,
  getGoogleUserFromCode,
} from "./auth/google.js";

// Combine all routers
const appRouter = router({
  public: publicRouter,
  protected: protectedRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;

async function main() {
  const port = parseInt(process.env.PORT || "3001");

  // Initialize database
  await createDbConnection();
  console.log("Database connected successfully");

  // First-boot setup: create the application database, tables, and seed
  // data if they do not exist yet. No-op once set up.
  await ensureDatabaseSetup();

  const app = express();

  // Security Middleware
  // Helmet with CSP configured for production
  const isProd = process.env.NODE_ENV === "production";
  app.use(helmet({
    contentSecurityPolicy: isProd ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://www.youtube.com", "https://www.google.com"],
        frameSrc: ["'self'", "https://www.youtube.com", "https://www.google.com"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        connectSrc: ["'self'", "https://ajackstax.com"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    } : false,
  }));

  // CORS
  app.use(cors({
    origin: isProd
      ? ["https://ajackstax.com", "https://www.ajackstax.com"]
      : ["http://localhost:5173", "http://localhost:3000"],
    credentials: true,
  }));

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isProd ? 100 : 1000, // limit each IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." },
  });
  app.use("/api/", limiter);

  // Stricter rate limit for auth endpoints
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10, // 10 login/register attempts per 15 min
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many authentication attempts. Please try again later." },
  });

  // Body parsing with size limit (prevents DOS via large payloads)
  app.use(express.json({ limit: "1mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Google sign-in (OAuth 2.0 authorization code flow).
  // GET /api/auth/google starts the flow; Google redirects back to
  // GET /api/auth/google/callback with a code. The callback exchanges
  // the code, verifies the Google user, links or creates the matching
  // app account (matched by email first, so an existing account is
  // reused, never duplicated), issues the app JWT, and redirects to
  // the login page with the token. No credential is ever logged.
  const frontendBase = (process.env.SITE_URL || "").replace(/\/$/, "");
  const loginRedirect = (params: string) =>
    `${frontendBase}/login${params ? `?${params}` : ""}`;

  app.get("/api/auth/google", (_req, res) => {
    const config = getGoogleConfig();
    if (!config) {
      return res.redirect(loginRedirect("error=google_not_configured"));
    }
    const state = crypto.randomBytes(16).toString("hex");
    res.cookie("google_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 10 * 60 * 1000,
      path: "/api/auth/google",
    });
    return res.redirect(buildGoogleAuthUrl(config, state));
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    try {
      const config = getGoogleConfig();
      if (!config) {
        return res.redirect(loginRedirect("error=google_not_configured"));
      }
      const stateCookie = (req.headers.cookie || "")
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith("google_oauth_state="))
        ?.split("=")[1];
      res.clearCookie("google_oauth_state", { path: "/api/auth/google" });
      const { code, state } = req.query as { code?: string; state?: string };
      if (!code || !state || !stateCookie || state !== stateCookie) {
        return res.redirect(loginRedirect("error=google_state_mismatch"));
      }

      const googleUser = await getGoogleUserFromCode(config, code);
      const db = getDb();

      // Match by email first so an existing account (e.g. one created
      // with a password) is reused and linked, never duplicated.
      let user = (
        await db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, googleUser.email))
          .limit(1)
      )[0];

      if (user) {
        if (user.openId !== googleUser.sub) {
          await db
            .update(schema.users)
            .set({ openId: googleUser.sub })
            .where(eq(schema.users.id, user.id));
        }
      } else {
        const byOpenId = (
          await db
            .select()
            .from(schema.users)
            .where(eq(schema.users.openId, googleUser.sub))
            .limit(1)
        )[0];
        if (byOpenId) {
          user = byOpenId;
        } else {
          const inserted = await db
            .insert(schema.users)
            .values({
              name: googleUser.name,
              email: googleUser.email,
              password: null,
              openId: googleUser.sub,
              role: "user",
              studentApprovalStatus: "pending",
            })
            .$returningId();
          user = (
            await db
              .select()
              .from(schema.users)
              .where(eq(schema.users.id, inserted[0].id))
              .limit(1)
          )[0];
        }
      }

      if (!user) {
        return res.redirect(loginRedirect("error=google_failed"));
      }

      await db
        .update(schema.users)
        .set({ lastSignedIn: new Date() })
        .where(eq(schema.users.id, user.id));

      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role as "user" | "admin",
        name: user.name,
      });
      return res.redirect(loginRedirect(`token=${token}`));
    } catch (err) {
      console.error("Google sign-in failed:", err);
      return res.redirect(loginRedirect("error=google_failed"));
    }
  });

  // tRPC middleware - apply auth rate limiting to login/register
  app.use(
    "/api/trpc",
    (req, res, next) => {
      // tRPC v11 exposes the procedure path in the URL (e.g.
      // /api/trpc/public.login), not in the request body. Batch requests
      // arrive as comma-separated paths (e.g. public.login,public.register).
      const path = (req.path || "").slice((req.path || "").lastIndexOf("/") + 1);
      const isAuthRoute = path
        .split(",")
        .some((p) => p === "public.login" || p === "public.register" || p === "public.requestPasswordReset" || p === "public.resetPassword");
      if (isAuthRoute) {
        return authLimiter(req, res, next);
      }
      next();
    },
    trpcExpress.createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // Serve static files in production
  if (isProd) {
    app.use(express.static("../client/dist"));
    app.get("*", (_req, res) => {
      res.sendFile("index.html", { root: "../client/dist" });
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Jackson Tax Service API running on http://0.0.0.0:${port}`);
  });
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});