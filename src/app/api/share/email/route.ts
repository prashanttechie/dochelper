import { errorResponse } from '@/lib/utils'
import { sendFileByEmail } from '@/lib/email'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_SIZE = 25 * 1024 * 1024 // 25MB — Resend attachment limit

export async function POST(request: Request) {
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY === 're_your_api_key_here') {
    return errorResponse('Email sending is not configured. Set RESEND_API_KEY in .env.local.', 503)
  }

  const formData = await request.formData()
  const file = formData.get('file') as File | null
  const to = (formData.get('to') as string | null)?.trim()
  const filename = (formData.get('filename') as string | null)?.trim() || file?.name || 'file'

  if (!file) return errorResponse('No file provided')
  if (!to) return errorResponse('Recipient email is required')
  if (!EMAIL_RE.test(to)) return errorResponse('Invalid email address')
  if (file.size > MAX_SIZE) return errorResponse('File too large to send by email (max 25MB)')

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    await sendFileByEmail(to, filename, file.type, buffer)
    return Response.json({ success: true })
  } catch (err) {
    console.error('email send error:', err)
    return errorResponse(err instanceof Error ? err.message : 'Failed to send email', 500)
  }
}
