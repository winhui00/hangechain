import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { buildJsonLd, buildMetaTags, placesBoundTo } from '../lib/geo-schema'
import { useCms } from './cms'

function upsertMeta(attr: 'name' | 'property', key: string, value?: string) {
  const selector = `meta[${attr}="${key}"]`
  let el = document.head.querySelector(selector) as HTMLMetaElement | null
  if (!value) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

function upsertLink(rel: string, href?: string, extra?: Record<string, string>) {
  if (!href) return
  const id = extra?.hreflang ? `link-${rel}-${extra.hreflang}` : `link-${rel}`
  let el = document.getElementById(id) as HTMLLinkElement | null
  if (!el) {
    el = document.createElement('link')
    el.id = id
    el.rel = rel
    document.head.appendChild(el)
  }
  el.href = href
  if (extra) {
    for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v)
  }
}

function upsertJsonLd(id: string, data: unknown) {
  let el = document.getElementById(id) as HTMLScriptElement | null
  if (!el) {
    el = document.createElement('script')
    el.id = id
    el.type = 'application/ld+json'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(data)
}

export function SeoHead() {
  const { snapshot } = useCms()
  const location = useLocation()

  useEffect(() => {
    if (!snapshot) return
    const seo = snapshot.seo || {}
    const geo = snapshot.geo || {}
    const images = snapshot.images || {}
    const pathname = location.pathname || '/'
    const origin = window.location.origin
    const bound = placesBoundTo(geo, pathname)
    const pageUrl =
      pathname !== '/' && bound.length
        ? `${origin}${pathname}`
        : seo.canonical || `${origin}/`

    for (const row of buildMetaTags(snapshot, { pathname, pageUrl })) {
      upsertMeta(row.attr, row.key, row.content)
    }
    const ogImage = images[seo.ogImageKey || 'og']?.url
    if (ogImage) upsertMeta('property', 'og:image', ogImage)
    upsertLink('canonical', pageUrl)

    const langs = String(geo.hreflang || '')
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean)
    for (const lang of langs) {
      upsertLink('alternate', pageUrl, { hreflang: lang })
    }

    const icon = images.favicon?.url
    if (icon) {
      const link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null
      if (link) link.href = icon
    }

    upsertJsonLd('cms-geo-jsonld', buildJsonLd(snapshot, { pathname }))

    if (seo.jsonLd) {
      try {
        upsertJsonLd('cms-custom-jsonld', JSON.parse(seo.jsonLd))
      } catch {
        upsertJsonLd('cms-custom-jsonld', { note: seo.jsonLd })
      }
    }
  }, [snapshot, location.pathname])

  return null
}
