import type { ComponentApi } from "@convex-dev/auth/components/username/_generated/component.js"
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server"
import { setupConvexAuth } from "@convex-dev/auth/server"
import { components, internal } from "./_generated/api"

const auth = setupConvexAuth({ component: components.auth })

const setAllowedUsername: ComponentApi["public"]["setUsername"] = internal.users.setAllowedUsername

export const { signOut, refreshSession, isAuthenticated } = auth

export const { signUpWithUsernamePassword, signInWithUsernamePassword, changePassword } =
  setupUsernamePassword(auth, {
    component: components.authPassword,
    usernameComponent: {
      public: {
        deleteUsername: components.authUsername.public.deleteUsername,
        getUserIdByUsername: components.authUsername.public.getUserIdByUsername,
        getUsername: components.authUsername.public.getUsername,
        setUsername: setAllowedUsername,
      },
    },
  }).attachUserCallbacks({ createUser: internal.users.createUser })
