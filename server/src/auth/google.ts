/**
 * Google sign-in (OAuth 2.0 authorization code flow), free.
 *
 * All configuration comes from env vars only; nothing is hardcoded:
 *  - GOOGLE_CLIENT_ID
 *  - GOOGLE_CLIENT_SECRET
 *  - GOOGLE_REDIRECT_URI (defaults to the production callback URL)
 *
 * The ID token is verified through Google's tokeninfo endpoint
 * (audience, issuer, expiry, and verified email are all checked).
 * No Google SDK dependency is needed; plain fetch is enough.
 */

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getGoogleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI ||
      "https://www.ajackstax.com/api/auth/google/callback",
  };
}

export function buildGoogleAuthUrl(config: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
}

interface TokenResponse {
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface TokenInfo {
  sub?: string;
  email?: string;
  email_verified?: string;
  name?: string;
  aud?: string;
  iss?: string;
  exp?: string;
}

async function exchangeCode(
  config: GoogleConfig,
  code: string
): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok || !data.id_token) {
    throw new Error("Google token exchange failed");
  }
  return data.id_token;
}

async function verifyIdToken(
  config: GoogleConfig,
  idToken: string
): Promise<GoogleUser> {
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  const info = (await res.json()) as TokenInfo;
  if (!res.ok || !info.sub || !info.email) {
    throw new Error("Google ID token verification failed");
  }
  if (info.aud !== config.clientId) {
    throw new Error("Google ID token audience mismatch");
  }
  if (
    info.iss !== "https://accounts.google.com" &&
    info.iss !== "accounts.google.com"
  ) {
    throw new Error("Google ID token issuer mismatch");
  }
  const exp = Number(info.exp ?? 0);
  if (!exp || exp * 1000 <= Date.now()) {
    throw new Error("Google ID token expired");
  }
  if (info.email_verified !== "true") {
    throw new Error("Google email is not verified");
  }
  return {
    sub: info.sub,
    email: info.email,
    name: info.name || info.email.split("@")[0],
  };
}

/** Exchange an authorization code for the verified Google user. */
export async function getGoogleUserFromCode(
  config: GoogleConfig,
  code: string
): Promise<GoogleUser> {
  const idToken = await exchangeCode(config, code);
  return verifyIdToken(config, idToken);
}
