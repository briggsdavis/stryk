import { getAuthUserId } from "@convex-dev/auth/server"
import type { FunctionReturnType } from "convex/server"
import { v } from "convex/values"
import { components } from "./_generated/api"
import { env, internalMutation, internalQuery, query } from "./_generated/server"
import { isViewerAdmin } from "./admin"

function isAllowedEmail(email: string): boolean {
  const allowed = (env.ADMIN_EMAILS ?? "").split(",").map((entry) => entry.trim().toLowerCase())
  return email !== "" && allowed.includes(email.toLowerCase())
}

export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", { isAdmin: false })
  },
})

export const setAllowedUsername = internalMutation({
  args: { userId: v.string(), username: v.string() },
  handler: async (
    ctx,
    args,
  ): Promise<FunctionReturnType<typeof components.authUsername.public.setUsername>> => {
    if (!isAllowedEmail(args.username)) {
      throw new Error("This email isn't in ADMIN_EMAILS")
    }
    const userId = ctx.db.normalizeId("users", args.userId)
    if (userId === null) throw new Error(`Invalid user ID ${args.userId}`)
    await ctx.db.patch("users", userId, { isAdmin: true })
    return await ctx.runMutation(components.authUsername.public.setUsername, args)
  },
})

export const viewer = query({
  args: {},
  returns: v.union(v.null(), v.object({ username: v.string(), isAdmin: v.boolean() })),
  handler: async (ctx): Promise<{ username: string; isAdmin: boolean } | null> => {
    const userId = await getAuthUserId(ctx)
    if (userId === null) return null
    const user = await ctx.db.get("users", userId)
    if (user === null) return null
    const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId })
    if (username === null) throw new Error(`User ${userId} has no username`)
    return { username, isAdmin: user.isAdmin }
  },
})

export const isAdmin = internalQuery({
  args: {},
  returns: v.boolean(),
  handler: async (ctx): Promise<boolean> => await isViewerAdmin(ctx),
})

export const setAdmin = internalMutation({
  args: { username: v.string(), isAdmin: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const found = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, {
      username: args.username,
    })
    const userId = found === null ? null : ctx.db.normalizeId("users", found)
    if (userId === null) throw new Error(`No user named "${args.username}"`)
    await ctx.db.patch("users", userId, { isAdmin: args.isAdmin })
    return null
  },
})
