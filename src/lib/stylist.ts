import { harmony, isNeutral } from './colour'
import { daysBetween, fromKey } from './dates'
import { slotOf, type Entry, type Item, type Occasion, type Season, type Slot } from './types'

export interface Conditions { date: string; temperature: number; rain: boolean; occasion: Occasion; southern?: boolean }
export interface Parts { warmth: number; colour: number; fresh: number; rain: number }
export interface Look { items: Item[]; score: number; parts: Parts; reasons: string[] }

export interface WearStats { count: number; last?: string }

/** Wear counts come from the calendar, so there is one record of the truth. */
export function wearStats(items: Item[], entries: Entry[]): Map<string, WearStats> {
  const stats = new Map<string, WearStats>(items.map((i) => [i.id, { count: i.priorWears }]))
  for (const e of entries) {
    if (!e.worn) continue
    for (const id of e.itemIds) {
      const s = stats.get(id)
      if (!s) continue
      s.count++
      if (!s.last || e.date > s.last) s.last = e.date
    }
  }
  return stats
}

export function seasonOf(date: string, southern = false): Season {
  const order: Season[] = ['Winter', 'Spring', 'Summer', 'Autumn']
  const quarter = Math.floor(((fromKey(date).getMonth() + 1) % 12) / 3)
  return order[(quarter + (southern ? 2 : 0)) % 4]
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))

/** Total warmth to wear at a temperature: about 3 on a hot day, 13 in deep cold. */
export const warmthNeeded = (celsius: number) => clamp(3 + (25 - celsius) * 0.3, 2.5, 13)

/** Shoes and bags do little for warmth. A dress does the work of two pieces. */
export const warmthOf = (items: Item[]) =>
  items.reduce((sum, i) => {
    const slot = slotOf(i)
    if (slot === 'dress') return sum + i.warmth * 2
    if (slot === 'shoes' || i.kind === 'bag') return sum
    return sum + i.warmth
  }, 0)

export function colourScore(items: Item[]): number {
  let total = 0, pairs = 0
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) { total += harmony(items[i].colour, items[j].colour); pairs++ }
  const loud = items.filter((i) => !isNeutral(i.colour)).length
  const patterned = items.filter((i) => i.pattern !== 'Solid').length
  return clamp((pairs ? total / pairs : 1) - Math.max(0, loud - 2) * 0.12 - Math.max(0, patterned - 1) * 0.2)
}

/** 0 if everything was worn today, 1 once everything has rested two weeks. */
function freshness(items: Item[], stats: Map<string, WearStats>, date: string) {
  const each = items.map((i) => {
    const last = stats.get(i.id)?.last
    return last ? clamp(Math.abs(daysBetween(last, date)) / 14) : 1
  })
  return each.reduce((a, b) => a + b, 0) / each.length
}

const WEIGHTS = { warmth: 0.4, colour: 0.3, fresh: 0.2, rain: 0.1 }
const PER_SLOT = 12

function explain(items: Item[], parts: Parts, c: Conditions, stats: Map<string, WearStats>): string[] {
  const reasons: string[] = []
  const gap = warmthOf(items) - warmthNeeded(c.temperature)
  const t = `${Math.round(c.temperature)}°`
  if (Math.abs(gap) <= 1.5) reasons.push(`Right for ${t}`)
  else if (gap < 0) reasons.push(`A little light for ${t}, so add a layer if you have one`)
  else reasons.push(`On the warm side for ${t}`)

  if (c.rain) {
    const dry = items.find((i) => i.rainproof)
    reasons.push(dry ? `${dry.name} can take the rain` : 'Nothing here is rainproof, so bring an umbrella')
  }

  const loud = items.filter((i) => !isNeutral(i.colour))
  if (loud.length === 0) reasons.push('All neutrals, so everything goes')
  else if (loud.length === 1) reasons.push(`${loud[0].name} brings the colour`)
  else if (parts.colour > 0.7) reasons.push('Colours that sit well together')

  const rested = items
    .map((i) => ({ i, last: stats.get(i.id)?.last }))
    .sort((a, b) => (a.last ?? '').localeCompare(b.last ?? ''))[0]
  if (!rested.last) reasons.push(`First recorded wear for ${rested.i.name}`)
  else {
    const days = daysBetween(rested.last, c.date)
    if (days >= 14) reasons.push(`${rested.i.name} has waited ${days} days`)
  }
  return reasons
}

/**
 * Rank outfits for the day. Every top and bottom pairing (and every dress) is
 * tried with every layer and shoe, scored, then the list is spread out so that
 * asking for another look really gives a different one.
 */
