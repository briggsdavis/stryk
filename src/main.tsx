import { ConvexAuthProvider } from "@convex-dev/auth/react"
import { StrictMode } from "react"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { api } from "../convex/_generated/api"
import App from "./app.tsx"
import { ShopifyCartProvider } from "./hooks/use-shopify-cart.tsx"
import { convex } from "./lib/convex-client.ts"
import "./index.css"

const authApi = {
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  isAuthenticated: api.auth.isAuthenticated,
}

function Providers({ children }: { children: ReactNode }) {
  if (convex) {
    return (
      <ConvexAuthProvider client={convex} api={authApi}>
        <ShopifyCartProvider>{children}</ShopifyCartProvider>
      </ConvexAuthProvider>
    )
  }
  return <>{children}</>
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
)
