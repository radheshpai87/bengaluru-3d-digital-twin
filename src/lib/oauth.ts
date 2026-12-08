/**
 * Social sign-in. A provider is on when <NAME>_CLIENT_ID and <NAME>_CLIENT_SECRET are set, and off otherwise.
 * scripts/social-login.sh sets them. Pure data and parsing: the flow itself is in server/oauth.ts.
 */
export interface Profile { id: string; name: string; /** Only an address the provider says it has verified. */ email: string | null }
type Json = Record<string, unknown>;
interface Provider { label: string; env: string; authorize: string; token: string; scope: string; pkce: boolean; profile: string; /** Extra request for a verified address. */ emails?: string; params?: Record<string, string>; console: string; read: (p: Json, emails?: Json[]) => Profile }

const s = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : ""), email = (v: unknown, ok: unknown) => (ok === true || ok === "true" ? s(v).toLowerCase() || null : null);
const person = (id: unknown, name: string, mail: string | null): Profile => { if (!s(id)) throw new Error("profile has no id"); return { id: s(id), name: (name || mail?.split("@")[0] || "Naksha 3D user").slice(0, 80), email: mail }; };

export const PROVIDERS = {
  google: { label: "Google", env: "GOOGLE", console: "https://console.cloud.google.com/apis/credentials", authorize: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", profile: "https://openidconnect.googleapis.com/v1/userinfo", scope: "openid email profile", pkce: true, params: { prompt: "select_account" }, read: (p) => person(p.sub, s(p.name), email(p.email, p.email_verified)) },
  // A Microsoft work account's address can be set by its own administrator, so it proves nothing. Never used to identify anyone.
  microsoft: { label: "Microsoft", env: "MICROSOFT", console: "https://entra.microsoft.com", authorize: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: "https://login.microsoftonline.com/common/oauth2/v2.0/token", profile: "https://graph.microsoft.com/oidc/userinfo", scope: "openid profile", pkce: true, params: { prompt: "select_account" }, read: (p) => person(p.sub, s(p.name), null) },
  github: { label: "GitHub", env: "GITHUB", console: "https://github.com/settings/developers", authorize: "https://github.com/login/oauth/authorize", token: "https://github.com/login/oauth/access_token", profile: "https://api.github.com/user", emails: "https://api.github.com/user/emails", scope: "read:user user:email", pkce: true, read: (p, m = []) => { const e = m.find((x) => x.primary === true); return person(p.id, s(p.name) || s(p.login), email(e?.email, e?.verified)); } },
  linkedin: { label: "LinkedIn", env: "LINKEDIN", console: "https://www.linkedin.com/developers/apps", authorize: "https://www.linkedin.com/oauth/v2/authorization", token: "https://www.linkedin.com/oauth/v2/accessToken", profile: "https://api.linkedin.com/v2/userinfo", scope: "openid profile email", pkce: false, read: (p) => person(p.sub, s(p.name), email(p.email, p.email_verified)) },
  facebook: { label: "Facebook", env: "FACEBOOK", console: "https://developers.facebook.com/apps", authorize: "https://www.facebook.com/dialog/oauth", token: "https://graph.facebook.com/oauth/access_token", profile: "https://graph.facebook.com/me?fields=id,name", scope: "public_profile", pkce: false, read: (p) => person(p.id, s(p.name), null) },
  discord: { label: "Discord", env: "DISCORD", console: "https://discord.com/developers/applications", authorize: "https://discord.com/oauth2/authorize", token: "https://discord.com/api/oauth2/token", profile: "https://discord.com/api/users/@me", scope: "identify email", pkce: true, read: (p) => person(p.id, s(p.global_name) || s(p.username), email(p.email, p.verified)) },
} satisfies Record<string, Provider>;
export type ProviderId = keyof typeof PROVIDERS;
export const provider = (id: ProviderId): Provider => PROVIDERS[id];
export const isProvider = (v: string): v is ProviderId => Object.hasOwn(PROVIDERS, v);

/** Only same-site paths, so a crafted link cannot send someone elsewhere after signing in. */
export const safeNext = (n: unknown) => (typeof n === "string" && n.length < 600 && /^\/(?![/\\])[\w\-/?=&.,%+~!*'()]*$/.test(n) ? n : "/studio");

/** What the sign-in page says when a social sign-in comes back without a session. */
export const OAUTH_ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled.", expired: "That sign-in took too long or was opened twice. Please try again.", failed: "The sign-in service did not answer properly. Please try again.",
  exists: "An account with this email already exists. Sign in the way you did before, then connect this service from your account menu.", taken: "That login is already connected to another Naksha 3D account.", off: "That sign-in option is not set up on this server.", paused: "This account has been paused. Contact the person who runs this site.", closed: "New accounts are closed for now. If you already have one, sign in the way you did before.", busy: "Too many attempts. Please wait a few minutes.",
};
