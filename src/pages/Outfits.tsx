import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Collage } from '../components/Collage'
import { Garment } from '../components/Garment'
import { Choices, ConfirmButton, useToast } from '../components/ui'
import { coverFor, inkOn } from '../lib/colour'
import { longDate, today } from '../lib/dates'
import { db, saveOutfit, setLook, type Closet } from '../lib/store'
import { colourScore } from '../lib/stylist'
import { SLOTS, slotOf, type Item, type Slot } from '../lib/types'

export const itemsOf = (ids: string[], items: Item[]) =>
  ids.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i)

export function OutfitsPage({ closet }: { closet: Closet }) {
  const outfits = [...closet.outfits].sort((a, b) => b.createdOn.localeCompare(a.createdOn))
  return (
    <div className="page">
      <header className="page-head">
        <h1>Outfits</h1>
        <Link className="button" to="/outfits/new">Build an outfit</Link>
      </header>
      {!outfits.length && <p className="empty">Outfits you build, or save from the Today page, are kept here.</p>}
      <ul className="lookbook">
        {outfits.map((o) => {
          const items = itemsOf(o.itemIds, closet.items)
          const cover = coverFor(items.map((i) => i.colour))
          return (
            <li key={o.id}>
              <Link to={`/outfits/${o.id}`} style={{ background: cover, color: inkOn(cover) }}>
                <Collage items={items} />
                <h2>{o.name}</h2>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function OutfitEditor({ closet }: { closet: Closet }) {
  const { id } = useParams()
  const existing = closet.outfits.find((o) => o.id === id)
  if (id !== 'new' && !existing)
    return <div className="page"><h1>Outfit not found</h1><p className="empty">It was deleted. <Link to="/outfits">See your outfits</Link></p></div>
  return <Editor key={id} closet={closet} existing={existing} />
}

function Editor({ closet, existing }: { closet: Closet; existing?: Closet['outfits'][number] }) {
  const [ids, setIds] = useState<string[]>(existing?.itemIds ?? [])
  const [name, setName] = useState(existing?.name ?? '')
  const [slot, setSlot] = useState<Slot>('top')
  const [date, setDate] = useState(today())
  const toast = useToast()
  const navigate = useNavigate()
  const items = itemsOf(ids, closet.items)
  const cover = coverFor(items.map((i) => i.colour))
  const harmony = colourScore(items)

  /** One piece per place, except accessories. A dress replaces a top and bottom. */
  const toggle = (item: Item) => {
    if (ids.includes(item.id)) return setIds(ids.filter((x) => x !== item.id))
    const s = slotOf(item)
    const swaps: Slot[] = s === 'dress' ? ['dress', 'top', 'bottom'] : s === 'top' || s === 'bottom' ? [s, 'dress'] : s === 'accessory' ? [] : [s]
    setIds([...items.filter((i) => !swaps.includes(slotOf(i))).map((i) => i.id), item.id])
  }
  const save = async () => {
    const title = name.trim() || items[0].name
    if (existing) await db.outfits.update(existing.id, { name: title, itemIds: ids, sample: undefined })
    else await saveOutfit(title, ids)
    toast('Outfit saved')
    navigate('/outfits')
  }

  return (
    <div className="page builder">
      <div className="builder-stage">
        <div className="plate" style={{ background: cover, color: inkOn(cover) }}>
          {items.length ? <Collage items={items} /> : <p>Pick a piece to start.</p>}
        </div>
        {items.length > 1 && (
          <p className="note" aria-live="polite">
            {harmony > 0.8 ? 'The colours sit well together.' : harmony > 0.62 ? 'The colours work, with some tension.' : 'The colours compete. A neutral piece would calm it down.'}
          </p>
        )}
      </div>
      <div className="builder-side">
        <h1>{existing ? 'Edit outfit' : 'New outfit'}</h1>
        <Choices label="Pieces" options={SLOTS.map((s) => s.label)} value={[SLOTS.find((s) => s.slot === slot)!.label]}
          onChange={([l]) => setSlot(SLOTS.find((s) => s.label === l)!.slot)} />
        <ul className="picker">
          {closet.items.filter((i) => slotOf(i) === slot).map((i) => (
            <li key={i.id}><button type="button" aria-pressed={ids.includes(i.id)} onClick={() => toggle(i)}><Garment item={i} /><span>{i.name}</span></button></li>
          ))}
          {!closet.items.some((i) => slotOf(i) === slot) && <li className="note">None yet. <Link to="/closet/new">Add a piece</Link></li>}
        </ul>
        <label className="field"><span>Outfit name</span><input value={name} placeholder={items[0]?.name ?? ''} onChange={(e) => setName(e.target.value)} /></label>
        <div className="actions">
          <button className="button" disabled={!items.length} onClick={save}>Save outfit</button>
          <Link className="text" to="/outfits">Cancel</Link>
          {existing && <ConfirmButton confirm="Delete it for good" onConfirm={async () => { await db.outfits.delete(existing.id); toast('Outfit deleted'); navigate('/outfits') }}>Delete outfit</ConfirmButton>}
        </div>
        {items.length > 0 && (
          <div className="plan">
            <label className="field"><span>Plan it for</span><input type="date" value={date} min={today()} onChange={(e) => setDate(e.target.value)} /></label>
            <button className="button quiet" disabled={!date} onClick={async () => { await setLook(date, ids, false); toast(`Planned for ${longDate(date)}`) }}>Add to calendar</button>
          </div>
        )}
      </div>
    </div>
  )
}
