import type { QueryCtx } from "./_generated/server"
import { query } from "./_generated/server"
import { getAccess } from "./access"

async function adminInfo(ctx: QueryCtx) {
  const access = await getAccess(ctx)
  if (!access) return null
  return {
    email: access.email,
    name: access.user.name ?? null,
    role: access.role,
    userId: access.user._id,
  }
}

export async function requireAdmin(ctx: QueryCtx) {
  const info = await adminInfo(ctx)
  if (!info) throw new Error("Unauthorized")
  return info
}

export const viewer = query({
  args: {},
  handler: (ctx) => adminInfo(ctx),
})
