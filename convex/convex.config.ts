import authPassword from "@convex-dev/auth/components/password/convex.config.js"
import authUsername from "@convex-dev/auth/components/username/convex.config.js"
import auth from "@convex-dev/auth/convex.config.js"
import { defineApp } from "convex/server"
import { v } from "convex/values"

const app = defineApp({
  env: {
    ADMIN_EMAILS: v.optional(v.string()),
    DEPLOY_HOOK_URL: v.optional(v.string()),
    SHOPIFY_STORE_DOMAIN: v.optional(v.string()),
    SHOPIFY_CLIENT_ID: v.optional(v.string()),
    SHOPIFY_CLIENT_SECRET: v.optional(v.string()),
    SHOPIFY_API_VERSION: v.optional(v.string()),
    SHOPIFY_SYNC_SECRET: v.optional(v.string()),
    SHOPIFY_STOREFRONT_PUBLIC_ACCESS_TOKEN: v.optional(v.string()),
    SHOPIFY_STOREFRONT_ACCESS_TOKEN: v.optional(v.string()),
  },
})

app.use(auth)
app.use(authPassword)
app.use(authUsername)

export default app
