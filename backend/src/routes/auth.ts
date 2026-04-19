import { Hono } from "hono";
import type { Env } from "../types";
import { signJWT } from "../utils/jwt";
import bcrypt from "bcryptjs";

export const authRoutes = new Hono<{ Bindings: Env }>();

interface RegisterBody {
  email: string;
  password: string;
  name?: string;
}

interface LoginBody {
  email: string;
  password: string;
}

authRoutes.post("/register", async (c) => {
  const body = await c.req.json<RegisterBody>();

  if (!body.email || !body.password) {
    return c.json({ error: "Email and password are required" }, 400);
  }
  if (body.password.length < 8) {
    return c.json({ error: "Password must be at least 8 characters" }, 400);
  }

  // Check if user exists
  const existing = await c.env.DB.prepare(
    "SELECT id FROM users WHERE email = ?"
  )
    .bind(body.email)
    .first();

  if (existing) {
    return c.json({ error: "Email already registered" }, 409);
  }

  const passwordHash = await bcrypt.hash(body.password, 10);

  const result = await c.env.DB.prepare(
    "INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)"
  )
    .bind(body.email, passwordHash, body.name || null)
    .run();

  if (!result.success) {
    return c.json({ error: "Failed to create user" }, 500);
  }

  const userId = result.meta.last_row_id as number;
  const token = await signJWT(
    { userId, email: body.email },
    c.env.JWT_SECRET
  );

  return c.json(
    {
      token,
      user: { id: userId, email: body.email, name: body.name || null },
    },
    201
  );
});

authRoutes.post("/login", async (c) => {
  const body = await c.req.json<LoginBody>();

  if (!body.email || !body.password) {
    return c.json({ error: "Email and password are required" }, 400);
  }

  const user = await c.env.DB.prepare(
    "SELECT id, email, password_hash, name FROM users WHERE email = ?"
  )
    .bind(body.email)
    .first<{ id: number; email: string; password_hash: string; name: string }>();

  if (!user) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const valid = await bcrypt.compare(body.password, user.password_hash);
  if (!valid) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const token = await signJWT(
    { userId: user.id, email: user.email },
    c.env.JWT_SECRET
  );

  return c.json({
    token,
    user: { id: user.id, email: user.email, name: user.name },
  });
});

authRoutes.get("/me", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return c.json({ error: "Authorization required" }, 401);
  }

  const { verifyJWT } = await import("../utils/jwt");
  const payload = await verifyJWT(authHeader.slice(7), c.env.JWT_SECRET);
  if (!payload) {
    return c.json({ error: "Invalid or expired token" }, 401);
  }

  const user = await c.env.DB.prepare(
    "SELECT id, email, name, created_at FROM users WHERE id = ?"
  )
    .bind(payload.userId)
    .first<{ id: number; email: string; name: string; created_at: string }>();

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  return c.json({ user });
});
