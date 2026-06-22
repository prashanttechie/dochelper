import { fileResponse, errorResponse } from '@/lib/utils'
import { splitPDF, parseRanges, splitByN, packageAsZip } from '@/lib/pdf/split'
import { PDFDocument } from 'pdf-lib'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')
  if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf'))
    return errorResponse('File must be a PDF')
  if (file.size > 200 * 1024 * 1024) return errorResponse('File too large (max 200MB)')

  const mode = (formData.get('mode') as string) || 'ranges'
  const buffer = Buffer.from(await file.arrayBuffer())

  let totalPages: number
  try {
    const doc = await PDFDocument.load(buffer)
    totalPages = doc.getPageCount()
  } catch {
    return errorResponse('Could not read PDF — file may be corrupted or password-protected')
  }

  let pageGroups: number[][]

  if (mode === 'every-n') {
    const nStr = formData.get('n') as string
    const n = parseInt(nStr, 10)
    if (isNaN(n) || n < 1) return errorResponse('Invalid n value')
    pageGroups = splitByN(totalPages, n)
  } else {
    const rangesStr = formData.get('ranges') as string
    if (!rangesStr) return errorResponse('Page ranges are required')
    pageGroups = parseRanges(rangesStr, totalPages)
    if (pageGroups.length === 0) return errorResponse('No valid page ranges found')
  }

  try {
    const resultBuffers = await splitPDF(buffer, pageGroups)
    const baseName = file.name.replace(/\.pdf$/i, '')

    if (resultBuffers.length === 1) {
      return fileResponse(resultBuffers[0], `${baseName}_split.pdf`, 'application/pdf')
    }

    const zip = await packageAsZip(resultBuffers, baseName)
    return fileResponse(zip, `${baseName}_split.zip`, 'application/zip')
  } catch (err) {
    console.error('split error:', err)
    return errorResponse('Failed to split PDF', 500)
  }
}
