import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Collage } from '../components/Collage'
import { Garment } from '../components/Garment'
import { ConfirmButton, useToast } from '../components/ui'
import { coverFor, inkOn } from '../lib/colour'
import { addDays, daysBetween, fromKey, longDate, monthGrid, today } from '../lib/dates'
import { db, setLook, type Closet } from '../lib/store'
import { costPerWear, packingList, wearStats } from '../lib/stylist'
import type { Forecast } from '../lib/weather'
import { money } from './ItemEditor'
import { itemsOf } from './Outfits'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function CalendarPage({ closet, weather }: { closet: Closet; weather: { forecast: Forecast } }) {
  const now = today()
  const [month, setMonth] = useState(() => new Date(fromKey(now).getFullYear(), fromKey(now).getMonth(), 1))
  const [day, setDay] = useState(now)
  const toast = useToast()
  const byDate = useMemo(() => new Map(closet.entries.map((e) => [e.date, e])), [closet.entries])
  const entry = byDate.get(day)
  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <div className="page">
      <header className="page-head">
        <h1>{month.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}</h1>
        <div className="actions">
          <button className="button quiet" onClick={() => move(-1)}>Previous</button>
          <button className="button quiet" onClick={() => move(1)}>Next</button>
        </div>
      </header>

      <div className="calendar">
        <div className="month">
          {DAYS.map((d) => <div className="weekday" key={d}><span>{d.slice(0, 3)}</span></div>)}
          {monthGrid(month.getFullYear(), month.getMonth()).map((key, i) => {
            if (!key) return <div key={`blank-${i}`} />
            const e = byDate.get(key), items = e ? itemsOf(e.itemIds, closet.items) : []
            const cover = items.length && e!.worn ? coverFor(items.map((x) => x.colour)) : null
            return (
              <button key={key} className="day" aria-pressed={key === day} data-today={key === now} data-planned={!!e && !e.worn}
                aria-label={`${longDate(key)}${e ? (e.worn ? ', worn' : ', planned') : ''}`}
                style={cover ? { background: cover, color: inkOn(cover) } : undefined}
                onClick={() => setDay(key)}>
                <span>{fromKey(key).getDate()}</span>
                {items.length > 0 && <Collage items={items} />}
              </button>
            )
          })}
          <p className="note month-key">A filled day was worn. A dashed outline means planned.</p>
        </div>

        <aside className="day-panel">
          <h2>{longDate(day)}</h2>
          {weather.forecast[day] && <p className="note">{Math.round(weather.forecast[day].low)}° to {Math.round(weather.forecast[day].high)}°{weather.forecast[day].rain ? ', rain likely' : ''}</p>}
          {entry ? (
            <>
              <ul className="pieces">{itemsOf(entry.itemIds, closet.items).map((i) => <li key={i.id}><Garment item={i} /><Link to={`/closet/${i.id}`}>{i.name}</Link></li>)}</ul>
              <div className="actions">
                {day <= now && <button className="button" onClick={() => { db.entries.update(entry.id, { worn: !entry.worn, sample: undefined }); toast(entry.worn ? 'Marked as not worn' : 'Marked as worn') }}>{entry.worn ? 'I did not wear this' : 'I wore this'}</button>}
                <ConfirmButton key={entry.id} confirm="Clear this day" onConfirm={async () => { await db.entries.delete(entry.id); toast('Day cleared') }}>Remove look</ConfirmButton>
              </div>
            </>
          ) : (
            <>
              {closet.outfits.length > 0 && (
                <label className="field"><span>{day < now ? 'What did you wear?' : 'Choose a saved outfit'}</span>
                  <select value="" onChange={async (e) => {
                    const o = closet.outfits.find((x) => x.id === e.target.value)
                    if (o) { await setLook(day, o.itemIds, day < now); toast(day < now ? 'Marked as worn' : 'Look planned') }
                  }}>
                    <option value="" disabled>Select an outfit</option>
                    {closet.outfits.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
              )}
              {day >= now && <Link className="button quiet" to={day === now ? '/' : `/day/${day}`}>Suggest a look</Link>}
              {day < now && !closet.outfits.length && <p className="note">Nothing recorded for this day.</p>}
            </>
          )}
        </aside>
      </div>

      <Packing closet={closet} now={now} />
      <Numbers closet={closet} now={now} />
    </div>
  )
}

function Packing({ closet, now }: { closet: Closet; now: string }) {
  const [from, setFrom] = useState(now)
  const [to, setTo] = useState(addDays(now, 6))
  const [packed, setPacked] = useState<string[]>([])
  const list = packingList(closet.entries, closet.items, from, to)
  const days = from && to && to >= from ? daysBetween(from, to) + 1 : 0
  const planned = closet.entries.filter((e) => e.date >= from && e.date <= to).length
  return (
    <section className="spread">
      <div>
        <h2>Pack for a trip</h2>
        <div className="pair">
          <label className="field"><span>Leaving</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="field"><span>Back</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <p className="note">{days ? `${planned} of ${days} days have a look planned.` : 'The day you are back needs to be after the day you leave.'}</p>
      </div>
      {list.length ? (
        <ul className="pack">
          {list.map(({ item, days: n }) => (
            <li key={item.id}><label className="tick">
              <input type="checkbox" checked={packed.includes(item.id)} onChange={() => setPacked((p) => (p.includes(item.id) ? p.filter((x) => x !== item.id) : [...p, item.id]))} />
              <Garment item={item} /><span>{item.name}{n > 1 ? `, worn ${n} days` : ''}</span></label></li>
          ))}
        </ul>
      ) : <p className="empty">Plan looks on the days you are away and the list writes itself.</p>}
    </section>
  )
}

function Numbers({ closet, now }: { closet: Closet; now: string }) {
  const stats = wearStats(closet.items, closet.entries)
  const rows = closet.items
    .map((item) => ({ item, ...stats.get(item.id)!, cost: costPerWear(item, stats.get(item.id)!.count) }))
    .filter((r) => r.cost !== undefined)
    .sort((a, b) => a.cost! - b.cost!)
  if (rows.length < 2) return null
  const idle = closet.items.filter((i) => { const l = stats.get(i.id)?.last; return daysBetween(l ?? i.addedOn, now) >= 30 })
  const table = (caption: string, list: typeof rows) => (
    <table>
      <caption>{caption}</caption>
      <thead><tr><th scope="col">Piece</th><th scope="col">Wears</th><th scope="col">Per wear</th></tr></thead>
      <tbody>{list.map((r) => <tr key={r.item.id}><td><Link to={`/closet/${r.item.id}`}>{r.item.name}</Link></td><td>{r.count}</td><td>{money(r.cost!)}</td></tr>)}</tbody>
    </table>
  )
  const n = Math.min(5, Math.floor(rows.length / 2))
  return (
    <section className="spread">
      <div>
        <h2>Cost per wear</h2>
        <p className="note">The price you paid, divided by every time you have worn it.</p>
        {idle.length > 0 && <p className="note">{idle.length} {idle.length === 1 ? 'piece has' : 'pieces have'} no recorded wear in the last 30 days.</p>}
      </div>
      <div className="tables">{table('Earning their place', rows.slice(0, n))}{table('Wear these more', rows.slice(-n).reverse())}</div>
    </section>
  )
}
