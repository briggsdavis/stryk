import type { FunctionReturnType } from "convex/server"
import type { ReactNode } from "react"
import type { api } from "../../convex/_generated/api"

export type Products = FunctionReturnType<typeof api.catalog.listProducts>["page"]
export type CollectionPreviews = FunctionReturnType<
  typeof api.catalog.listCollectionsWithProductPreviews
>["page"]
export type CollectionDetail = NonNullable<FunctionReturnType<typeof api.catalog.getCollection>>
export type AboutContent = FunctionReturnType<typeof api.pages.getAbout>
export type ContactContent = FunctionReturnType<typeof api.pages.getContact>
export type GlobalContent = FunctionReturnType<typeof api.pages.getGlobal>

type CatalogProduct = Products[number]["product"]

const NAV_LINKS = [
  { label: "Artworks", to: "/" },
  { label: "Collections", to: "/collections" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
]

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)
}

function Layout({ contact, children }: { contact: GlobalContent; children: ReactNode }) {
  return (
    <div data-prerender className="min-h-screen bg-canvas px-6 py-10 text-dark md:px-10">
      <nav aria-label="Main" className="mb-16 flex flex-wrap gap-6 text-sm">
        {NAV_LINKS.map(({ label, to }) => (
          <a key={to} href={to}>
            {label}
          </a>
        ))}
      </nav>
      <main>{children}</main>
      <footer className="mt-20 flex flex-wrap gap-6 border-t border-dark/10 pt-8 text-sm">
        <span>Stryk Studios</span>
        <a href={`mailto:${contact.email}`}>{contact.email}</a>
        <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a>
      </footer>
    </div>
  )
}

