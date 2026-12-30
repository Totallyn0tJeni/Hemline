import { describe, expect, it } from 'vitest'
import { coverFor, distance, familyOf, harmony, isNeutral } from './colour'
import { addDays, daysBetween, monthGrid } from './dates'
import { blobToDataUrl, clearedShare, cutOut, dataUrlToBlob, mainColour, visibleBounds } from './photo'
import { sampleCloset } from './sample'
import { missingFor, packingList, seasonOf, suggest, warmthOf, wearStats } from './stylist'
import { slotOf } from './types'

const now = '2026-12-25'
const { items, entries } = sampleCloset(now)
const base = { date: now, temperature: 10, rain: false, occasion: 'Everyday' as const }

describe('stylist', () => {
  it('always builds a complete, wearable look', () => {
    for (const temperature of [-20, 0, 12, 24, 35])
      for (const occasion of ['Everyday', 'Work', 'Evening', 'Festive', 'Active'] as const)
        for (const look of suggest(items, entries, { ...base, temperature, occasion })) {
          const slots = look.items.map(slotOf)
          expect(new Set(slots).size).toBe(slots.length)
          expect(slots.includes('dress') !== (slots.includes('top') && slots.includes('bottom'))).toBe(true)
          expect(slots).toContain('shoes')
        }
  })
  it('dresses warmer in the cold than in the heat', () => {
    const cold = suggest(items, entries, { ...base, temperature: -10 })[0]
    const hot = suggest(items, entries, { ...base, temperature: 30 })[0]
    expect(warmthOf(cold.items)).toBeGreaterThan(warmthOf(hot.items) + 5)
    expect(cold.items.some((i) => slotOf(i) === 'outer')).toBe(true)
    expect(hot.items.some((i) => slotOf(i) === 'outer')).toBe(false)
  })
  it('reaches for something rainproof when it rains', () => {
    expect(suggest(items, entries, { ...base, rain: true })[0].items.some((i) => i.rainproof)).toBe(true)
  })
  it('gives a different look each time', () => {
    const keys = suggest(items, entries, base).map((l) => l.items.map((i) => i.id).sort().join())
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('rests what was just worn', () => {
    const top = suggest(items, [], base)[0].items.find((i) => slotOf(i) === 'top')!
    const worn = [{ id: 'x', date: now, itemIds: [top.id], worn: true }]
    expect(suggest(items, worn, base)[0].items.map((i) => i.id)).not.toContain(top.id)
  })
  it('keeps to the occasion and the season when it can', () => {
    for (const look of suggest(items, entries, base)) {
      expect(look.items.every((i) => i.occasions.includes('Everyday'))).toBe(true)
    }
    expect(suggest(items, [], base)[0].items.every((i) => i.seasons.includes('Winter'))).toBe(true)
    expect([seasonOf('2026-12-25'), seasonOf('2026-04-01'), seasonOf('2026-12-25', true)]).toEqual(['Winter', 'Spring', 'Summer'])
  })
  it('stays quick with a big closet', () => {
    const big = Array.from({ length: 25 }, (_, n) => items.map((i) => ({ ...i, id: `${i.id}-${n}` }))).flat()
    const start = performance.now()
    suggest(big, [], base)
    expect(performance.now() - start).toBeLessThan(1500)
  })
  it('says what is missing', () => {
    expect(missingFor([])).toMatch(/top and a bottom/)
    expect(suggest([], [], base)).toEqual([])
    expect(missingFor(items)).toBeNull()
  })
  it('counts only worn days, and packs each piece once', () => {
    const stats = wearStats(items, entries)
    expect(stats.get('sample-boot')).toEqual({ count: 46, last: addDays(now, -9) })
    const list = packingList(entries, items, now, addDays(now, 5))
    expect(list).toHaveLength(8)
  })
})

describe('colour', () => {
  it('knows neutrals, families and clashes', () => {
    expect(isNeutral('#ffffff')).toBe(true)
    expect(isNeutral('#48648c')).toBe(true)
    expect(isNeutral('#b98d5e')).toBe(true)
    expect(isNeutral('#e39a1c')).toBe(false)
    expect(isNeutral('#c93a2b')).toBe(false)
    expect(familyOf('#c93a2b')).toBe('Red')
    expect(familyOf('#0f6b52')).toBe('Green')
    expect(familyOf('#2547b8')).toBe('Blue')
    expect(familyOf('#e58fa6')).toBe('Pink')
    expect(familyOf('#b98d5e')).toBe('Brown and tan')
    expect(harmony('#c93a2b', '#ffffff')).toBeGreaterThan(harmony('#c93a2b', '#0f9b32'))
  })
  it('keeps clothes visible on the cover', () => {
    for (const i of items) expect(distance(coverFor([i.colour]), i.colour)).toBeGreaterThan(0.1)
  })
})

describe('dates', () => {
  it('crosses daylight saving and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    expect(monthGrid(2026, 11).filter(Boolean)).toHaveLength(31)
  })
})

describe('photo', () => {
  const picture = (w: number, h: number, colour: (x: number, y: number) => number[]) => {
    const px = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([...colour(x, y), 255], (y * w + x) * 4)
    return px
  }
  it('cuts out the garment, keeps details that match the wall, and reads its colour', () => {
    const inside = (x: number, y: number) => x >= 10 && x < 30 && y >= 10 && y < 30
    const button = (x: number, y: number) => x === 20 && y === 20
    const px = picture(40, 40, (x, y) => (inside(x, y) && !button(x, y) ? [200, 40, 40] : [250, 250, 250]))
    expect(cutOut(px, 40, 40)).toBeCloseTo(0.75, 2)
    expect(px[(20 * 40 + 20) * 4 + 3]).toBe(255)
    expect(px[3]).toBe(0)
    expect(mainColour(px)).toBe('#c82828')
    expect(visibleBounds(px, 40, 40)).toEqual({ x: 10, y: 10, w: 20, h: 20 })
  })
  it('leaves a picture alone when there is nothing to separate', () => {
    const px = picture(20, 20, () => [90, 90, 90])
    expect(cutOut(px, 20, 20)).toBe(0)
    expect(px[3]).toBe(255)
  })
  it('counts how much of a picture is see-through', () => {
    const px = picture(10, 10, () => [0, 0, 0])
    for (let p = 0; p < 25; p++) px[p * 4 + 3] = 0
    expect(clearedShare(px)).toBeCloseTo(0.25, 5)
  })
  it('turns stored photo text into a file and back without changing it', async () => {
    const url = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    const blob = dataUrlToBlob(url)
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBe(70)
    expect(await blobToDataUrl(blob)).toBe(url)
  })
})
