import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

describe('upgrade from version 2', () => {
  it('turns saved text photos into files, keeps everything else, and backs up and restores', async () => {
    const old = new Dexie('hemline')
    old.version(2).stores({ items: 'id', outfits: 'id', entries: 'id, date', settings: 'id' })
    await old.open()
    await old.table('items').bulkPut([
      { id: 'a', name: 'Brick sweater', kind: 'sweater', colour: '#884433', pattern: 'Solid', warmth: 4, rainproof: false, occasions: ['Everyday'], seasons: ['Winter'], priorWears: 0, addedOn: '2026-12-25', photo: png },
      { id: 'b', name: 'Jeans', kind: 'jeans', colour: '#223355', pattern: 'Solid', warmth: 2, rainproof: false, occasions: ['Everyday'], seasons: ['Winter'], priorWears: 0, addedOn: '2026-12-25' },
    ])
    await old.table('outfits').put({ id: 'o', name: 'Look', itemIds: ['a', 'b'], createdOn: '2026-12-25' })
    old.close()

    const { db, exportBackup, importBackup } = await import('./store')
    await db.open()
    expect(db.verno).toBe(3)
    const a = await db.items.get('a')
    expect(a!.photo).toBeInstanceOf(Blob)
    expect(a!.photo!.type).toBe('image/png')
    expect(a!.photo!.size).toBe(70)
    expect((await db.items.get('b'))!.photo).toBeUndefined()
    expect((await db.outfits.get('o'))!.itemIds).toEqual(['a', 'b'])

    const backup = await exportBackup()
    expect(JSON.parse(backup).items.find((i: { id: string }) => i.id === 'a').photo).toBe(png)
    await db.items.clear()
    expect(await importBackup(backup)).toBe(2)
    const back = await db.items.get('a')
    expect(back!.photo).toBeInstanceOf(Blob)
    expect(back!.photo!.size).toBe(70)
  })
})
