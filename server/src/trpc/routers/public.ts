import { z } from "zod";
import crypto from "node:crypto";
import { publicProcedure, router } from "../index.js";
import { schema, getDb } from "../../db/index.js";
import { eq, and, gt, isNull } from "drizzle-orm";

export const publicRouter = router({
  // Get all site content (CMS key/value rows) for public pages.
  // Public pages merge these over hardcoded defaults, so a missing or
  // empty database changes nothing visible.
  getSiteContent: publicProcedure.query(async () => {
    const db = getDb();
    return db.select().from(schema.siteContent);
  }),

  // Get all services
  getServices: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.services)
      .where(eq(schema.services.isActive, true))
      .orderBy(schema.services.orderIndex);
    return result;
  }),

  // Get all FAQs
  getFAQs: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.faqs)
      .where(eq(schema.faqs.isActive, true))
      .orderBy(schema.faqs.orderIndex);
    return result;
  }),

  // Get testimonials
  getTestimonials: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.testimonials)
      .where(eq(schema.testimonials.isActive, true));
    return result;
  }),

  // Get public videos
  getVideos: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.videos)
      .where(eq(schema.videos.isPublic, true))
      .orderBy(schema.videos.orderIndex);
    return result;
  }),

  // Get bundles
  getBundles: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.bundles)
      .orderBy(schema.bundles.orderIndex);
    return result;
  }),

  // Get blog posts
  getBlogPosts: publicProcedure.query(async () => {
    const db = getDb();
    const result = await db
      .select()
      .from(schema.blogPosts)
      .where(eq(schema.blogPosts.isPublished, true))
      .orderBy(schema.blogPosts.publishedAt);
    return result;
  }),

  // Get single blog post by slug
  getBlogPost: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(schema.blogPosts)
        .where(
          and(
            eq(schema.blogPosts.slug, input.slug),
            eq(schema.blogPosts.isPublished, true)
          )
        )
        .limit(1);
      return result[0] || null;
    }),

  // Public user registration
  register: publicProcedure
    .input(
      z.object({
        name: z.string().min(2, "Name must be at least 2 characters"),
        email: z.string().email("Invalid email address"),
        password: z.string().min(8, "Password must be at least 8 characters"),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { hashPassword } = await import("../../auth/index.js");
      const hashedPassword = await hashPassword(input.password);

      // Check if user already exists
      const existing = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, input.email))
        .limit(1);

      if (existing.length > 0) {
        throw new Error("A user with this email already exists");
      }

      const result = await db
        .insert(schema.users)
        .values({
          name: input.name,
          email: input.email,
          password: hashedPassword,
          role: "user",
          studentApprovalStatus: "pending",
        })
        .$returningId();

      const { generateToken } = await import("../../auth/index.js");
      const token = generateToken({
        userId: result[0].id,
        email: input.email,
        role: "user",
        name: input.name,
      });

      return {
        success: true,
        token,
        user: {
          id: result[0].id,
          name: input.name,
          email: input.email,
          role: "user",
          studentApprovalStatus: "pending",
        },
      };
    }),

  // Public login
  login: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { comparePassword, generateToken } = await import("../../auth/index.js");

      const result = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, input.email))
        .limit(1);

      if (result.length === 0) {
        throw new Error("Invalid email or password");
      }

      const user = result[0];
      if (!user.password) {
        throw new Error("This account uses OAuth. Please sign in with your provider.");
      }

      const valid = await comparePassword(input.password, user.password);
      if (!valid) {
        throw new Error("Invalid email or password");
      }

      // Update last signed in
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

      return {
        success: true,
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          studentApprovalStatus: user.studentApprovalStatus,
        },
      };
    }),

  // Forgot password: request a reset link by email.
  // Always returns the same generic success, whether or not an
  // account exists for the email, so the endpoint cannot be used to
  // enumerate accounts. The raw token is emailed once and never
  // logged or returned; only its SHA-256 hash is stored, with a
  // 1-hour expiry. If the mailer is not configured, the failure is
  // logged server-side and the same generic success is returned.
  requestPasswordReset: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ input }) => {
      const db = getDb();

      const result = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, input.email))
        .limit(1);

      if (result.length > 0) {
        const user = result[0];
        const token = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto
          .createHash("sha256")
          .update(token)
          .digest("hex");
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

        await db.insert(schema.passwordResets).values({
          userId: user.id,
          tokenHash,
          expiresAt,
        });

        const siteUrl =
          process.env.SITE_URL || "https://www.ajackstax.com";
        const resetUrl = `${siteUrl.replace(/\/$/, "")}/reset-password?token=${token}`;

        try {
          const { getMailer } = await import("../../lib/mailer.js");
          const mailer = getMailer();
          if (!mailer) {
            console.error(
              "Password reset requested but mailer is not configured (missing GMAIL_USER or GMAIL_APP_PASSWORD)"
            );
          } else {
            await mailer.sendPasswordResetEmail(user.email, resetUrl);
          }
        } catch (err) {
          console.error("Failed to send password reset email:", err);
        }
      }

      return { success: true };
    }),

  // Forgot password: reset with a token from the emailed link.
  // The token is single-use and expires after 1 hour. On success the
  // new bcrypt-hashed password is set and all other unused tokens
  // for the account are invalidated.
  resetPassword: publicProcedure
    .input(
      z.object({
        token: z.string().min(1, "Reset token is required"),
        newPassword: z
          .string()
          .min(8, "New password must be at least 8 characters"),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { hashPassword } = await import("../../auth/index.js");

      const tokenHash = crypto
        .createHash("sha256")
        .update(input.token)
        .digest("hex");

      const rows = await db
        .select()
        .from(schema.passwordResets)
        .where(
          and(
            eq(schema.passwordResets.tokenHash, tokenHash),
            isNull(schema.passwordResets.usedAt),
            gt(schema.passwordResets.expiresAt, new Date())
          )
        )
        .limit(1);

      if (rows.length === 0) {
        throw new Error("This reset link is invalid or has expired.");
      }

      const reset = rows[0];
      const hashedPassword = await hashPassword(input.newPassword);

      await db
        .update(schema.users)
        .set({ password: hashedPassword })
        .where(eq(schema.users.id, reset.userId));

      // Mark this token used, and invalidate any other unused tokens
      // for the same account.
      await db
        .update(schema.passwordResets)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(schema.passwordResets.userId, reset.userId),
            isNull(schema.passwordResets.usedAt)
          )
        );

      return { success: true };
    }),
});