export const PLACE_TYPES = [
  { value: 'hq', label: '总部办公' },
  { value: 'warehouse', label: '仓储中心' },
  { value: 'showroom', label: '展厅' },
  { value: 'service', label: '服务网点' },
] as const

export type PlaceType = (typeof PLACE_TYPES)[number]['value']

export type GeoPlace = {
  id?: string
  name?: string
  type?: PlaceType | string
  address?: string
  postalCode?: string
  lat?: string
  lng?: string
  serviceArea?: string
  hours?: string
  weekdayHours?: string
  weekendHours?: string
  serviceHours?: string
  phone?: string
  role?: string
  scale?: string
  summary?: string
  geoTags?: string[]
  enabled?: boolean
  pagePaths?: string[]
}

export type GeoState = {
  country?: string
  region?: string
  city?: string
  postalCode?: string
  address?: string
  lat?: string
  lng?: string
  serviceArea?: string
  hreflang?: string
  aiEntity?: string
  aiSummary?: string
  aiFacts?: string
  sameAs?: string
  legalName?: string
  creditCode?: string
  founded?: string
  legalPerson?: string
  businessPhone?: string
  servicePhone?: string
  email?: string
  strengths?: string
  brandLine?: string
  cases?: string
  faq?: string
  tags?: string[]
  geoTags?: string[]
  relatedPaths?: string[]
  places?: GeoPlace[]
}

type GeoDraft = {
  site?: { name?: string; nameEn?: string; domain?: string }
  seo?: Record<string, string>
  geo?: GeoState
  content?: {
    extraPages?: { id?: string; path?: string; zh?: string; title?: string; en?: string }[]
    copy?: {
      zh?: {
        business?: {
          items?: readonly { id?: string; name?: string; to?: string }[]
        }
      }
    }
  }
}

const PLACE_SCHEMA_TYPE: Record<string, string> = {
  hq: 'LocalBusiness',
  warehouse: 'Warehouse',
  showroom: 'LocalBusiness',
  service: 'LocalBusiness',
}

export function placeTypeLabel(type?: string) {
  return PLACE_TYPES.find((row) => row.value === type)?.label || '服务网点'
}

function isWarehouse(place?: GeoPlace) {
  return place?.type === 'warehouse'
}

function text(value?: string | number | null) {
  return String(value || '').trim()
}

function lines(value?: string) {
  return String(value || '')
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function isOn(place?: GeoPlace) {
  return Boolean(place) && place?.enabled !== false
}

export function enabledPlaces(geo?: GeoState) {
  return (geo?.places || []).filter((place) => place && (place.name || place.address || place.lat) && isOn(place))
}

export function normalizePath(path?: string) {
  let value = String(path || '').trim()
  if (!value) return ''
  if (!value.startsWith('/')) value = `/${value}`
  if (value.length > 1) value = value.replace(/\/+$/, '')
  return value
}

export function pagePathsOf(place?: GeoPlace) {
  return (Array.isArray(place?.pagePaths) ? place.pagePaths : []).map(normalizePath).filter(Boolean)
}

function relatedPathsOf(geo?: GeoState) {
  return (Array.isArray(geo?.relatedPaths) ? geo.relatedPaths : []).map(normalizePath).filter(Boolean)
}

function geoTagsOf(value?: string[]) {
  return (Array.isArray(value) ? value : []).map((tag) => String(tag || '').trim()).filter(Boolean)
}

function unique(list: string[]) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list) {
    if (!item || seen.has(item)) continue
    seen.add(item)
    out.push(item)
  }
  return out
}

export function placesBoundTo(geo?: GeoState, pathname?: string) {
  const path = normalizePath(pathname)
  const rows = enabledPlaces(geo)
  if (!path || path === '/') return rows
  return rows.filter((place) => pagePathsOf(place).includes(path))
}

export function primaryPlace(geo?: GeoState) {
  const rows = enabledPlaces(geo)
  return rows.find((place) => place.type === 'hq') || rows[0] || null
}

function compact<T>(value: T): T | undefined {
  if (value == null || value === '') return undefined
  if (Array.isArray(value)) {
    const next = value.map((item) => compact(item)).filter((item) => item !== undefined)
    return (next.length ? next : undefined) as T | undefined
  }
  if (typeof value === 'object') {
    const next: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const packed = compact(item)
      if (packed !== undefined) next[key] = packed
    }
    return (Object.keys(next).length ? next : undefined) as T | undefined
  }
  return value
}

function originOf(draft: GeoDraft) {
  const canonical = text(draft?.seo?.canonical)
  if (canonical) return canonical.replace(/\/$/, '')
  const domain = text(draft?.site?.domain)
  if (domain) return `https://${domain.replace(/\/$/, '')}`
  return 'https://hangechain.com'
}

