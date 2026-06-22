import { fileResponse, errorResponse } from '@/lib/utils'
import { pdfToImages, packImagesToZip, parsePageNumbers } from '@/lib/pdf/pdf-to-image'
import { PDFDocument } from 'pdf-lib'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')
  if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf'))
    return errorResponse('File must be a PDF')
  if (file.size > 200 * 1024 * 1024) return errorResponse('File too large (max 200MB)')

  const format = ((formData.get('format') as string) || 'png') as 'png' | 'jpeg'
  const dpi = parseInt((formData.get('dpi') as string) || '150', 10)
  const pagesInput = (formData.get('pages') as string) || 'all'

  if (!['png', 'jpeg'].includes(format)) return errorResponse('Format must be png or jpeg')
  if (![72, 150, 300].includes(dpi)) return errorResponse('DPI must be 72, 150, or 300')

  const buffer = Buffer.from(await file.arrayBuffer())

  let totalPages: number
  try {
    const doc = await PDFDocument.load(buffer)
    totalPages = doc.getPageCount()
  } catch {
    return errorResponse('Could not read PDF — file may be corrupted or password-protected')
  }

  const pageNumbers = parsePageNumbers(pagesInput, totalPages)
  if (pageNumbers.length === 0) return errorResponse('No valid pages selected')
  if (pageNumbers.length > 50) return errorResponse('Maximum 50 pages at once')

  try {
    const images = await pdfToImages(buffer, pageNumbers, format, dpi)
    const baseName = file.name.replace(/\.pdf$/i, '')
    const zip = await packImagesToZip(images, baseName)
    return fileResponse(zip, `${baseName}_images.zip`, 'application/zip')
  } catch (err) {
    console.error('pdf-to-image error:', err)
    return errorResponse('Failed to convert PDF to images', 500)
  }
}
