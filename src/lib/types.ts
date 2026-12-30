export type Slot = 'top' | 'bottom' | 'dress' | 'outer' | 'shoes' | 'accessory'

export const KINDS = {
  tshirt: { label: 'T-shirt', slot: 'top', warmth: 1 },
  shirt: { label: 'Shirt', slot: 'top', warmth: 2 },
  sweater: { label: 'Sweater', slot: 'top', warmth: 4 },
  kurta: { label: 'Kurta', slot: 'top', warmth: 2 },
  jeans: { label: 'Jeans', slot: 'bottom', warmth: 2 },
  trousers: { label: 'Trousers', slot: 'bottom', warmth: 2 },
  skirt: { label: 'Skirt', slot: 'bottom', warmth: 1 },
  shorts: { label: 'Shorts', slot: 'bottom', warmth: 1 },
  dress: { label: 'Dress', slot: 'dress', warmth: 1 },
  jacket: { label: 'Jacket', slot: 'outer', warmth: 3 },
  blazer: { label: 'Blazer', slot: 'outer', warmth: 2 },
  coat: { label: 'Coat', slot: 'outer', warmth: 5 },
  sneakers: { label: 'Sneakers', slot: 'shoes', warmth: 2 },
  loafers: { label: 'Loafers', slot: 'shoes', warmth: 2 },
  boots: { label: 'Boots', slot: 'shoes', warmth: 4 },
  bag: { label: 'Bag', slot: 'accessory', warmth: 1 },
  scarf: { label: 'Scarf', slot: 'accessory', warmth: 2 },
} as const satisfies Record<string, { label: string; slot: Slot; warmth: number }>

export type Kind = keyof typeof KINDS
export const slotOf = (item: Pick<Item, 'kind'>): Slot => KINDS[item.kind].slot

export const SLOTS: { slot: Slot; label: string }[] = [
  { slot: 'top', label: 'Tops' },
  { slot: 'bottom', label: 'Bottoms' },
  { slot: 'dress', label: 'Dresses' },
  { slot: 'outer', label: 'Layers' },
  { slot: 'shoes', label: 'Shoes' },
  { slot: 'accessory', label: 'Accessories' },
]

export const OCCASIONS = ['Everyday', 'Work', 'Evening', 'Festive', 'Active'] as const
export type Occasion = (typeof OCCASIONS)[number]
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
export type Season = (typeof SEASONS)[number]
export const PATTERNS = ['Solid', 'Striped', 'Checked'] as const
export type Pattern = (typeof PATTERNS)[number]

export interface Item {
  id: string
  name: string
  kind: Kind
  colour: string
  pattern: Pattern
  /** 1 is light, 5 is very warm. */
  warmth: number
  rainproof: boolean
  occasions: Occasion[]
  seasons: Season[]
  price?: number
  /** Wears from before the piece was added, so cost per wear starts out honest. */
  priorWears: number
  /** The photo itself, already resized, stored as a file in the browser's built-in database. */
  photo?: Blob
  addedOn: string
  sample?: boolean
}

export interface Outfit {
  id: string
  name: string
  itemIds: string[]
  createdOn: string
  sample?: boolean
}

/** One look on one day. It is a plan until it is marked as worn. */
export interface Entry {
  id: string
  date: string
  itemIds: string[]
  worn: boolean
  sample?: boolean
}

export interface Place { name: string; latitude: number; longitude: number }
export interface Settings { id: 'settings'; place?: Place; manualTemperature: number; rain: boolean }
