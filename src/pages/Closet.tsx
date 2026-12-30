import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Garment } from '../components/Garment'
import { Choices } from '../components/ui'
import { COLOUR_FAMILIES, familyOf, toLch } from '../lib/colour'
import { daysBetween, today } from '../lib/dates'
import { loadSample, type Closet } from '../lib/store'
import { wearStats } from '../lib/stylist'
import { SEASONS, SLOTS, slotOf, type Item } from '../lib/types'

const GROUPINGS = ['Type', 'Colour', 'Season', 'Last worn'] as const
type Grouping = (typeof GROUPINGS)[number]

export function ClosetPage({ closet }: { closet: Closet }) {
  const [by, setBy] = useState<Grouping>('Type')
  const [query, setQuery] = useState('')
  const stats = useMemo(() => wearStats(closet.items, closet.entries), [closet])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = closet.items
      .filter((i) => !q || i.name.toLowerCase().includes(q) || familyOf(i.colour).toLowerCase().includes(q))
      .sort((a, b) => toLch(b.colour).l - toLch(a.colour).l)
    const rest = (i: Item) => { const l = stats.get(i.id)?.last; return l ? daysBetween(l, today()) : null }
    const make: Record<Grouping, () => [string, Item[]][]> = {
      Type: () => SLOTS.map(({ slot, label }) => [label, items.filter((i) => slotOf(i) === slot)]),
      Colour: () => COLOUR_FAMILIES.map((f) => [f, items.filter((i) => familyOf(i.colour) === f)]),
      Season: () => [...SEASONS.map((s): [string, Item[]] => [s, items.filter((i) => i.seasons.includes(s))]),
        ['No season set', items.filter((i) => !i.seasons.length)]],
      'Last worn': () => [
        ['This week', items.filter((i) => rest(i) !== null && rest(i)! < 7)],
        ['This month', items.filter((i) => rest(i) !== null && rest(i)! >= 7 && rest(i)! < 31)],
        ['Over a month ago', items.filter((i) => rest(i) !== null && rest(i)! >= 31)],
        ['No recorded wear', items.filter((i) => rest(i) === null)],
      ],
    }
    return make[by]().filter(([, list]) => list.length)
  }, [closet.items, stats, by, query])

  return (
    <div className="page">
      <header className="page-head">
        <h1>Closet</h1>
        <Link className="button" to="/closet/new">Add a piece</Link>
      </header>
      {closet.items.length === 0 ? (
        <div className="empty">
          <p>Lay a piece on a plain floor or bed, take a photo, and Hemline cuts it out for you.</p>
          <button className="text" onClick={loadSample}>Try it with a sample closet</button>
        </div>
      ) : (
        <>
          <div className="tools">
            <Choices label="Sort by" options={GROUPINGS} value={[by]} onChange={([g]) => setBy(g)} />
            <label className="field"><span>Search</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          </div>
          {groups.map(([label, list]) => (
            <section className="rail" key={label}>
              <h2>{label}</h2>
              <ul>
                {list.map((i) => (
                  <li key={i.id}>
                    <Link to={`/closet/${i.id}`}>
                      <Garment item={i} />
                      <span>{i.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!groups.length && <p className="empty">Nothing matches “{query}”. Try a colour or a shorter word.</p>}
        </>
      )}
    </div>
  )
}
