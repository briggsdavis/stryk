export const SITE_URL = "https://stryk.studio"

export type PageMeta = {
  path: string
  title: string
  description: string
  noindex?: boolean
}

export const HOME_META: PageMeta = {
  path: "/",
  title: "Stryk Studios | Vintage Matchbox Art Prints",
  description:
    "Stryk Studios curates rare vintage matchbox and matchbook art from around the world and reissues it as archival fine-art prints, framed or unframed, in multiple sizes.",
}

export const COLLECTIONS_META: PageMeta = {
  path: "/collections",
  title: "Matchbox Art Collections | Stryk Studios",
  description:
    "Explore the Stryk Studios matchbox archives collection by collection. Vintage matchbox and matchbook art, reissued as archival fine-art prints.",
}

export const ABOUT_META: PageMeta = {
  path: "/about",
  title: "About Stryk Studios | Vintage Matchbox Art",
  description:
    "How Stryk Studios sources vintage matchbox and matchbook labels, researches their history, and reproduces them as acid-free archival prints.",
}

export const CONTACT_META: PageMeta = {
  path: "/contact",
  title: "Contact and Custom Prints | Stryk Studios",
  description:
    "Contact Stryk Studios about an order, a custom print, or a vintage matchbox piece from a specific city, decade, or style.",
}

export const NOT_FOUND_META: PageMeta = {
  path: "/404",
  title: "Page not found | Stryk Studios",
  description: "This page does not exist.",
  noindex: true,
}

export function collectionMeta(collection: {
  slug: string
  name: string
  description?: string
  productNames: string[]
  isReady: boolean
}): PageMeta {
  const examples = collection.productNames.slice(0, 3).join(", ")
  const fallback = `Vintage matchbox and matchbook art from the ${collection.name} collection, reissued as archival fine-art prints by Stryk Studios.${examples ? ` Includes ${examples}.` : ""}`
  return {
    path: `/collection/${encodeURIComponent(collection.slug)}`,
    title: `${collection.name} Matchbox Art Prints | Stryk Studios`,
    description: collection.description?.trim() || fallback,
    noindex: !collection.isReady,
  }
}

export function hasFourImages(images: string[]): images is [string, string, string, string] {
  return images.length === 4 && images.every(Boolean)
}
