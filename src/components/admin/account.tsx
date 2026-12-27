import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password"
import {
  type SignInWithUsernamePasswordResult,
  type SignUpWithUsernamePasswordResult,
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react"
import type { ChangePasswordResult } from "@convex-dev/auth/methods/username-password/server"
import { useAuthActions } from "@convex-dev/auth/react"
import { useMutation } from "convex/react"
import { type ComponentProps, type FormEvent, useState } from "react"
import { api } from "../../../convex/_generated/api"

type AuthError =
  | Extract<SignInWithUsernamePasswordResult, { status: "error" }>["userError"]
  | Extract<SignUpWithUsernamePasswordResult, { status: "error" }>["userError"]
  | Extract<ChangePasswordResult, { success: false }>["userError"]

const GENERIC_ERROR = "Something went wrong. Please try again."

function errorMessage(userError: AuthError): string {
  switch (userError.error) {
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return "Incorrect email or password."
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${Math.ceil(userError.retryAfterMs / 1000)} seconds.`
    case "NOT_LOGGED_IN":
      return "Your session has ended. Please sign in again."
    case "USERNAME_TAKEN":
      return "An account with that email already exists."
    case "USERNAME_TOO_SHORT":
      return `Email must be at least ${userError.minimumLength} characters.`
    case "USERNAME_TOO_LONG":
      return `Email must be at most ${userError.maximumLength} characters.`
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Email can't start or end with a space."
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "Email contains characters that aren't allowed."
    case "PASSWORD_TOO_SHORT":
      return `Password must be at least ${userError.minimumLength} characters.`
    case "PASSWORD_TOO_LONG":
      return `Password must be at most ${userError.maximumLength} characters.`
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Password can't start or end with a space."
    case "PASSWORD_TOO_COMMON":
      return "That password is too common. Please choose another."
    case "OTHER_ERROR":
      console.error("Authentication failed:", userError.cause)
      return GENERIC_ERROR
    default:
      userError satisfies never
      return GENERIC_ERROR
  }
}

function Field({ label, id, ...props }: ComponentProps<"input"> & { label: string; id: string }) {
  return (
    <label htmlFor={id} className="mb-5 block">
      <span className="mb-2 block text-sm text-dark/65">{label}</span>
      <input
        id={id}
        name={id}
        required
        className="w-full rounded-lg border border-dark/15 bg-canvas px-4 py-3 text-sm transition-colors outline-none focus:border-dark/45 disabled:opacity-50"
        {...props}
      />
    </label>
  )
}

export function AuthForm() {
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth)
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth)
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const pending = signingIn || signingUp

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const credentials = { username: email, password }
    const result = isSignUp ? await signUp(credentials) : await signIn(credentials)
    if (result.status === "error") {
      const message = errorMessage(result.userError)
      setError(
        isSignUp && result.userError.error === "OTHER_ERROR"
          ? "Couldn't create your account. Make sure you're using an approved email."
          : message,
      )
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <h1 className="text-48 mb-8">{isSignUp ? "Create account" : "Sign in"}</h1>
      <Field
        label="Email"
        id="email"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={pending}
      />
      <Field
        label="Password"
        id="password"
        type="password"
        autoComplete={isSignUp ? "new-password" : "current-password"}
        minLength={isSignUp ? DEFAULT_MIN_PASSWORD_LENGTH : undefined}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={pending}
      />
      {error ? (
        <p role="alert" className="mb-5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="admin-primary w-full">
        {pending ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setIsSignUp(!isSignUp)
          setError(null)
        }}
        className="mt-5 text-sm text-dark/65 underline underline-offset-4 hover:text-dark"
      >
        {isSignUp ? "I already have an account" : "Create an account"}
      </button>
    </form>
  )
}

export function AwaitingAccess({ username }: { username: string }) {
  const { signOut } = useAuthActions()
  return (
    <div>
      <h1 className="text-48 mb-4">No admin access</h1>
      <p className="text-18 mb-8 text-dark/65">
        You're signed in as {username}, but this account isn't an admin yet.
      </p>
      <button type="button" className="admin-secondary" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  )
}

export function AccountPanel({ username }: { username: string }) {
  const changePassword = useMutation(api.auth.changePassword)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [signOutOtherSessions, setSignOutOtherSessions] = useState(true)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setStatus(null)
    setPending(true)
    try {
      const result = await changePassword({ currentPassword, newPassword, signOutOtherSessions })
      if (result.success) {
        setCurrentPassword("")
        setNewPassword("")
        setStatus({ ok: true, text: "Password changed." })
      } else {
        const text =
          result.userError.error === "INVALID_CREDENTIALS"
            ? "Incorrect current password."
            : errorMessage(result.userError)
        setStatus({ ok: false, text })
      }
    } catch (cause) {
      console.error("Password change failed:", cause)
      setStatus({ ok: false, text: GENERIC_ERROR })
    } finally {
      setPending(false)
    }
  }

  return (
    <section>
      <h1 className="text-48">Account</h1>
      <p className="mt-3 mb-8 text-sm text-dark/65">Signed in as {username}</p>
      <form onSubmit={(event) => void submit(event)} className="admin-card max-w-xl">
        <h2 className="mb-5 text-xl font-semibold tracking-normal">Change password</h2>
        <input
          type="text"
          name="username"
          value={username}
          autoComplete="username"
          readOnly
          hidden
        />
        <Field
          label="Current password"
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          disabled={pending}
        />
        <Field
          label="New password"
          id="new-password"
          type="password"
          autoComplete="new-password"
          minLength={DEFAULT_MIN_PASSWORD_LENGTH}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          disabled={pending}
        />
        <label className="mb-5 flex items-center gap-2 text-sm text-dark/65">
          <input
            type="checkbox"
            checked={signOutOtherSessions}
            onChange={(event) => setSignOutOtherSessions(event.target.checked)}
            disabled={pending}
          />
          Sign out of all other devices
        </label>
        {status ? (
          <p
            role={status.ok ? "status" : "alert"}
            className={status.ok ? "mb-5 text-sm text-dark/65" : "mb-5 text-sm text-red-700"}
          >
            {status.text}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className="admin-primary">
          {pending ? "Changing..." : "Change password"}
        </button>
      </form>
    </section>
  )
}
