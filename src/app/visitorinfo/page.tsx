import { readVisitorData } from '@/lib/visitors'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export const dynamic = 'force-dynamic'

function flag(code: string): string {
  if (!code || code.length !== 2) return '🌐'
  return [...code.toUpperCase()]
    .map(c => String.fromCodePoint(c.charCodeAt(0) + 127397))
    .join('')
}

function timeAgo(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

function sortedEntries(obj: Record<string, number>): [string, number][] {
  return Object.entries(obj).sort((a, b) => b[1] - a[1])
}

export default function VisitorInfoPage() {
  const data = readVisitorData()
  const total = data.count

  const countriesArr = sortedEntries(data.countries)
  const browsersArr = sortedEntries(data.browsers)
  const devicesArr = sortedEntries(data.devices)

  const uniqueCountries = countriesArr.length
  const topBrowser = browsersArr[0]?.[0] ?? '—'

  const mobileCount = (data.devices['mobile'] ?? 0) + (data.devices['tablet'] ?? 0)
  const mobilePct = total > 0 ? Math.round((mobileCount / total) * 100) : 0

  const recent = [...data.recent].reverse().slice(0, 50)

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold">Visitor Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Live data from visitors.json — updates on each new visit.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-medium">Total Visitors</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-bold">{total.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-medium">Countries</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-bold">{uniqueCountries}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-medium">Top Browser</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-bold">{topBrowser}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-medium">Mobile %</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-bold">{mobilePct}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Countries */}
      {countriesArr.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Visitors by Country</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Country</TableHead>
                  <TableHead className="w-20 text-right">Visits</TableHead>
                  <TableHead className="w-20 text-right">%</TableHead>
                  <TableHead>Distribution</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {countriesArr.map(([country, count]) => {
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0
                  const code = Object.entries(data.recent.reduce((acc, v) => {
                    if (v.country === country && !acc[v.countryCode]) acc[v.countryCode] = true
                    return acc
                  }, {} as Record<string, boolean>))[0]?.[0] ?? ''
                  return (
                    <TableRow key={country}>
                      <TableCell className="font-medium">
                        <span className="mr-2">{flag(code)}</span>
                        {country}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{count.toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{pct}%</TableCell>
                      <TableCell>
                        <div className="h-2 bg-muted rounded-full overflow-hidden w-full max-w-[120px]">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Browser & Device */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {browsersArr.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Browsers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {browsersArr.map(([browser, count]) => (
                <div key={browser} className="flex items-center justify-between">
                  <span className="text-sm">{browser}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">{count.toLocaleString()}</span>
                    <Badge variant="secondary">{total > 0 ? Math.round((count / total) * 100) : 0}%</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {devicesArr.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Devices</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {devicesArr.map(([device, count]) => (
                <div key={device} className="flex items-center justify-between">
                  <span className="text-sm capitalize">{device}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">{count.toLocaleString()}</span>
                    <Badge variant="secondary">{total > 0 ? Math.round((count / total) * 100) : 0}%</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <Separator />

      {/* Recent visitors */}
      {recent.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recent Visitors ({Math.min(50, recent.length)} of {data.recent.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Browser</TableHead>
                  <TableHead>OS</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((v, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{timeAgo(v.ts)}</TableCell>
                    <TableCell>
                      <span className="mr-1">{flag(v.countryCode)}</span>
                      <span className="text-sm">{v.city ? `${v.city}, ` : ''}{v.country}</span>
                    </TableCell>
                    <TableCell className="text-sm">{v.browser}</TableCell>
                    <TableCell className="text-sm">{v.os}</TableCell>
                    <TableCell>
                      <Badge
                        variant={v.device === 'mobile' ? 'default' : v.device === 'tablet' ? 'secondary' : 'outline'}
                        className="capitalize text-xs"
                      >
                        {v.device}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">{v.ip}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {total === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg">No visitors yet.</p>
          <p className="text-sm mt-1">Visit the homepage to record the first one.</p>
        </div>
      )}
    </div>
  )
}
