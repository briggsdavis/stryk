import { useEffect } from "react"
import type { PageMeta } from "../lib/seo"
import { SITE_URL } from "../lib/seo"

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement("meta")
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = content
}

function setCanonical(href: string | null) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement("link")
    element.rel = "canonical"
    document.head.append(element)
  }
  element.href = href
}

export function usePageMeta(meta: PageMeta | undefined) {
  const { path, title, description, noindex } = meta ?? {}

  useEffect(() => {
    if (path === undefined || title === undefined || description === undefined) return
    const url = `${SITE_URL}${path}`
    document.title = title
    setMeta("name", "description", description)
    setMeta("property", "og:title", title)
    setMeta("property", "og:description", description)
    setMeta("property", "og:url", url)
    setCanonical(noindex ? null : url)
    if (noindex) setMeta("name", "robots", "noindex")
    else document.head.querySelector('meta[name="robots"]')?.remove()
  }, [path, title, description, noindex])
}
