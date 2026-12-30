import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Garment } from '../components/Garment'
import { Choices, ConfirmButton, useToast } from '../components/ui'
import { coverFor } from '../lib/colour'
import { longDate, today } from '../lib/dates'
import { preparePhoto, type CutProgress, type PreparedPhoto } from '../lib/photo'
import { db, deleteItem, newId, type Closet } from '../lib/store'
import { costPerWear, wearStats } from '../lib/stylist'
import { KINDS, OCCASIONS, PATTERNS, SEASONS, SLOTS, type Item, type Kind, type Season } from '../lib/types'

const seasonsFor = (warmth: number): Season[] =>
  warmth >= 4 ? ['Autumn', 'Winter'] : warmth <= 1 ? ['Spring', 'Summer'] : [...SEASONS]
const WARMTH = ['Light', 'Fairly light', 'Medium', 'Warm', 'Very warm']

const blank = (): Item => ({
  id: newId(), name: '', kind: 'tshirt', colour: '#d5d8db', pattern: 'Solid', warmth: 1, rainproof: false,
  occasions: ['Everyday'], seasons: seasonsFor(1), priorWears: 0, addedOn: today(),
})
export const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol' })

export function ItemPage({ closet }: { closet: Closet }) {
  const { id } = useParams()
  const existing = closet.items.find((i) => i.id === id)
  if (id !== 'new' && !existing)
    return <div className="page"><h1>Not in your closet</h1><p className="empty">This piece was deleted. <Link to="/closet">See your closet</Link></p></div>
  return <Editor key={id} closet={closet} existing={existing} />
}

function Editor({ closet, existing }: { closet: Closet; existing?: Item }) {
  const [item, setItem] = useState<Item>(() => existing ?? blank())
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<CutProgress>({ stage: 'cut' })
  const [problem, setProblem] = useState('')
  const toast = useToast()
  const navigate = useNavigate()
  const set = (patch: Partial<Item>) => setItem((i) => ({ ...i, ...patch }))

  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true); setProblem(''); setProgress({ stage: 'cut' })
    try {
      const p = await preparePhoto(file, setProgress)
      setPhoto(p)
      set({ photo: p.cut ?? p.original, colour: p.colour })
    } catch {
      setProblem('That picture could not be opened. Try a different photo, or a screenshot of it.')
    }
    setBusy(false)
  }
  const chooseKind = (kind: Kind) => set({ kind, warmth: KINDS[kind].warmth, seasons: seasonsFor(KINDS[kind].warmth) })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const { sample: _sample, ...own } = item
    await db.items.put({ ...own, name: item.name.trim() || KINDS[item.kind].label })
    toast(existing ? 'Changes saved' : 'Added to your closet')
    navigate('/closet')
  }

  const stat = existing && wearStats([existing], closet.entries).get(existing.id)
  const cost = existing && stat && costPerWear(existing, stat.count)

  return (
    <form className="page item" onSubmit={save}>
      <div className="item-picture">
        <div className="plate" style={{ background: coverFor([item.colour]) }}><Garment item={{ ...item, name: item.name || KINDS[item.kind].label }} /></div>
        <div className="actions">
          <label className="button quiet file">{busy ? 'Working on it…' : item.photo ? 'Replace photo' : 'Add a photo'}
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {item.photo && <button type="button" className="text" onClick={() => { setPhoto(null); set({ photo: undefined }) }}>Use the drawing</button>}
        </div>
        {busy && (
          <div className="cutting" role="status" aria-live="polite">
            {progress.stage === 'download' ? (
              <>
                <p className="note">Getting the cut-out tool ready. This happens once, and later photos are much quicker.</p>
                <progress max={1} value={progress.share} aria-label="Cut-out tool download" />
              </>
            ) : (
              <>
                <p className="note">Cutting out the background. This takes a few seconds.</p>
                <progress aria-label="Cutting out the background" />
              </>
            )}
          </div>
        )}
        {photo?.cut && (
          <label className="tick"><input type="checkbox" checked={item.photo === photo.cut}
            onChange={(e) => set({ photo: e.target.checked ? photo.cut! : photo.original })} /> Cut out the background</label>
        )}
        {photo && !photo.cut && <p className="note">The background was too close to the garment to cut out. A plain, contrasting surface works best.</p>}
        {photo?.method === 'simple' && <p className="note">The full cut-out tool could not load, so a simpler one was used. Check the edges, or try again with an internet connection.</p>}
        {problem && <p className="note" role="alert">{problem}</p>}
        {stat && (
          <p className="note">
            Worn {stat.count} {stat.count === 1 ? 'time' : 'times'}{stat.last ? `, last on ${longDate(stat.last)}` : ''}.
            {cost !== undefined && ` That is ${money(cost!)} per wear.`}
          </p>
        )}
      </div>

      <div className="item-form">
        <h1>{existing ? existing.name : 'New piece'}</h1>
        <label className="field"><span>Name</span><input value={item.name} placeholder={KINDS[item.kind].label} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="pair">
          <label className="field"><span>Type</span>
            <select value={item.kind} onChange={(e) => chooseKind(e.target.value as Kind)}>
              {SLOTS.map(({ slot, label }) => (
                <optgroup key={slot} label={label}>
                  {(Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k].slot === slot).map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field"><span>Main colour</span><input type="color" value={item.colour} onChange={(e) => set({ colour: e.target.value })} /></label>
        </div>
        <Choices label="Pattern" options={PATTERNS} value={[item.pattern]} onChange={([p]) => set({ pattern: p })} />
        <Choices label="Good for" options={OCCASIONS} value={item.occasions} many onChange={(occasions) => set({ occasions })} />
        <Choices label="Seasons" options={SEASONS} value={item.seasons} many onChange={(seasons) => set({ seasons })} />
        <label className="field"><span>Warmth, {WARMTH[item.warmth - 1].toLowerCase()}</span>
          <input type="range" min={1} max={5} value={item.warmth} onChange={(e) => set({ warmth: +e.target.value })} /></label>
        <label className="tick"><input type="checkbox" checked={item.rainproof} onChange={(e) => set({ rainproof: e.target.checked })} /> Fine in the rain</label>
        <div className="pair">
          <label className="field"><span>Price paid</span>
            <input type="number" inputMode="decimal" min={0} step="0.01" value={item.price ?? ''} onChange={(e) => set({ price: e.target.value === '' ? undefined : +e.target.value })} /></label>
          <label className="field"><span>Times worn before now</span>
            <input type="number" inputMode="numeric" min={0} step={1} value={item.priorWears} onChange={(e) => set({ priorWears: Math.max(0, +e.target.value || 0) })} /></label>
        </div>
        <div className="actions">
          <button className="button" disabled={busy}>{existing ? 'Save changes' : 'Add to closet'}</button>
          <Link className="text" to="/closet">Cancel</Link>
          {existing && <ConfirmButton confirm="Delete it for good" onConfirm={async () => { await deleteItem(existing.id); toast('Piece deleted'); navigate('/closet') }}>Delete piece</ConfirmButton>}
        </div>
      </div>
    </form>
  )
}
