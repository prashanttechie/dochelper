import { fileResponse, errorResponse } from '@/lib/utils'
import { imagesToPDF } from '@/lib/pdf/image-to-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const ALLOWED_MIME = [
  'image/jpeg', 'image/png', 'image/webp', 'image/avif',
  'image/gif', 'image/bmp', 'image/tiff',
]

export async function POST(request: Request) {
  const formData = await request.formData()
  const files = formData.getAll('files') as File[]
  if (!files || files.length === 0) return errorResponse('No images provided')
  if (files.length > 50) return errorResponse('Maximum 50 images allowed')

  for (const file of files) {
    if (!ALLOWED_MIME.includes(file.type))
      return errorResponse(`Unsupported format: ${file.name}`)
    if (file.size > 50 * 1024 * 1024)
      return errorResponse(`File "${file.name}" exceeds 50MB limit`)
  }

  const pageSize = (formData.get('pageSize') as string) || 'a4'
  const imageFit = (formData.get('imageFit') as string) || 'fit'
  const orientation = (formData.get('orientation') as string) || 'portrait'
  const outputName = (formData.get('outputName') as string) || 'document'
  const safeName = outputName.replace(/[^a-zA-Z0-9_\-. ]/g, '').trim() || 'document'

  try {
    const fileData = await Promise.all(
      files.map(async f => ({
        buffer: Buffer.from(await f.arrayBuffer()),
        mimeType: f.type,
      }))
    )

    const result = await imagesToPDF(fileData, {
      pageSize: pageSize as 'a4' | 'letter' | 'legal' | 'fit',
      imageFit: imageFit as 'fit' | 'fill' | 'stretch',
      orientation: orientation as 'portrait' | 'landscape',
    })

    return fileResponse(result, `${safeName}.pdf`, 'application/pdf')
  } catch (err) {
    console.error('image-to-pdf error:', err)
    return errorResponse('Failed to convert images to PDF', 500)
  }
}
