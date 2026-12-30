import { useState } from 'react'
import { ConfirmButton, useToast } from '../components/ui'
import { today } from '../lib/dates'
import { exportBackup, importBackup, loadSample, removeSample, saveSettings, type Closet } from '../lib/store'
import type { Place } from '../lib/types'
import { findPlaces } from '../lib/weather'

/** The one-page demo runs in a frame that blocks the network and downloads. */
const DEMO = import.meta.env.MODE === 'single'

export function SettingsPage({ closet, weather }: { closet: Closet; weather: { failed: boolean } }) {
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<Place[] | null>(null)
  const [problem, setProblem] = useState('')
  const [pending, setPending] = useState<File | null>(null)
  const toast = useToast()
  const { place } = closet.settings

  const search = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    setProblem('')
    try {
      const found = await findPlaces(query.trim())
      setPlaces(found)
      if (!found.length) setProblem(`No city called “${query}”. Check the spelling.`)
    } catch { setPlaces(null); setProblem('The weather service could not be reached. Check your connection, then search again.') }
  }
  const download = async () => {
    const url = URL.createObjectURL(new Blob([await exportBackup()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `hemline-backup-${today()}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const restore = async () => {
    try { toast(`Restored ${await importBackup(await pending!.text())} pieces`) }
    catch (e) { toast((e as Error).message) }
    setPending(null)
  }

  return (
    <div className="page settings">
      <h1>Settings</h1>
      <section className="spread">
        <div><h2>Weather</h2><p className="note">Your city is sent to Open-Meteo to look up the forecast. Nothing else leaves this device.</p></div>
        <div>
          {place && <p>Dressing for {place.name}. <button className="text" onClick={() => saveSettings({ place: undefined })}>Remove city</button></p>}
          {place && weather.failed && <p className="note" role="alert">The forecast could not be reached. You can set the weather by hand on the Today page.</p>}
          {DEMO ? <p>The live forecast works once you run the project yourself. In this demo, set the weather on the Today page.</p> : <form onSubmit={search} className="search">
            <label className="field"><span>City</span><input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <button className="button quiet">Search</button>
          </form>}
          {problem && <p className="note" role="alert">{problem}</p>}
          <ul className="results">{places?.map((p) => (
            <li key={`${p.latitude}${p.longitude}`}><button className="text" onClick={async () => { await saveSettings({ place: p }); setPlaces(null); setQuery(''); toast('City saved') }}>{p.name}</button></li>
          ))}</ul>
        </div>
      </section>
      <section className="spread">
        <div><h2>Backup</h2><p className="note">Your closet lives in this browser only. Clearing the browser’s data erases it, so keep a copy.</p></div>
        <div>
          <div className="actions">
            {!DEMO && <button className="button quiet" onClick={download} disabled={!closet.items.length}>Download backup</button>}
            <label className="button quiet file">Restore backup<input type="file" accept=".json,application/json" onChange={(e) => { setPending(e.target.files?.[0] ?? null); e.target.value = '' }} /></label>
          </div>
          {pending && <p>Restoring {pending.name} replaces everything in your closet now. <button className="text danger" onClick={restore}>Replace my closet</button> <button className="text" onClick={() => setPending(null)}>Cancel</button></p>}
        </div>
      </section>
      <section className="spread">
        <div><h2>Sample closet</h2><p className="note">Twenty-two made-up pieces for trying things out. Your own pieces are not touched.</p></div>
        <div className="actions">
          {closet.items.some((i) => i.sample)
            ? <ConfirmButton confirm="Remove all sample pieces" onConfirm={async () => { await removeSample(); toast('Sample closet removed') }}>Remove sample closet</ConfirmButton>
            : <button className="button quiet" onClick={async () => { await loadSample(); toast('Sample closet added') }}>Add sample closet</button>}
        </div>
      </section>
    </div>
  )
}
