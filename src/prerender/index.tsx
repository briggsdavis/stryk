import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { ConvexHttpClient } from "convex/browser"
import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { api } from "../../convex/_generated/api"
import { EMPTY_FILTERS } from "../lib/filters"
import type { PageMeta } from "../lib/seo"
import {
  ABOUT_META,
  collectionMeta,
  COLLECTIONS_META,
  CONTACT_META,
  hasFourImages,
  HOME_META,
  NOT_FOUND_META,
  SITE_URL,
} from "../lib/seo"
import type { CollectionDetail } from "./pages"
import {
  StaticAbout,
  StaticCollection,
  StaticCollections,
  StaticContact,
  StaticHome,
} from "./pages"

type Page = {
  file: string
  meta: PageMeta
  body?: ReactNode
  jsonLd?: object[]
  lastmod?: string
}

const DIST = resolve("dist")
const SEO_BLOCK = /<!-- seo:start -->[\s\S]*<!-- seo:end -->/
const ROOT = '<div id="root"></div>'
const ADMIN_META: PageMeta = {
  path: "/admin",
  title: "Admin | Stryk Studios",
  description: "Stryk Studios admin.",
  noindex: true,
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function breadcrumbs(...items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  }
}

function renderHead({ meta, jsonLd = [], body }: Page) {
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const url = escapeHtml(`${SITE_URL}${meta.path}`)
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    meta.noindex
      ? '<meta name="robots" content="noindex" />'
      : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    ...jsonLd.map(
      (data) =>
        `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`,
    ),
    ...(body
      ? [
          '<script>document.documentElement.classList.add("js")</script>',
          "<style>.js [data-prerender]{display:none}</style>",
        ]
      : []),
  ].join("\n    ")
}

async function loadContent(client: ConvexHttpClient) {
  const [products, previews, about, contactPage, contact] = await Promise.all([
    client.query(api.catalog.listProducts, {
      filters: EMPTY_FILTERS,
      paginationOpts: { numItems: 120, cursor: null },
    }),
    client.query(api.catalog.listCollectionsWithProductPreviews, {
      paginationOpts: { numItems: 250, cursor: null },
      productLimit: 12,
    }),
    client.query(api.pages.getAbout, {}),
    client.query(api.pages.getContact, {}),
    client.query(api.pages.getGlobal, {}),
  ])
  const details = await Promise.all(
    previews.page.map(({ collection }) =>
      client.query(api.catalog.getCollection, {
        handle: collection.shopifyHandle,
        productLimit: 60,
      }),
    ),
  )
  return {
    products: products.page,
    collections: previews.page,
    details: details.filter((detail) => detail !== null),
    about,
    contactPage,
    contact,
  }
}

type Content = Awaited<ReturnType<typeof loadContent>>

function collectionPage(detail: CollectionDetail, contact: Content["contact"]): Page {
  const { collection, products, pageSettings } = detail
  const isReady = hasFourImages(pageSettings?.heroImages.map((image) => image.url) ?? [])
  const meta = collectionMeta({
    slug: collection.shopifyHandle,
    name: collection.title,
    description: collection.description,
    productNames: products.map((product) => product.title),
    isReady,
  })
  const file = `collection/${collection.shopifyHandle}.html`
  if (!isReady) return { file, meta }
  return {
    file,
    meta,
    body: <StaticCollection detail={detail} contact={contact} />,
    jsonLd: [
      breadcrumbs(
        { name: "Collections", path: COLLECTIONS_META.path },
        { name: collection.title, path: meta.path },
      ),
    ],
    lastmod: [collection.shopifyUpdatedAt, ...products.map((product) => product.shopifyUpdatedAt)]
      .filter((date) => date !== undefined)
      .toSorted((a, b) => Date.parse(b) - Date.parse(a))[0],
  }
}

function buildPages(content: Content): Page[] {
  const { products, collections, details, about, contactPage, contact } = content
  return [
    {
      file: "index.html",
      meta: HOME_META,
      body: <StaticHome products={products} collections={collections} contact={contact} />,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Stryk Studios",
          url: `${SITE_URL}/`,
          logo: `${SITE_URL}/stryk-logo.png`,
          description: HOME_META.description,
          email: contact.email,
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Stryk Studios",
          url: `${SITE_URL}/`,
        },
      ],
    },
    {
      file: "collections.html",
      meta: COLLECTIONS_META,
      body: <StaticCollections collections={collections} contact={contact} />,
      jsonLd: [breadcrumbs({ name: "Collections", path: COLLECTIONS_META.path })],
    },
    {
      file: "about.html",
      meta: ABOUT_META,
      body: <StaticAbout content={about} contact={contact} />,
      jsonLd: [breadcrumbs({ name: "About", path: ABOUT_META.path })],
    },
    {
      file: "contact.html",
      meta: CONTACT_META,
      body: <StaticContact content={contactPage} contact={contact} />,
      jsonLd: [breadcrumbs({ name: "Contact", path: CONTACT_META.path })],
    },
    ...details.map((detail) => collectionPage(detail, contact)),
  ]
}

const FALLBACK_PAGES: Page[] = [
  { file: "index.html", meta: HOME_META },
  { file: "collections.html", meta: COLLECTIONS_META },
  { file: "about.html", meta: ABOUT_META },
  { file: "contact.html", meta: CONTACT_META },
]

async function loadPages() {
  try {
    const url = import.meta.env.VITE_CONVEX_URL as string | undefined
    if (!url) throw new Error("VITE_CONVEX_URL is not set.")
    return buildPages(await loadContent(new ConvexHttpClient(url)))
  } catch (error) {
    if (process.env.VERCEL_ENV !== "preview") throw error
    console.warn("Preview backend has no content yet. Writing pages without it.", error)
    return FALLBACK_PAGES
  }
}

function renderSitemap(pages: Page[]) {
  const urls = pages
    .filter(({ meta }) => !meta.noindex)
    .map(({ meta, lastmod }) => {
      const modified = lastmod ? `<lastmod>${escapeHtml(lastmod)}</lastmod>` : ""
      return `  <url><loc>${escapeHtml(`${SITE_URL}${meta.path}`)}</loc>${modified}</url>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`
}

const template = await readFile(resolve(DIST, "index.html"), "utf8")
if (!SEO_BLOCK.test(template) || !template.includes(ROOT)) {
  throw new Error("dist/index.html is missing the SEO block or the root element.")
}

const pages = await loadPages()
await Promise.all(
  [
    ...pages,
    { file: "admin.html", meta: ADMIN_META },
    { file: "404.html", meta: NOT_FOUND_META },
  ].map(async (page: Page) => {
    const target = resolve(DIST, page.file)
    const html = template
      .replace(SEO_BLOCK, () => renderHead(page))
      .replace(ROOT, () => `<div id="root">${renderToStaticMarkup(page.body)}</div>`)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, html)
  }),
)
await writeFile(resolve(DIST, "sitemap.xml"), renderSitemap(pages))
console.log(`Prerendered ${pages.length} pages.`)
