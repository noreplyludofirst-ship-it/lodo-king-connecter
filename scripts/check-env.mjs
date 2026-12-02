// Checks the settings a production deployment needs. Prints names and pass/fail only, never values.
import { readFileSync, existsSync, accessSync, constants } from "node:fs";
import { resolve } from "node:path";

const env = { ...parseDotEnv(resolve(".env")), ...process.env };
const production = env.NODE_ENV === "production";
const problems = [];
const warnings = [];

function parseDotEnv(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const need = (name) => { if (!env[name]) problems.push(`${name} is missing`); };
need("DATABASE_URL");
if (env.DATABASE_URL && !/^postgres(ql)?:\/\//.test(env.DATABASE_URL)) problems.push("DATABASE_URL must be a postgres:// URL");
if (!env.SESSION_PASSWORD || env.SESSION_PASSWORD.length < 32) (production ? problems : warnings).push("SESSION_PASSWORD must be at least 32 random characters");
if (production && env.APP_URL && !env.APP_URL.startsWith("https://")) problems.push("APP_URL must use https in production");
if (!env.APP_URL) warnings.push("APP_URL is not set (used in password reset links)");
for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]) if (!env[name]) warnings.push(`${name} is not set: password reset emails will not send`);
if (env.RESEND_API_KEY || env.EMAIL_FROM) warnings.push("RESEND_API_KEY / EMAIL_FROM are set but unused: the app sends mail through SMTP_*");
if (env.REAL_MONEY_ENABLED === "true") problems.push("Real-money features must stay off until legal and payment approval is recorded");

const storage = resolve("storage");
if (production) warnings.push("storage/ is on local disk: evidence and avatars need persistent storage on most hosts");
if (existsSync(storage)) {
  try { accessSync(storage, constants.W_OK); } catch { problems.push("storage/ is not writable"); }
} else warnings.push("storage/ does not exist yet (created on first upload)");

const secretsCommitted = existsSync(resolve(".gitignore")) && !readFileSync(resolve(".gitignore"), "utf8").split("\n").some((l) => l.trim() === ".env*" || l.trim() === ".env");
if (secretsCommitted) problems.push(".gitignore does not exclude .env files");

console.log(`Environment check (${production ? "production" : "development"} rules)`);
for (const name of ["DATABASE_URL", "SESSION_PASSWORD", "APP_URL", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]) console.log(`  ${env[name] ? "set    " : "missing"}  ${name}`);
for (const w of warnings) console.log(`  warning: ${w}`);
for (const p of problems) console.log(`  FAIL: ${p}`);
console.log(problems.length ? `\n${problems.length} problem(s). Fix before deploying.` : "\nNo blocking problems.");
process.exit(problems.length ? 1 : 0);
