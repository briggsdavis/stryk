import { usePageMeta } from "../../hooks/use-page-meta"
import { NOT_FOUND_META } from "../../lib/seo"
import { useTransitionNavigate } from "../../lib/transition"

export function NotFoundPage() {
  usePageMeta(NOT_FOUND_META)
  const navigate = useTransitionNavigate()

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6 bg-canvas text-center text-dark">
      <h1 className="text-128">Page not found</h1>
      <button
        type="button"
        onClick={() => navigate("/")}
        className="rounded-lg bg-dark px-6 py-3 text-sm font-medium text-white"
      >
        Back home
      </button>
    </div>
  )
}
