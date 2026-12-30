import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Collage } from '../components/Collage'
import { Choices, useToast } from '../components/ui'
import { coverFor, inkOn } from '../lib/colour'
import { fromKey, longDate, today } from '../lib/dates'
import { loadSample, saveOutfit, saveSettings, setLook, type Closet } from '../lib/store'
import { missingFor, suggest } from '../lib/stylist'
import { OCCASIONS, slotOf, type Item, type Occasion } from '../lib/types'
import type { Forecast } from '../lib/weather'

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

function headline(items: Item[]) {
  const by = (s: string) => items.find((i) => slotOf(i) === s)
  const main = by('dress') ?? by('top'), other = by('dress') ? by('outer') ?? by('shoes') : by('bottom')
  if (!main) return items[0]?.name ?? ''
  return other ? `${main.name}, ${lower(other.name)}` : main.name
}

export function TodayPage({ closet, weather }: { closet: Closet; weather: { forecast: Forecast; failed: boolean } }) {
  const params = useParams()
  const valid = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && !isNaN(fromKey(params.date).getTime())
  const date = valid ? params.date! : today()
  const isToday = date === today()
  const [occasion, setOccasion] = useState<Occasion>('Everyday')
  const [index, setIndex] = useState(0)
  const [another, setAnother] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  const { items, settings } = closet
  const day = weather.forecast[date]
  const temperature = day?.temperature ?? settings.manualTemperature
  const rain = day?.rain ?? settings.rain
  const southern = (settings.place?.latitude ?? 1) < 0
  const entry = closet.entries.find((e) => e.date === date)
  const chosen = entry?.itemIds.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i)

  // The day being dressed for should not count against its own pieces.
  const looks = useMemo(
    () => suggest(items, closet.entries.filter((e) => e.date !== date && e.worn), { date, temperature, rain, occasion, southern }),
    [items, closet.entries, date, temperature, rain, occasion, southern],
  )
  const missing = missingFor(items)
  const showChosen = !!chosen?.length && !another
  const look = looks[index % Math.max(1, looks.length)]
  const shown = showChosen ? chosen! : look?.items ?? []

  const cover = coverFor(shown.map((i) => i.colour))
  const style = { background: cover, color: inkOn(cover), '--cover-ink': inkOn(cover) } as React.CSSProperties

  if (!shown.length)
    return (
      <section className="cover cover-empty" style={style}>
        <p className="masthead" aria-hidden="true">Hemline</p>
        <div className="cover-start">
          <h1>{items.length ? 'Nearly there' : 'Your closet, edited daily'}</h1>
          <p>{items.length ? missing : 'Photograph what you own once. Every morning this page becomes a cover, styled from your own clothes for the weather outside.'}</p>
          <div className="actions">
            <Link className="button" to="/closet/new">Add a piece</Link>
            {!items.length && <button className="text" onClick={loadSample}>Try it with a sample closet</button>}
          </div>
        </div>
      </section>
    )

  const wear = async () => {
    await setLook(date, shown.map((i) => i.id), isToday)
    setAnother(false)
    toast(isToday ? 'Marked as worn today' : `Planned for ${longDate(date)}`)
    if (!isToday) navigate('/calendar')
  }
  const next = () => {
    if (showChosen) { setAnother(true); setIndex(0) } else setIndex((i) => (i + 1) % looks.length)
  }

  const lines = showChosen
    ? [entry!.worn ? 'You wore this' : 'This is what you planned', ...shown.map((i) => i.name).slice(0, 4)]
    : look.reasons

  return (
    <>
      <section className="cover" style={style}>
        <p className="masthead" aria-hidden="true">Hemline</p>
        <Collage items={shown} className="cover-look" key={shown.map((i) => i.id).join()} />
        <div className="cover-lines">
          <p className="cover-date">{longDate(date)}{day ? `, ${Math.round(day.low)}° to ${Math.round(day.high)}°` : `, ${Math.round(temperature)}°`}{rain ? ' and rain' : ''}</p>
          <h1>{headline(shown)}</h1>
          <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      </section>

      <section className="desk" aria-label="Choose this look">
        <div className="actions">
          {showChosen && entry!.worn
            ? null
            : <button className="button" onClick={wear}>{isToday ? 'Wear this today' : 'Plan this look'}</button>}
          {looks.length > (showChosen ? 0 : 1) && <button className="button quiet" onClick={next}>Show another</button>}
          {!showChosen && (
            <button className="button quiet" onClick={async () => { await saveOutfit(headline(shown), shown.map((i) => i.id)); toast('Saved to Outfits') }}>
              Save outfit
            </button>
          )}
          {another && chosen?.length ? <button className="text" onClick={() => setAnother(false)}>Back to {entry!.worn ? 'what you wore' : 'your plan'}</button> : null}
        </div>
        <Choices label="Dressing for" options={OCCASIONS} value={[occasion]}
          onChange={([o]) => { setOccasion(o); setIndex(0); setAnother(true) }} />
        {day ? null : (
          <div className="weather">
            <label className="field">
              <span>Temperature, {settings.manualTemperature}°</span>
              <input type="range" min={-25} max={38} value={settings.manualTemperature}
                onChange={(e) => { saveSettings({ manualTemperature: +e.target.value }); setIndex(0) }} />
            </label>
            <label className="tick"><input type="checkbox" checked={settings.rain} onChange={(e) => saveSettings({ rain: e.target.checked })} /> Rain</label>
            <p className="note">
              {weather.failed ? 'The forecast could not be reached, so set the weather here.'
                : settings.place ? 'There is no forecast for this day yet, so set the weather here.'
                : import.meta.env.MODE === 'single' ? null : <><Link to="/settings">Choose your city</Link> to use the real forecast.</>}
            </p>
          </div>
        )}
      </section>
    </>
  )
}
