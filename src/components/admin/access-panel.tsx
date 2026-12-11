import { Trash } from "@phosphor-icons/react/Trash"
import { clsx } from "clsx"
import { useMutation, useQuery } from "convex/react"
import { useState } from "react"
import { api } from "../../../convex/_generated/api"

type Role = "super" | "admin"

const ROLE_LABEL: Record<Role, string> = { super: "Super admin", admin: "Admin" }
const FIELD =
  "w-full rounded-lg border border-dark/15 bg-canvas px-4 py-3 text-sm transition-colors outline-none focus:border-dark/45"

export function AccessPanel() {
  const me = useQuery(api.access.me)
  const rows = useQuery(api.access.list)
  const add = useMutation(api.access.add)
  const remove = useMutation(api.access.remove)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<Role>("admin")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (err) {
      const data = (err as { data?: unknown }).data
      setError(typeof data === "string" ? data : "Something went wrong. Try again.")
      return false
    } finally {
      setBusy(false)
    }
  }

  if (me === undefined || rows === undefined) {
    return <p className="text-sm text-dark/55">Loading...</p>
  }
  if (!me || me.role === "admin") {
    return <p className="text-sm text-dark/65">You don't have access to this page.</p>
  }

  return (
    <section className="space-y-8">
      <header>
        <h1 className="text-48">Access</h1>
        <p className="mt-3 max-w-2xl text-sm text-dark/60">
          Approve an email so that person can create an admin account. Super admins can also approve
          other admins.
        </p>
      </header>

      <form
        className="admin-card flex flex-col gap-4 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await run(() => add({ email, role }))) setEmail("")
        }}
      >
        <label className="block flex-1">
          <span className="mb-2 block text-xs tracking-[0.2em] text-dark/55 uppercase">Email</span>
          <input
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-xs tracking-[0.2em] text-dark/55 uppercase">Role</span>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            className={FIELD}
          >
            <option value="admin">Admin</option>
            <option value="super">Super admin</option>
          </select>
        </label>
        <button type="submit" disabled={busy || !email} className="admin-primary">
          Add access
        </button>
      </form>
      {error && <p className="text-sm text-red-700">{error}</p>}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-dark/15 p-8 text-center text-sm text-dark/50">
          {me.role === "master" ? "No one has access yet." : "You haven't added anyone yet."}
        </p>
      ) : (
        <ul className="divide-y divide-dark/10 rounded-lg border border-dark/10 bg-light/45">
          {rows.map((row) => (
            <li key={row._id} className="flex items-center gap-4 px-6 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{row.email}</p>
                {me.role === "master" && (
                  <p className="truncate text-xs text-dark/50">Added by {row.addedBy}</p>
                )}
              </div>
              <span
                className={clsx(
                  "rounded-full px-3 py-1 text-xs font-medium",
                  row.role === "super" ? "bg-[#15803d] text-white" : "bg-dark/5 text-dark/65",
                )}
              >
                {ROLE_LABEL[row.role]}
              </span>
              {row.canRemove ? (
                <button
                  type="button"
                  aria-label="Remove access"
                  title="Remove access"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Remove access for ${row.email}? They'll be signed out.`)) {
                      void run(() => remove({ id: row._id }))
                    }
                  }}
                  className="flex size-9 items-center justify-center rounded-lg text-dark/50 transition-colors hover:bg-dark/5 hover:text-dark disabled:opacity-50"
                >
                  <Trash aria-hidden="true" size={16} weight="bold" />
                </button>
              ) : (
                <span className="size-9" />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
