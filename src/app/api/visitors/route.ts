import { NextRequest, NextResponse } from 'next/server'
import { readVisitorData, recordVisit, type VisitorRecord } from '@/lib/visitors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function parseUA(ua: string): { browser: string; os: string; device: string } {
  let browser = 'Unknown', os = 'Unknown', device = 'desktop'

  if (/Edg\//.test(ua)) browser = 'Edge'
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera'
  else if (/Chrome\//.test(ua)) browser = 'Chrome'
  else if (/Firefox\//.test(ua)) browser = 'Firefox'
  else if (/Safari\//.test(ua)) browser = 'Safari'

  if (/Windows/.test(ua)) os = 'Windows'
  else if (/Mac OS X/.test(ua)) os = 'macOS'
  else if (/Android/.test(ua)) os = 'Android'
  else if (/iPhone|iPad/.test(ua)) os = 'iOS'
  else if (/Linux/.test(ua)) os = 'Linux'

  if (/Mobi|iPhone|Android(?!.*Tablet)/.test(ua)) device = 'mobile'
  else if (/iPad|Tablet|tablet/.test(ua)) device = 'tablet'

  return { browser, os, device }
}

function isPrivateIP(ip: string): boolean {
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  )
}

function maskIP(ip: string): string {
  const parts = ip.split('.')
  if (parts.length === 4) return parts.slice(0, 3).join('.') + '.*'
  // IPv6: mask last segment
  const colon = ip.lastIndexOf(':')
  return colon > 0 ? ip.slice(0, colon + 1) + '*' : ip
}

async function geolocate(ip: string): Promise<{ country: string; countryCode: string; city: string }> {
  if (isPrivateIP(ip)) {
    return { country: 'Local', countryCode: 'LO', city: 'localhost' }
  }
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2000)
    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=status,country,countryCode,city`,
      { signal: controller.signal }
    )
    clearTimeout(timeout)
    if (!res.ok) throw new Error('geo failed')
    const data = await res.json()
    if (data.status !== 'success') throw new Error('geo status not success')
    return { country: data.country, countryCode: data.countryCode, city: data.city || '' }
  } catch {
    return { country: 'Unknown', countryCode: 'XX', city: '' }
  }
}

export async function GET() {
  return NextResponse.json(readVisitorData())
}

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for')
  const realIP = req.headers.get('x-real-ip')
  const rawIP = forwarded ? forwarded.split(',')[0].trim() : (realIP ?? '127.0.0.1')

  const ua = req.headers.get('user-agent') ?? ''
  const { browser, os, device } = parseUA(ua)
  const geo = await geolocate(rawIP)

  const record: VisitorRecord = {
    ip: maskIP(rawIP),
    country: geo.country,
    countryCode: geo.countryCode,
    city: geo.city,
    browser,
    os,
    device,
    ts: Math.floor(Date.now() / 1000),
  }

  const data = recordVisit(record)
  return NextResponse.json({ count: data.count })
}
