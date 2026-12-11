import { getAuthUserId } from "@convex-dev/auth/server"
import { ConvexError, v } from "convex/values"
import type { Doc } from "./_generated/dataModel"
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"

export const MASTER_EMAIL = "info@socialsatisfaction.agency"

export type AccessRole = "master" | "super" | "admin"

type Access = { email: string; role: AccessRole }

const roleValidator = v.union(v.literal("super"), v.literal("admin"))

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export async function roleForEmail(
  ctx: QueryCtx,
  email: string | undefined | null,
): Promise<AccessRole | null> {
  if (!email) return null
  const normalized = normalizeEmail(email)
  if (normalized === MASTER_EMAIL) return "master"
  const row = await ctx.db
    .query("adminAccess")
    .withIndex("by_email", (q) => q.eq("email", normalized))
    .unique()
  return row?.role ?? null
}

export async function getAccess(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  if (!userId) return null
  const user = await ctx.db.get(userId)
  if (!user?.email) return null
  const role = await roleForEmail(ctx, user.email)
  if (!role) return null
  return { user, email: normalizeEmail(user.email), role }
}

export async function requireAccess(ctx: QueryCtx) {
  const access = await getAccess(ctx)
  if (!access) throw new ConvexError("Not authorized")
  return access
}

async function requireManager(ctx: QueryCtx) {
  const access = await requireAccess(ctx)
  if (access.role === "admin") throw new ConvexError("Not authorized")
  return access
}

function canRemove(access: Access, row: Doc<"adminAccess">) {
  if (access.role === "master") return true
  return access.role === "super" && row.addedBy === access.email && row.role === "admin"
}

async function signOutEmail(ctx: MutationCtx, email: string) {
  const users = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .take(10)
  for (const user of users) {
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", user._id))
      .take(200)
    for (const session of sessions) {
      const tokens = await ctx.db
        .query("authRefreshTokens")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .take(200)
      for (const token of tokens) await ctx.db.delete(token._id)
      await ctx.db.delete(session._id)
    }
  }
}

export const me = query({
  args: {},
  handler: async (ctx) => {
    const access = await getAccess(ctx)
    return access ? { email: access.email, role: access.role } : null
  },
})

export const list = query({
  args: {},
  handler: async (ctx) => {
    const access = await getAccess(ctx)
    if (!access || access.role === "admin") return []
    const rows =
      access.role === "master"
        ? await ctx.db.query("adminAccess").take(500)
        : await ctx.db
            .query("adminAccess")
            .withIndex("by_addedBy", (q) => q.eq("addedBy", access.email))
            .take(500)
    return rows.map((row) => ({
      _id: row._id,
      email: row.email,
      role: row.role,
      addedBy: row.addedBy,
      canRemove: canRemove(access, row),
    }))
  },
})

export const add = mutation({
  args: { email: v.string(), role: roleValidator },
  handler: async (ctx, args) => {
    const access = await requireManager(ctx)
    const email = normalizeEmail(args.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ConvexError("Enter a valid email")
    if (email === MASTER_EMAIL) throw new ConvexError("That email is the master admin")
    const existing = await ctx.db
      .query("adminAccess")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique()
    if (existing) throw new ConvexError("That email already has access")
    await ctx.db.insert("adminAccess", { email, role: args.role, addedBy: access.email })
    return null
  },
})

export const remove = mutation({
  args: { id: v.id("adminAccess") },
  handler: async (ctx, args) => {
    const access = await requireManager(ctx)
    const row = await ctx.db.get(args.id)
    if (!row) return null
    if (!canRemove(access, row)) throw new ConvexError("You can't remove this admin")
    await ctx.db.delete(row._id)
    await signOutEmail(ctx, row.email)
    return null
  },
})

export const importExisting = internalMutation({
  args: {},
  handler: async (ctx) => {
    const added: string[] = []
    for (const raw of (process.env.ADMIN_EMAILS ?? "").split(",")) {
      const email = normalizeEmail(raw)
      if (!email || email === MASTER_EMAIL) continue
      const existing = await ctx.db
        .query("adminAccess")
        .withIndex("by_email", (q) => q.eq("email", email))
        .unique()
      if (existing) continue
      await ctx.db.insert("adminAccess", { email, role: "super", addedBy: MASTER_EMAIL })
      added.push(email)
    }
    return added
  },
})
