import { addDays } from './dates'
import { KINDS, type Entry, type Item, type Kind, type Occasion, type Outfit, type Pattern, type Season } from './types'

const E: Occasion = 'Everyday', W: Occasion = 'Work', V: Occasion = 'Evening', F: Occasion = 'Festive', A: Occasion = 'Active'
const Sp: Season = 'Spring', Su: Season = 'Summer', Au: Season = 'Autumn', Wi: Season = 'Winter'
const all = [Sp, Su, Au, Wi]

type Row = [string, string, Kind, string, Occasion[], Season[], number, number, Partial<Item>?]
const rows: Row[] = [
  ['tee', 'White t-shirt', 'tshirt', '#f7f7f4', [E, A], all, 25, 30],
  ['navytee', 'Striped t-shirt', 'tshirt', '#2b3a5c', [E], [Sp, Su, Au], 34, 12, { pattern: 'Striped' as Pattern }],
  ['blueshirt', 'Pale blue shirt', 'shirt', '#b7cfe8', [E, W], all, 60, 14],
  ['silk', 'Forest silk shirt', 'shirt', '#3d5c50', [W, V], all, 95, 3],
  ['redknit', 'Brick sweater', 'sweater', '#94504a', [E, W], [Au, Wi], 88, 9],
  ['greyknit', 'Grey lambswool sweater', 'sweater', '#a5a7a9', [E, W], [Au, Wi], 110, 22],
  ['kurta', 'Ochre kurta', 'kurta', '#b8935a', [F, V], all, 75, 2],
  ['jeans', 'Straight blue jeans', 'jeans', '#48648c', [E], all, 98, 60],
  ['blackjeans', 'Black jeans', 'jeans', '#26262a', [E, V, F], all, 90, 41],
  ['wide', 'Wide camel trousers', 'trousers', '#b98d5e', [E, W], [Sp, Au, Wi], 120, 7],
  ['greytrouser', 'Charcoal trousers', 'trousers', '#4a4c51', [W, V, F], all, 105, 18],
  ['skirt', 'Pleated plum skirt', 'skirt', '#5e4054', [E, V, F], [Sp, Au], 70, 4],
  ['shorts', 'Running shorts', 'shorts', '#33363d', [A], [Sp, Su], 38, 25],
  ['dress', 'Navy slip dress', 'dress', '#36435e', [V, F], [Sp, Su], 140, 3],
  ['blazer', 'Checked blazer', 'blazer', '#8c8276', [W, V], [Sp, Au, Wi], 180, 11, { pattern: 'Checked' as Pattern }],
  ['coat', 'Long wool coat', 'coat', '#c2a27c', [E, W, V, F], [Au, Wi], 320, 35],
  ['bomber', 'Olive rain jacket', 'jacket', '#5c6440', [E, A], all, 130, 28, { rainproof: true }],
  ['sneaker', 'White sneakers', 'sneakers', '#f2f2ef', [E, A, W], all, 110, 80],
  ['loafer', 'Oxblood loafers', 'loafers', '#5a1f24', [E, W, V, F], [Sp, Su, Au], 145, 26],
  ['boot', 'Black ankle boots', 'boots', '#232326', [E, W, V, F], [Au, Wi], 190, 44, { rainproof: true }],
  ['bag', 'Tan leather bag', 'bag', '#a9825c', [E, W, V, F], all, 160, 33],
  ['scarf', 'Dusty pink scarf', 'scarf', '#c6a0a3', [E, W, V], [Wi, Au], 45, 10],
]

/** A ready-made closet so the app can be tried before any photos are taken. */
export function sampleCloset(now: string): { items: Item[]; outfits: Outfit[]; entries: Entry[] } {
  const id = (k: string) => `sample-${k}`
  const items = rows.map(([key, name, kind, colour, occasions, seasons, price, priorWears, extra]): Item => ({
    id: id(key), name, kind, colour, occasions, seasons, price, priorWears,
    pattern: 'Solid', warmth: KINDS[kind].warmth, rainproof: false, addedOn: addDays(now, -120), sample: true, ...extra,
  }))
  const outfits = ([
    ['Library day', ['greyknit', 'jeans', 'sneaker', 'bag']],
    ['Interview', ['blueshirt', 'greytrouser', 'blazer', 'loafer']],
    ['Dinner out', ['silk', 'blackjeans', 'coat', 'boot']],
    ['Celebration', ['kurta', 'blackjeans', 'loafer']],
  ] as [string, string[]][]).map(([name, keys], i): Outfit => ({
    id: `sample-outfit-${i}`, name, itemIds: keys.map(id), createdOn: addDays(now, -30 + i), sample: true,
  }))
  const look = (n: number, worn: boolean, keys: string[]): Entry => ({
    id: `sample-entry-${n}`, date: addDays(now, n), itemIds: keys.map(id), worn, sample: true,
  })
  const entries = [
    look(-21, true, ['kurta', 'blackjeans', 'loafer']),
    look(-16, true, ['blueshirt', 'wide', 'coat', 'boot']),
    look(-9, true, ['silk', 'blackjeans', 'coat', 'boot']),
    look(-6, true, ['tee', 'jeans', 'bomber', 'sneaker']),
    look(-4, true, ['blueshirt', 'greytrouser', 'blazer', 'loafer']),
    look(-2, true, ['greyknit', 'jeans', 'coat', 'sneaker', 'bag']),
    look(-1, true, ['tee', 'blackjeans', 'bomber', 'sneaker']),
    look(2, false, ['blueshirt', 'greytrouser', 'blazer', 'loafer']),
    look(4, false, ['silk', 'blackjeans', 'coat', 'boot']),
  ]
  return { items, outfits, entries }
}
