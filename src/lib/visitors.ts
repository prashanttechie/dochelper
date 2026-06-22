import fs from 'fs'
import path from 'path'

const DATA_FILE = path.join(process.cwd(), 'data', 'visitors.json')

export interface VisitorRecord {
  ip: string
  country: string
  countryCode: string
  city: string
  browser: string
  os: string
  device: string
  ts: number
}

export interface VisitorData {
  count: number
  countries: Record<string, number>
  browsers: Record<string, number>
  devices: Record<string, number>
  recent: VisitorRecord[]
}

const EMPTY: VisitorData = { count: 0, countries: {}, browsers: {}, devices: {}, recent: [] }

export function readVisitorData(): VisitorData {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    // Migrate from old { count } schema
    return {
      count: parsed.count ?? 0,
      countries: parsed.countries ?? {},
      browsers: parsed.browsers ?? {},
      devices: parsed.devices ?? {},
      recent: parsed.recent ?? [],
    }
  } catch {
    return { ...EMPTY }
  }
}

export function writeVisitorData(data: VisitorData): void {
  const dir = path.dirname(DATA_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(DATA_FILE, JSON.stringify(data), 'utf-8')
}

export function recordVisit(record: VisitorRecord): VisitorData {
  const data = readVisitorData()
  data.count += 1
  data.countries[record.country] = (data.countries[record.country] ?? 0) + 1
  data.browsers[record.browser] = (data.browsers[record.browser] ?? 0) + 1
  data.devices[record.device] = (data.devices[record.device] ?? 0) + 1
  data.recent = [...data.recent, record].slice(-500)
  writeVisitorData(data)
  return data
}