function absPage(origin: string, path?: string) {
  const next = normalizePath(path)
  if (!next || next === '/') return `${origin}/`
  return `${origin}${next}`
}

function listBindablePages(draft?: GeoDraft) {
  const seen = new Set<string>()
  const pages: { path: string; label: string }[] = []
  const add = (path?: string, label?: string) => {
    const next = normalizePath(path)
    if (!next || seen.has(next)) return
    seen.add(next)
    pages.push({ path: next, label: label || next })
  }
  add('/', '首页')
  add('/about', '企业简介')
  add('/contact', '联系我们')
  add('/history', '历史')
  add('/business', '业务范畴')
  for (const item of draft?.content?.copy?.zh?.business?.items || []) {
    add(item.to || (item.id ? `/business/${item.id}` : ''), item.name)
  }
  for (const page of draft?.content?.extraPages || []) {
    add(page.path || (page.id ? `/p/${page.id}` : ''), page.zh || page.title)
  }
  return pages
}

function pageLabel(draft: GeoDraft, path: string) {
  return listBindablePages(draft).find((row) => row.path === normalizePath(path))?.label || normalizePath(path)
}

function placeId(origin: string, place: GeoPlace) {
  return `${origin}/#place-${place.id || place.name}`
}

function postalAddress(geo: GeoState, place?: GeoPlace | null) {
  return compact({
    '@type': 'PostalAddress',
    streetAddress: text(place?.address),
    addressLocality: text(geo.city),
    addressRegion: text(geo.region),
    postalCode: text(place?.postalCode),
    addressCountry: text(geo.country) || 'CN',
  })
}

function geoCoordinates(place?: GeoPlace | null, geo?: GeoState) {
  const lat = text(place?.lat || geo?.lat || '')
  const lng = text(place?.lng || geo?.lng || '')
  if (!lat || !lng) return undefined
  return { '@type': 'GeoCoordinates', latitude: lat, longitude: lng }
}

function weekdayHoursOf(place?: GeoPlace) {
  return text(place?.weekdayHours || place?.hours)
}

function hourSpecs(place: GeoPlace) {
  const weekday = weekdayHoursOf(place)
  const weekend = text(place.weekendHours)
  const duty = text(place.serviceHours)
  return compact([
    weekday
      ? {
          '@type': 'OpeningHoursSpecification',
          name: '工作日',
          description: weekday,
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        }
      : undefined,
    weekend
      ? {
          '@type': 'OpeningHoursSpecification',
          name: '周六日',
          description: weekend,
          dayOfWeek: ['Saturday', 'Sunday'],
        }
      : undefined,
    duty ? { '@type': 'OpeningHoursSpecification', name: '售后值班', description: duty } : undefined,
  ])
}

function placeNode(draft: GeoDraft, geo: GeoState, place: GeoPlace, orgId: string) {
  const origin = originOf(draft)
  const paths = pagePathsOf(place)
  const landing = paths[0]
  const warehouse = isWarehouse(place)
  const placeTags = geoTagsOf(place.geoTags)
  const props = [
    text(place.role) ? { '@type': 'PropertyValue', name: '功能定位', value: text(place.role) } : undefined,
    text(place.scale) ? { '@type': 'PropertyValue', name: '仓库规模', value: text(place.scale) } : undefined,
    text(place.weekendHours) ? { '@type': 'PropertyValue', name: '周六日安排', value: text(place.weekendHours) } : undefined,
    text(place.serviceHours) ? { '@type': 'PropertyValue', name: '售后值班时间', value: text(place.serviceHours) } : undefined,
  ]
  return compact({
    '@type': PLACE_SCHEMA_TYPE[place.type || ''] || 'Place',
    '@id': placeId(origin, place),
    name: text(place.name),
    additionalType: placeTypeLabel(place.type),
    description: text(place.summary).slice(0, 100),
    url: landing ? absPage(origin, landing) : origin,
    parentOrganization: { '@id': orgId },
    address: postalAddress(geo, place),
    geo: geoCoordinates(place, geo),
    openingHours: weekdayHoursOf(place),
    openingHoursSpecification: hourSpecs(place),
    telephone: text(place.phone || (warehouse ? '' : geo.businessPhone)),
    areaServed: text(place.serviceArea),
    keywords: placeTags.length ? placeTags.join(', ') : undefined,
    additionalProperty: props,
    mainEntityOfPage: paths.map((path) => ({ '@id': `${absPage(origin, path)}#webpage` })),
  })
}