export function suggest(items: Item[], entries: Entry[], c: Conditions, limit = 8): Look[] {
  const stats = wearStats(items, entries)
  const need = warmthNeeded(c.temperature)
  const season = seasonOf(c.date, c.southern)
  const outOfSeason = (i: Item) => i.seasons.length > 0 && !i.seasons.includes(season)
  const suits = (i: Item) => i.occasions.includes(c.occasion)
  // Only relax the occasion when nothing in the closet can make a look for it.
  const slotSuits = (s: Slot) => items.some((i) => slotOf(i) === s && suits(i))
  const strict = slotSuits('dress') || (slotSuits('top') && slotSuits('bottom'))

  const pool = (slot: Slot): Item[] => {
    const all = items.filter((i) => slotOf(i) === slot)
    const fits = all.filter(suits)
    const target = slot === 'outer' ? need - 5 : slot === 'dress' ? need / 2 : need / 3
    return (fits.length || slot === 'outer' || (strict && slot !== 'shoes') ? fits : all)
      .map((i) => ({ i, s: freshness([i], stats, c.date) * 2 - Math.abs(i.warmth - target) - (outOfSeason(i) ? 2 : 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, PER_SLOT)
      .map((x) => x.i)
  }

  const bases: Item[][] = [
    ...pool('top').flatMap((t) => pool('bottom').map((b) => [t, b])),
    ...pool('dress').map((d) => [d]),
  ]
  const layers: (Item | null)[] = [null, ...pool('outer')]
  const shoes = pool('shoes')
  const extras = pool('accessory')

  const score = (look: Item[]) => {
    const parts: Parts = {
      warmth: clamp(1 - Math.abs(warmthOf(look) - need) / 6),
      colour: colourScore(look),
      fresh: freshness(look, stats, c.date),
      rain: !c.rain || look.some((i) => i.rainproof) ? 1 : 0,
    }
    const total = (Object.keys(WEIGHTS) as (keyof Parts)[]).reduce((s, k) => s + WEIGHTS[k] * parts[k], 0)
      - 0.15 * (look.filter(outOfSeason).length / look.length)
    return { parts, total }
  }

  let looks = bases.flatMap((base) =>
    layers.flatMap((layer) =>
      (shoes.length ? shoes : [null]).map((shoe) => {
        const set = [...base, layer, shoe].filter((x): x is Item => !!x)
        return { items: set, ...score(set) }
      }),
    ),
  )
  looks = looks.sort((a, b) => b.total - a.total).slice(0, 400)

  // Pick one at a time, marking down looks that reuse pieces already shown.
  const seen = new Map<string, number>()
  const picked: Look[] = []
  while (picked.length < limit && looks.length) {
    let best = 0, bestValue = -Infinity
    looks.forEach((l, i) => {
      const reuse = l.items.reduce((s, it) => s + (seen.get(it.id) ?? 0), 0) / l.items.length
      const value = l.total - reuse * 0.15
      if (value > bestValue) { best = i; bestValue = value }
    })
    const [chosen] = looks.splice(best, 1)
    // One accessory, and a scarf only when it is cold enough to want it.
    const extra = extras
      .filter((e) => e.kind !== 'scarf' || c.temperature < 8)
      .map((e) => ({ e, s: score([...chosen.items, e]).total - (seen.get(e.id) ?? 0) * 0.02 }))
      .sort((a, b) => b.s - a.s)[0]?.e
    const full = extra ? [...chosen.items, extra] : chosen.items
    const final = score(full)
    full.forEach((i) => seen.set(i.id, (seen.get(i.id) ?? 0) + 1))
    picked.push({ items: full, score: final.total, parts: final.parts, reasons: explain(full, final.parts, c, stats) })
  }
  return picked
}

/** What to say when no look can be built yet. */
export function missingFor(items: Item[]): string | null {
  const has = (s: Slot) => items.some((i) => slotOf(i) === s)
  if (has('dress') || (has('top') && has('bottom'))) return null
  if (has('top')) return 'Add something to wear on the bottom, or a dress, to get your first look.'
  if (has('bottom')) return 'Add a top to get your first look.'
  return 'Add a top and a bottom, or a dress, to get your first look.'
}

/** Everything needed for the looks planned between two dates, each piece once. */
export function packingList(entries: Entry[], items: Item[], from: string, to: string) {
  const uses = new Map<string, number>()
  for (const e of entries)
    if (e.date >= from && e.date <= to) for (const id of e.itemIds) uses.set(id, (uses.get(id) ?? 0) + 1)
  return items.filter((i) => uses.has(i.id)).map((item) => ({ item, days: uses.get(item.id)! }))
}

export const costPerWear = (item: Item, count: number) =>
  item.price === undefined ? undefined : item.price / Math.max(1, count)
