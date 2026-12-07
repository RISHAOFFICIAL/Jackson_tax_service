import nodemailer from "nodemailer";

/**
 * Outgoing email through Gmail SMTP (free tier).
 *
 * All configuration comes from env vars only; nothing is hardcoded:
 *  - GMAIL_USER: the Gmail address that sends the mail
 *  - GMAIL_APP_PASSWORD: an app password for that account (2FA required;
 *    the account password itself does not work here)
 *  - EMAIL_FROM (optional): the From header; defaults to GMAIL_USER
 *
 * getMailer() returns null when the env vars are missing, so the
 * forgot-password flow degrades to a logged error instead of crashing.
 */

export interface Mailer {
  sendPasswordResetEmail(to: string, resetUrl: string): Promise<void>;
}

export function getMailer(): Mailer | null {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;

  const from = process.env.EMAIL_FROM || user;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  return {
    async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
      await transport.sendMail({
        from: `Jackson Tax Service <${from}>`,
        to,
        subject: "Reset your Jackson Tax Service password",
        text:
          "You asked to reset your Jackson Tax Service password.\n\n" +
          `Reset it here (this link works once and expires in 1 hour):\n${resetUrl}\n\n` +
          "If you did not ask for this, you can ignore this email. Your password will not change.",
        html:
          "<p>You asked to reset your Jackson Tax Service password.</p>" +
          `<p><a href="${resetUrl}">Reset your password</a> (this link works once and expires in 1 hour).</p>` +
          "<p>If you did not ask for this, you can ignore this email. Your password will not change.</p>",
      });
    },
  };
}
