// dotenv configuration
import "dotenv/config";

function required(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : fallback;
}

function resolvePort(): number {
  const raw = process.env.PORT;
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  // A host may export PORT=0 to request an ephemeral port; this API needs a stable
  // loopback port so the Vite dev proxy and the dashboard can reach it.
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : 5000;
}

export const env = {
  port: resolvePort(),
  databaseUrl: process.env.DATABASE_URL || "file:./dev.db",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: required("GEMINI_MODEL", "gemini-flash-latest"),
  nvidiaApiKey: process.env.NVIDIA_API_KEY?.trim() || "",
  nvidiaModel: required("NVIDIA_MODEL", "nemotron"),
  authSecret: required("AUTH_SECRET", "aeropilot-local-dev-secret-please-change"),
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: process.env.NODE_ENV === "production",
};

// The fallback above is public, so a production boot without a real secret would
// let anyone mint a valid ADMIN token. Fail loudly instead of running insecure.
if (env.isProd && !process.env.AUTH_SECRET?.trim()) {
  throw new Error(
    "AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and set it in the environment before starting in production.",
  );
}

// An AI backend is configured when at least one key is present
export function aiConfigured(): boolean {
  return env.geminiApiKey.length > 0 || env.nvidiaApiKey.length > 0;
}

export const DEMO_USERS = [
  {
    email: "admin@aeropilot.ai",
    password: "Admin@123",
    name: "Aarav Menon",
    role: "ADMIN" as const,
  },
  {
    email: "ops@aeropilot.ai",
    password: "Ops@123",
    name: "Priya Sharma",
    role: "OPS" as const,
  },
];
