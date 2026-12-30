import { slotOf, type Item, type Slot } from '../lib/types'
import { Garment } from './Garment'

/** left, top, width and height as percentages of the page, back to front. */
type Spot = [number, number, number, number]
const LAYERED: Record<Slot, Spot> = {
  outer: [0, 0, 58, 62], top: [44, 3, 54, 50], bottom: [45, 45, 46, 54],
  dress: [40, 12, 62, 84], shoes: [6, 78, 38, 19], accessory: [8, 56, 30, 24],
}
const PLAIN: Record<Slot, Spot> = {
  outer: [0, 0, 0, 0], top: [10, 0, 62, 54], bottom: [26, 45, 50, 55],
  dress: [16, 0, 66, 84], shoes: [0, 78, 36, 20], accessory: [70, 40, 30, 28],
}
const ORDER: Slot[] = ['bottom', 'dress', 'outer', 'top', 'accessory', 'shoes']

/** An outfit laid out flat, the way a stylist would lay it on the floor. */
export function Collage({ items, className = '' }: { items: Item[]; className?: string }) {
  const spots = items.some((i) => slotOf(i) === 'outer') ? LAYERED : PLAIN
  const seen: Partial<Record<Slot, number>> = {}
  return (
    <div className={`collage ${className}`}>
      {[...items].sort((a, b) => ORDER.indexOf(slotOf(a)) - ORDER.indexOf(slotOf(b))).map((item) => {
        const slot = slotOf(item)
        const n = (seen[slot] = (seen[slot] ?? 0) + 1) - 1
        const [l, t, w, h] = spots[slot]
        return (
          <div key={item.id} style={{ left: `${l + n * 8}%`, top: `${t - n * 9}%`, width: `${w}%`, height: `${h}%` }}>
            <Garment item={item} />
          </div>
        )
      })}
    </div>
  )
}