function webPageNode(draft: GeoDraft, origin: string, path: string, placeRows: GeoPlace[], orgId: string) {
  const url = absPage(origin, path)
  const ids = placeRows.map((place) => ({ '@id': placeId(origin, place) }))
  return compact({
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: pageLabel(draft, path),
    isPartOf: { '@id': orgId },
    about: ids,
    mainEntity: ids.length === 1 ? ids[0] : ids,
  })
}

export function buildJsonLd(draft: GeoDraft, opts: { pathname?: string } = {}) {
  const geo = draft?.geo || {}
  const seo = draft?.seo || {}
  const origin = originOf(draft)
  const orgId = `${origin}/#organization`
  const places = enabledPlaces(geo)
  const sameAs = lines(geo.sameAs)
  const tags = Array.isArray(geo.tags) ? geo.tags.filter(Boolean) : []
  const geoTags = geoTagsOf(geo.geoTags)
  const related = relatedPathsOf(geo)
  const current = normalizePath(opts.pathname)
  const branches = places.filter((place) => place.type !== 'hq')
  const org = compact({
    '@type': 'Organization',
    '@id': orgId,
    name: text(geo.aiEntity || seo.title || draft?.site?.name),
    legalName: text(geo.legalName),
    taxID: text(geo.creditCode),
    foundingDate: text(geo.founded),
    founder: text(geo.legalPerson) ? { '@type': 'Person', name: text(geo.legalPerson) } : undefined,
    description: text(geo.aiSummary || seo.description),
    url: origin,
    email: text(geo.email),
    telephone: text(geo.businessPhone),
    sameAs: unique([...sameAs, ...related.map((path) => absPage(origin, path))]),
    knowsAbout: unique([...tags, ...geoTags]),
    additionalProperty: geoTags.length
      ? { '@type': 'PropertyValue', name: '地域标签', value: geoTags.join('、') }
      : undefined,
    contactPoint: compact([
      text(geo.businessPhone)
        ? { '@type': 'ContactPoint', contactType: 'sales', telephone: text(geo.businessPhone) }
        : undefined,
      text(geo.servicePhone)
        ? { '@type': 'ContactPoint', contactType: 'customer support', telephone: text(geo.servicePhone) }
        : undefined,
    ]),
    location: places.map((place) => ({ '@id': placeId(origin, place) })),
    department: branches.map((place) => ({ '@id': placeId(origin, place) })),
    hasPart: related.map((path) => ({ '@id': `${absPage(origin, path)}#webpage` })),
  })
  const boundPaths =
    current && current !== '/'
      ? placesBoundTo(geo, current).length
        ? [current]
        : []
      : unique([...places.flatMap((place) => pagePathsOf(place)), ...related])
  const pages = boundPaths.map((path) =>
    webPageNode(
      draft,
      origin,
      path,
      places.filter((place) => pagePathsOf(place).includes(path)),
      orgId,
    ),
  )
  return {
    '@context': 'https://schema.org',
    '@graph': [org, ...places.map((place) => placeNode(draft, geo, place, orgId)), ...pages].filter(Boolean),
  }
}

export function buildMetaTags(draft: GeoDraft, opts: { pathname?: string; pageUrl?: string } = {}) {
  const geo = draft?.geo || {}
  const seo = draft?.seo || {}
  const bound = placesBoundTo(geo, opts.pathname)
  const primary = (opts.pathname && normalizePath(opts.pathname) !== '/' && bound[0]) || primaryPlace(geo)
  const lat = text(primary?.lat || geo.lat)
  const lng = text(primary?.lng || geo.lng)
  const region = [geo.country, geo.region].filter(Boolean).join('-')
  const pageUrl = text(opts.pageUrl || seo.canonical)
  return [
    { attr: 'name' as const, key: 'description', content: text(seo.description) },
    { attr: 'name' as const, key: 'keywords', content: text(seo.keywords) },
    { attr: 'name' as const, key: 'robots', content: text(seo.robots) },
    { attr: 'name' as const, key: 'geo.region', content: region },
    { attr: 'name' as const, key: 'geo.placename', content: text(primary?.name || geo.city) },
    { attr: 'name' as const, key: 'geo.position', content: lat && lng ? `${lat};${lng}` : '' },
    { attr: 'name' as const, key: 'ICBM', content: lat && lng ? `${lat}, ${lng}` : '' },
    { attr: 'property' as const, key: 'og:title', content: text(seo.ogTitle || seo.title) },
    { attr: 'property' as const, key: 'og:description', content: text(seo.ogDescription || seo.description) },
    { attr: 'property' as const, key: 'og:url', content: pageUrl },
  ].filter((row) => row.content)
}