function ProductList({ products }: { products: CatalogProduct[] }) {
  return (
    <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
      {products.map((product) => (
        <li key={product._id}>
          {product.image && (
            <img
              src={product.image}
              alt={`${product.title} matchbox art print`}
              loading="lazy"
              className="aspect-square w-full object-contain"
            />
          )}
          <h3 className="mt-3 text-base font-medium">{product.title}</h3>
          {product.description && (
            <p className="mt-1 text-sm text-dark/60">{product.description}</p>
          )}
          {product.priceMin > 0 && (
            <p className="mt-1 text-sm">
              {product.priceMax > product.priceMin ? "From " : ""}
              {formatPrice(product.priceMin, product.currencyCode)}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

function QuestionList({ items }: { items: Array<{ question: string; answer: string }> }) {
  return items.map((item) => (
    <section key={item.question} className="mt-6 max-w-prose">
      <h3 className="text-lg font-medium">{item.question}</h3>
      <p className="mt-2 text-dark/60">{item.answer}</p>
    </section>
  ))
}

export function StaticHome({
  products,
  collections,
  contact,
}: {
  products: Products
  collections: CollectionPreviews
  contact: GlobalContent
}) {
  return (
    <Layout contact={contact}>
      <h1 className="text-64 font-medium">Matchbox art from around the world</h1>
      <p className="mt-6 max-w-prose text-dark/60">
        Vintage matchboxes and matchbooks sourced from Japan, Kenya, France, Germany, Italy, and
        across the US - each one a miniature masterpiece of graphic design.
      </p>
      <h2 className="mt-16 text-3xl font-medium">Collections</h2>
      <ul className="mt-6 flex flex-wrap gap-6">
        {collections.map(({ collection }) => (
          <li key={collection._id}>
            <a href={`/collection/${encodeURIComponent(collection.shopifyHandle)}`}>
              {collection.title}
            </a>
          </li>
        ))}
      </ul>
      <h2 className="mt-16 text-3xl font-medium">Artworks</h2>
      <ProductList products={products.map(({ product }) => product)} />
    </Layout>
  )
}

export function StaticCollections({
  collections,
  contact,
}: {
  collections: CollectionPreviews
  contact: GlobalContent
}) {
  return (
    <Layout contact={contact}>
      <h1 className="text-64 font-medium">Collections</h1>
      <p className="mt-6 max-w-prose text-dark/60">
        Explore the matchbox archives collection by collection and find the pieces that speak to
        you.
      </p>
      {collections.map(({ collection, products }) => (
        <section key={collection._id} className="mt-12">
          <h2 className="text-3xl font-medium">
            <a href={`/collection/${encodeURIComponent(collection.shopifyHandle)}`}>
              {collection.title}
            </a>
          </h2>
          {collection.description && (
            <p className="mt-3 max-w-prose text-dark/60">{collection.description}</p>
          )}
          <p className="mt-3 max-w-prose text-dark/60">
            {products.map((product) => product.title).join(", ")}
          </p>
        </section>
      ))}
    </Layout>
  )
}

export function StaticCollection({
  detail,
  contact,
}: {
  detail: CollectionDetail
  contact: GlobalContent
}) {
  const { collection, products, pageSettings } = detail
  const intro = collection.tagline ?? collection.description
  const heroImage = pageSettings?.heroImages[0]?.url
  return (
    <Layout contact={contact}>
      <h1 className="text-64 font-medium">{collection.title}</h1>
      {intro && <p className="mt-6 max-w-prose text-dark/60">{intro}</p>}
      {heroImage && (
        <img
          src={heroImage}
          alt={collection.title}
          className="mt-10 max-h-screen w-full object-cover"
        />
      )}
      {pageSettings && pageSettings.specs.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl font-medium">Specifications</h2>
          <dl className="mt-6 grid max-w-md grid-cols-2 gap-3">
            {pageSettings.specs.map((spec) => (
              <div key={`${spec.label}-${spec.value}`} className="contents">
                <dt className="text-dark/60">{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <h2 className="mt-16 text-3xl font-medium">Products from this collection</h2>
      <ProductList products={products} />
    </Layout>
  )
}

export function StaticAbout({
  content,
  contact,
}: {
  content: AboutContent
  contact: GlobalContent
}) {
  const sections = [
    { heading: content.philosophyEyebrow, body: content.philosophyBody },
    { heading: content.visionLabel, body: content.visionBody },
    { heading: content.missionLabel, body: content.missionBody },
    { heading: content.storyHeading, body: content.storyBody },
  ]
  return (
    <Layout contact={contact}>
      <h1 className="text-64 font-medium">{content.heading}</h1>
      <img
        src={content.heroImage.url}
        alt="Stryk Studios"
        className="mt-10 max-h-96 w-full object-cover"
      />
      {sections.map((section) => (
        <section key={section.heading} className="mt-12 max-w-prose">
          <h2 className="text-3xl font-medium">{section.heading}</h2>
          <p className="mt-3 text-dark/60">{section.body}</p>
        </section>
      ))}
      <section className="mt-12 max-w-prose">
        <h2 className="text-3xl font-medium">{content.valuesEyebrow}</h2>
        {content.values.map((value) => (
          <div key={value.label} className="mt-6">
            <h3 className="text-lg font-medium">{value.label}</h3>
            <p className="mt-2 text-dark/60">{value.body}</p>
          </div>
        ))}
      </section>
      <section className="mt-12">
        <h2 className="text-3xl font-medium">{content.sustainabilityHeading}</h2>
        <QuestionList items={content.sustainabilityItems} />
      </section>
    </Layout>
  )
}

export function StaticContact({
  content,
  contact,
}: {
  content: ContactContent
  contact: GlobalContent
}) {
  return (
    <Layout contact={contact}>
      <h1 className="text-64 font-medium">{content.heading}</h1>
      <address className="mt-8 whitespace-pre-line not-italic">
        {`${content.studioName}\n${content.address}`}
      </address>
      <section className="mt-12">
        <h2 className="text-3xl font-medium">{content.faqHeading}</h2>
        <QuestionList items={content.faqs} />
      </section>
    </Layout>
  )
}
