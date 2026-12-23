import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { requireAuth, requireRole, signToken } from "./auth.js";
import { config } from "./config.js";
import { prisma } from "./db.js";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});


const staffRoleSchema = z.enum(["RECEPTION", "DOCTOR", "LAB", "PHARMACY", "MANAGEMENT"]);
const createStaffUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  dateOfBirth: z.string().trim().min(1),
  gender: z.string().trim().min(1).max(30),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  qualification: z.string().trim().max(100).optional().or(z.literal("")),
  departmentName: z.string().trim().max(100).optional().or(z.literal("")),
  role: staffRoleSchema,
  manualPassword: z.string().min(8).max(72).optional().or(z.literal("")),
});

function publicStaffUser(user: {
  id: string; username: string; displayName: string; role: string; isActive: boolean;
  dateOfBirth: Date | null; gender: string | null; phone: string | null; email: string | null;
  address: string | null; qualification: string | null; createdAt: Date;
  department: { name: string } | null;
}) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    isActive: user.isActive,
    dateOfBirth: user.dateOfBirth?.toISOString().slice(0, 10) ?? null,
    gender: user.gender,
    phone: user.phone,
    email: user.email,
    address: user.address,
    qualification: user.qualification,
    departmentName: user.department?.name ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

function usernameBase(fullName: string, role: string) {
  const clean = fullName.toLowerCase().replace(/^dr\.?\s+/, "").normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean).join(".");
  const prefix = role === "DOCTOR" ? "dr." : "";
  return `${prefix}${clean || "staff"}.${role.toLowerCase()}`.slice(0, 48);
}

async function uniqueUsername(fullName: string, role: string) {
  const base = usernameBase(fullName, role);
  let candidate = base;
  let suffix = 2;
  while (await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } })) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function temporaryPassword() {
  return `Sasya@${randomBytes(5).toString("hex")}`;
}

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


  const managementOnly = [requireAuth, requireRole("MANAGEMENT", "ADMIN")];

  app.get("/api/management/users", ...managementOnly, async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { displayName: "asc" }],
      include: { department: { select: { name: true } } },
    });
    return res.json({ users: users.map(publicStaffUser) });
  });

  app.post("/api/management/users", ...managementOnly, async (req, res) => {
    const parsed = createStaffUserSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path?.join(".") || "staff details";
      return res.status(400).json({ error: `Please check ${field}: ${issue?.message || "invalid value"}` });
    }
    const data = parsed.data;
    const dateOfBirth = new Date(`${data.dateOfBirth}T00:00:00.000Z`);
    if (Number.isNaN(dateOfBirth.getTime()) || dateOfBirth > new Date()) {
      return res.status(400).json({ error: "Please enter a valid date of birth." });
    }
    try {
    const department = data.departmentName
      ? await prisma.department.upsert({ where: { name: data.departmentName }, update: {}, create: { name: data.departmentName } })
      : null;
    const username = await uniqueUsername(data.fullName, data.role);
    const password = data.manualPassword || temporaryPassword();
    const user = await prisma.user.create({
      data: {
        username,
        passwordHash: await bcrypt.hash(password, 12),
        displayName: data.fullName,
        dateOfBirth,
        gender: data.gender,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        qualification: data.qualification || null,
        role: data.role,
        departmentId: department?.id ?? null,
      },
      include: { department: { select: { name: true } } },
    });
    await prisma.auditLog.create({
      data: { actorId: req.user?.id, action: "STAFF_USER_CREATED", entityType: "User", entityId: user.id, metadata: { username, role: user.role } },
    });
    return res.status(201).json({ user: publicStaffUser(user), credentials: { username, temporaryPassword: password, passwordType: data.manualPassword ? "manual" : "temporary" } });
    } catch (error) {
      console.error("Failed to create staff user", error);
      return res.status(500).json({ error: "Could not create staff user. Please restart the local server and run the database setup command in Section 11, then try again." });
    }
  });

  app.post("/api/management/users/:id/reset-password", ...managementOnly, async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ error: "Staff user not found" });
    if (existing.role === "ADMIN" && req.user?.role !== "ADMIN") return res.status(403).json({ error: "Only admin can reset an admin password" });
    const parsed = z.object({ manualPassword: z.string().min(8).max(72).optional().or(z.literal("")) }).safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: "Manual password must be at least 8 characters" });
    const password = parsed.data.manualPassword || temporaryPassword();
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash: await bcrypt.hash(password, 12), isActive: true },
      include: { department: { select: { name: true } } },
    });
    await prisma.auditLog.create({
      data: { actorId: req.user?.id, action: "STAFF_PASSWORD_RESET", entityType: "User", entityId: user.id, metadata: { username: user.username } },
    });
    return res.json({ user: publicStaffUser(user), credentials: { username: user.username, temporaryPassword: password, passwordType: parsed.data.manualPassword ? "manual" : "temporary" } });
  });

  app.patch("/api/management/users/:id/active", ...managementOnly, async (req, res) => {
    const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Active status is required" });
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ error: "Staff user not found" });
    if (existing.id === req.user?.id) return res.status(400).json({ error: "You cannot deactivate your own account" });
    if (existing.role === "ADMIN" && req.user?.role !== "ADMIN") return res.status(403).json({ error: "Only admin can change an admin account" });
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: { isActive: parsed.data.isActive },
      include: { department: { select: { name: true } } },
    });
    await prisma.auditLog.create({
      data: { actorId: req.user?.id, action: parsed.data.isActive ? "STAFF_USER_ACTIVATED" : "STAFF_USER_DEACTIVATED", entityType: "User", entityId: user.id, metadata: { username: user.username } },
    });
    return res.json({ user: publicStaffUser(user) });
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
