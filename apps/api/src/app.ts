import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { requireAuth, signToken } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "hospital-api", time: new Date().toISOString() });
  });

  app.post("/api/auth/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Username and password are required" });

    const user = await prisma.user.findUnique({ where: { username: parsed.data.username } });
    if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const authUser = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    };
    res.cookie("hospital_session", signToken(authUser), {
      httpOnly: true,
      sameSite: "lax",
      secure: config.cookieSecure,
      maxAge: 12 * 60 * 60 * 1000,
    });
    return res.json({ user: authUser });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: req.user }));

  app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie("hospital_session");
    res.json({ ok: true });
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
