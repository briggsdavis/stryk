import { getAuthUserId } from "@convex-dev/auth/server"
import { internal } from "./_generated/api"
import type { ActionCtx, QueryCtx } from "./_generated/server"

export async function isViewerAdmin(ctx: QueryCtx): Promise<boolean> {
  const userId = await getAuthUserId(ctx)
  if (userId === null) return false
  const user = await ctx.db.get("users", userId)
  return user?.isAdmin === true
}

export async function requireAdmin(ctx: QueryCtx | ActionCtx): Promise<void> {
  const isAdmin: boolean =
    "db" in ctx ? await isViewerAdmin(ctx) : await ctx.runQuery(internal.users.isAdmin, {})
  if (!isAdmin) throw new Error("Unauthorized")
}
