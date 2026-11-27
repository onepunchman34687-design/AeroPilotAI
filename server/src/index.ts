import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import rateLimit from "express-rate-limit";
import { env } from "./lib/env";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./lib/http";
import { authRouter } from "./routes/auth";
import { flightsRouter } from "./routes/flights";
import { passengersRouter } from "./routes/passengers";
import { reservationsRouter } from "./routes/reservations";
import { fleetRouter } from "./routes/fleet";
import { opsRouter } from "./routes/ops";
import { chatRouter } from "./routes/chat";
import { expirySweep } from "./tools/registry";

const app = express();

app.disable("x-powered-by");
app.use(
  cors({
    origin: env.isProd ? true : ["http://127.0.0.1:5173", "http://localhost:5173"],
    credentials: false,
  }),
);
app.use(express.json({ limit: "256kb" }));

// Basic abuse protection for the whole API plus a tighter limit handled in chat routes.
app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Slow down and try again shortly." },
  }),
);

app.get("/api/health", async (_req, res) => {
  let database = "ok";
  let demoRecords = 0;
  try {
    demoRecords = await prisma.flight.count();
  } catch {
    database = "unavailable — run `npm run setup`";
  }
  res.json({
    status: database === "ok" ? "ok" : "degraded",
    database,
    flights: demoRecords,
    assistantConfigured: Boolean(env.geminiApiKey),
    model: env.geminiModel,
    environment: env.nodeEnv,
    simulated: true,
  });
});

app.use("/api/auth", authRouter);
app.use("/api/flights", flightsRouter);
app.use("/api/passengers", passengersRouter);
app.use("/api/reservations", reservationsRouter);
app.use("/api", fleetRouter);
app.use("/api", opsRouter);
app.use("/api/chat", chatRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

// Production: serve the built SPA from the same origin.
const distDir = path.resolve(process.cwd(), "dist");
if (env.isProd && fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir, { index: false, maxAge: "1h" }));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use(errorHandler);

const server = app.listen(env.port, "127.0.0.1", async () => {
  console.log(`[api] AeroPilot AI API listening on http://127.0.0.1:${env.port}`);
  console.log(`[api] Gemini model: ${env.geminiModel} (${env.geminiApiKey ? "key configured" : "NO API KEY"})`);
  try {
    const flights = await prisma.flight.count();
    const passengers = await prisma.passenger.count();
    console.log(`[api] database ready — ${flights} flights, ${passengers} passenger records`);
    if (flights === 0) {
      console.warn("[api] No flights found. Run `npm run setup` to seed demo operations data.");
    }
  } catch (error) {
    console.error("[api] database not initialised. Run `npm run setup`.", error);
  }
});

const sweep = setInterval(() => {
  expirySweep().catch(() => undefined);
}, 5 * 60_000);
sweep.unref?.();

function shutdown() {
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

export default app;
