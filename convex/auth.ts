import { Password } from "@convex-dev/auth/providers/Password"
import { convexAuth } from "@convex-dev/auth/server"
import { ConvexError } from "convex/values"
import type { QueryCtx } from "./_generated/server"
import { normalizeEmail, roleForEmail } from "./access"

const NOT_ALLOWED = "This email is not allowed to access admin."

const AdminPassword = Password({
  profile(params) {
    const email = normalizeEmail(String(params.email ?? ""))
    if (!email) throw new ConvexError(NOT_ALLOWED)
    return { email }
  },
})

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [AdminPassword],
  callbacks: {
    async afterUserCreatedOrUpdated(ctx, { profile }) {
      if (!(await roleForEmail(ctx as unknown as QueryCtx, profile.email))) {
        throw new ConvexError(NOT_ALLOWED)
      }
    },
    async beforeSessionCreation(ctx, { userId }) {
      const queryCtx = ctx as unknown as QueryCtx
      const user = await queryCtx.db.get(userId)
      if (!(await roleForEmail(queryCtx, user?.email))) {
        throw new ConvexError(NOT_ALLOWED)
      }
    },
  },
})
