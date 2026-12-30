/** Dates are kept as local "YYYY-MM-DD" text, so a day never shifts with the time zone. */
export const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const today = () => toKey(new Date())
export const addDays = (key: string, n: number) => {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}
export const daysBetween = (from: string, to: string) =>
  Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000)
export const longDate = (key: string) =>
  fromKey(key).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })

/** Weeks (Sunday first) covering a month; days outside the month are null. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const lead = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) cells.push(toKey(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  return cells
}
