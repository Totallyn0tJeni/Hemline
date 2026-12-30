import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/hanken-grotesk'
import './style.css'
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { StorageGuard, ToastProvider } from './components/ui'
import { useCloset, useForecast } from './lib/store'
import { CalendarPage } from './pages/Calendar'
import { ClosetPage } from './pages/Closet'
import { ItemPage } from './pages/ItemEditor'
import { OutfitEditor, OutfitsPage } from './pages/Outfits'
import { SettingsPage } from './pages/Settings'
import { TodayPage } from './pages/Today'

const LINKS = [['/', 'Today'], ['/closet', 'Closet'], ['/outfits', 'Outfits'], ['/calendar', 'Calendar'], ['/settings', 'Settings']]

function App() {
  const closet = useCloset()
  const weather = useForecast(closet?.settings)
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (!closet) return null
  const props = { closet, weather }
  return (
    <>
      <nav className="nav" aria-label="Main">
        {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<TodayPage {...props} />} />
          <Route path="/day/:date" element={<TodayPage {...props} />} />
          <Route path="/closet" element={<ClosetPage closet={closet} />} />
          <Route path="/closet/:id" element={<ItemPage closet={closet} />} />
          <Route path="/outfits" element={<OutfitsPage closet={closet} />} />
          <Route path="/outfits/:id" element={<OutfitEditor closet={closet} />} />
          <Route path="/calendar" element={<CalendarPage {...props} />} />
          <Route path="/settings" element={<SettingsPage {...props} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><StorageGuard><ToastProvider><App /></ToastProvider></StorageGuard></HashRouter></StrictMode>,
)
