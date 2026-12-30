import Dexie, { type EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { today } from './dates'
import { sampleCloset } from './sample'
import { getForecast, type Forecast } from './weather'
import { KINDS, type Entry, type Item, type Outfit, type Settings } from './types'

export const db = new Dexie('hemline') as Dexie & {
  items: EntityTable<Item, 'id'>
  outfits: EntityTable<Outfit, 'id'>
  entries: EntityTable<Entry, 'id'>
  settings: EntityTable<Settings, 'id'>
}
db.version(1).stores({ items: 'id', outfits: 'id', entries: 'id, date', settings: 'id' })

// Version 2 softened the sample clothes, so refresh any already loaded.
db.version(2).stores({}).upgrade(async (tx) => {
  const fresh = new Map(sampleCloset(today()).items.map((i) => [i.id, i]))
  await tx.table('items').filter((i: Item) => !!i.sample).modify((i: Item) => {
    const f = fresh.get(i.id)
    if (f) { i.name = f.name; i.colour = f.colour }
  })
})

export const DEFAULTS: Settings = { id: 'settings', manualTemperature: 12, rain: false }

export interface Closet { items: Item[]; outfits: Outfit[]; entries: Entry[]; settings: Settings }

/** Everything on this device, refreshed whenever any of it changes. */
export const useCloset = (): Closet | undefined =>
  useLiveQuery(async () => {
    const [items, outfits, entries, settings] = await Promise.all([
      db.items.toArray(), db.outfits.toArray(), db.entries.toArray(), db.settings.get('settings'),
    ])
    return { items, outfits, entries, settings: { ...DEFAULTS, ...settings } }
  })

export function useForecast(settings?: Settings) {
  const [state, set] = useState<{ forecast: Forecast; failed: boolean }>({ forecast: {}, failed: false })
  const place = settings?.place
  useEffect(() => {
    let live = true
    if (!place) set({ forecast: {}, failed: false })
    else
      getForecast(place).then(
        (forecast) => live && set({ forecast, failed: false }),
        () => live && set({ forecast: {}, failed: true }),
      )
    return () => { live = false }
  }, [place?.latitude, place?.longitude])
  return state
}

export const saveSettings = async (patch: Partial<Settings>) =>
  db.settings.put({ ...DEFAULTS, ...(await db.settings.get('settings')), ...patch })

export const newId = () => crypto.randomUUID()

/** One look per day: saving a new one replaces the old. */
export const setLook = (date: string, itemIds: string[], worn: boolean) =>
  db.transaction('rw', db.entries, async () => {
    await db.entries.where('date').equals(date).delete()
    await db.entries.add({ id: newId(), date, itemIds, worn })
  })

export const saveOutfit = (name: string, itemIds: string[]) =>
  db.outfits.add({ id: newId(), name, itemIds, createdOn: today() })

/** Deleting a piece also takes it out of outfits and the calendar. */
export const deleteItem = (id: string) =>
  db.transaction('rw', db.items, db.outfits, db.entries, async () => {
    await db.items.delete(id)
    for (const table of [db.outfits, db.entries] as const) {
      const rows = await (table as typeof db.entries).filter((r) => r.itemIds.includes(id)).toArray()
      for (const r of rows) {
        const itemIds = r.itemIds.filter((x) => x !== id)
        if (itemIds.length) await (table as typeof db.entries).update(r.id, { itemIds })
        else await (table as typeof db.entries).delete(r.id)
      }
    }
  })

export const loadSample = () =>
  db.transaction('rw', db.items, db.outfits, db.entries, async () => {
    const s = sampleCloset(today())
    await db.items.bulkPut(s.items)
    await db.outfits.bulkPut(s.outfits)
    await db.entries.bulkPut(s.entries)
  })

export const removeSample = async () => {
  const ids = (await db.items.filter((i) => !!i.sample).toArray()).map((i) => i.id)
  await db.outfits.filter((o) => !!o.sample).delete()
  await db.entries.filter((e) => !!e.sample).delete()
  for (const id of ids) await deleteItem(id)
}

export async function exportBackup() {
  const [items, outfits, entries] = await Promise.all([db.items.toArray(), db.outfits.toArray(), db.entries.toArray()])
  return JSON.stringify({ app: 'hemline', version: 1, items, outfits, entries })
}

export async function importBackup(text: string) {
  let data: { app?: string; items?: Item[]; outfits?: Outfit[]; entries?: Entry[] }
  try { data = JSON.parse(text) } catch { throw new Error('That file is not a Hemline backup.') }
  if (data?.app !== 'hemline' || !Array.isArray(data.items) || !Array.isArray(data.outfits) || !Array.isArray(data.entries)
    || !data.items.every((i) => i.id && i.kind in KINDS && /^#[0-9a-f]{6}$/i.test(i.colour) && (!i.photo || i.photo.startsWith('data:image/'))))
    throw new Error('That file is not a Hemline backup.')
  const { items, outfits, entries } = data as Closet
  await db.transaction('rw', db.items, db.outfits, db.entries, async () => {
    await Promise.all([db.items.clear(), db.outfits.clear(), db.entries.clear()])
    await db.items.bulkPut(items)
    await db.outfits.bulkPut(outfits)
    await db.entries.bulkPut(entries)
  })
  return items.length
}
