/**
 * Smart College Management System — Main Express & Vite Server Entry Point
 * Connects MongoDB, mounts modular REST APIs, serves Vite dev/prod frontend, and handles graceful shutdown.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { getBetterAuth } from "./config/auth";
import { authRoutes } from "./modules/auth/auth.routes";
import { adminGovernanceRoutes } from "./modules/adminGovernance/adminGovernance.routes";
import { academicRoutes } from "./modules/academic/academic.routes";
import { operationsRoutes } from "./modules/operations/operations.routes";

async function startServer() {
  // Connect to MongoDB via Mongoose ODM & seed on boot
  await connectDatabase();

  const app = express();

  // Allowlist CORS only for standalone local frontend -> backend dev
  const allowedOrigins = new Set(
    [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5173",
      process.env.APP_URL,
    ].filter(Boolean) as string[]
  );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Expose-Headers", "set-auth-token");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // BetterAuth Node handler MUST be mounted before express.json() so request body streams remain unconsumed
  app.all("/api/better-auth/*", toNodeHandler(getBetterAuth()));

  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      database: "mongodb",
      readyState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  });

  // Modular Express REST API routes
  app.use("/api", authRoutes);
  app.use("/api/admin", adminGovernanceRoutes);
  app.use("/api", academicRoutes);
  app.use("/api", operationsRoutes);

  // Explicit 404 for unknown API routes so SPA fallback doesn't swallow API calls
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  const backendOnly = process.env.BACKEND_ONLY === "true";
  const isProd = process.env.NODE_ENV === "production";
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, "dist");

  if (!backendOnly) {
    if (!isProd) {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        configFile: path.resolve(rootDir, "frontend/vite.config.ts"),
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(path.resolve(distDir, "index.html"));
      });
    }
  }

  // Centralized error handler
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const message = err instanceof Error ? err.message : "Internal server error";
      console.error("[API Error]", err);
      res.status(500).json({ error: message });
    }
  );

  const port = Number(process.env.PORT) || (backendOnly ? 5000 : 3000);
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(
      `[Smart CMS Backend] Listening on http://0.0.0.0:${port} (${
        backendOnly ? "API Only" : isProd ? "Production" : "Dev Full-Stack"
      })`
    );
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceTimer = setTimeout(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    }, 3500);
    forceTimer.unref();

    server.closeAllConnections?.();
    server.close(async () => {
      clearTimeout(forceTimer);
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
