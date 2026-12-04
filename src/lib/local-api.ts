import { bag, products } from '../content'
import type { ApiResult } from './api'
import { PROMOS, resolve, totals, type Line } from './pricing'

// The shop also runs without a Worker (for example on GitHub Pages). These
// functions repeat the Worker's checks in the browser so stock, promo codes
// and orders keep working on a purely static build. Nothing is stored.

/** Seed stock levels per product. 0 = sold out, below 6 = "only N left". */
export const SEED_STOCK: Record<string, number> = Object.fromEntries(products.map((p) => [p.slug, 40]))
SEED_STOCK['sanguinelle'] = 4
SEED_STOCK['caponata'] = 0
SEED_STOCK['gelsi-neri'] = 5

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
type Body = Record<string, unknown>
const asBody = (value: unknown): Body => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Body) : {})
const str = (b: Body, key: string, max = 200) => (typeof b[key] === 'string' ? (b[key] as string).trim().slice(0, max) : '')

export function localStock(): Record<string, number> {
  return { ...SEED_STOCK }
}

export function localPromo(body: unknown): ApiResult<{ code: string }> {
  const code = str(asBody(body), 'code', 40).toUpperCase()
  if (!code) return { ok: false, error: 'Enter a code.' }
  const promo = PROMOS[code]
  if (!promo) return { ok: false, error: 'That code is not valid.' }
  return { ok: true, data: { code, ...promo } }
}

export function localOrder(body: unknown): ApiResult<{ reference: string; total: number }> {
  const b = asBody(body)
  const contact = asBody(b.contact)
  const fields: Record<string, string> = {}
  if (str(contact, 'name').length < 2) fields.name = 'Tell us your name.'
  if (!EMAIL.test(str(contact, 'email'))) fields.email = 'Enter a valid email address.'
  const shipping = str(b, 'shipping')
  const pickup = shipping === 'pickup'
  if (!pickup && str(contact, 'address').length < 4) fields.address = 'Enter a street address.'
  if (!pickup && str(contact, 'city').length < 2) fields.city = 'Enter a town or city.'
  if (!pickup && !/^[A-Za-z0-9 -]{3,10}$/.test(str(contact, 'postcode'))) fields.postcode = 'Enter a valid postcode.'
  if (!bag.countries.includes(str(contact, 'country'))) fields.country = 'Choose a country we ship to.'
  if (!bag.shippingOptions.some((o) => o.id === shipping)) fields.shipping = 'Choose a delivery option.'

  const raw = Array.isArray(b.items) ? b.items : []
  const lines: Line[] = raw
    .filter((l): l is Line => !!l && typeof l === 'object' && typeof (l as Line).slug === 'string' && typeof (l as Line).size === 'string' && typeof (l as Line).qty === 'number')
    .slice(0, 40)
  const items = resolve(lines)
  if (!items.length) return { ok: false, error: 'Your bag is empty.' }
  const soldOut = items.find((i) => (SEED_STOCK[i.slug] ?? 0) < i.qty)
  if (soldOut) return { ok: false, error: `Sorry, ${soldOut.product.name} is ${SEED_STOCK[soldOut.slug] ? `down to ${SEED_STOCK[soldOut.slug]}` : 'sold out'}.` }
  if (Object.keys(fields).length) return { ok: false, error: 'Check the highlighted fields.', fields }

  const promo = str(b, 'promo', 40).toUpperCase() || null
  const t = totals(lines, shipping, promo && PROMOS[promo] ? promo : null)
  const reference = `CF-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  return { ok: true, data: { reference, total: t.total } }
}

export function localSubscribe(body: unknown): ApiResult {
  const email = str(asBody(body), 'email')
  if (!EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address.' }
  return { ok: true, data: { ok: true } }
}
