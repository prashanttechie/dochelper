import { fileResponse, errorResponse } from '@/lib/utils'
import { resizeImage, getImageMetadata } from '@/lib/image/resize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/tiff']

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')
  if (!ALLOWED_MIME.includes(file.type)) return errorResponse('Unsupported image format')
  if (file.size > 100 * 1024 * 1024) return errorResponse('File too large (max 100MB)')

  const widthStr = formData.get('width') as string | null
  const heightStr = formData.get('height') as string | null
  const maintainAspectRatio = formData.get('maintainAspectRatio') !== 'false'
  const format = (formData.get('format') as string) || 'original'
  const quality = Math.min(100, Math.max(1, parseInt((formData.get('quality') as string) || '85', 10)))

  const width = widthStr ? parseInt(widthStr, 10) : undefined
  const height = heightStr ? parseInt(heightStr, 10) : undefined

  if (width !== undefined && (isNaN(width) || width < 1)) return errorResponse('Invalid width')
  if (height !== undefined && (isNaN(height) || height < 1)) return errorResponse('Invalid height')

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const { buffer: result, mimeType, ext } = await resizeImage(buffer, {
      width,
      height,
      maintainAspectRatio,
      format: format as 'jpeg' | 'png' | 'webp' | 'avif' | 'original',
      quality,
      originalMimeType: file.type,
    })
    const baseName = file.name.replace(/\.[^.]+$/, '')
    return fileResponse(result, `${baseName}_resized.${ext}`, mimeType)
  } catch (err) {
    console.error('resize error:', err)
    return errorResponse('Failed to process image', 500)
  }
}

export async function GET(request: Request) {
  // Returns image metadata for a given file (used for preview dimensions)
  const url = new URL(request.url)
  const fileParam = url.searchParams.get('file')
  if (!fileParam) return errorResponse('No file parameter')
  return Response.json({ message: 'Use POST to process images' })
}

export async function HEAD() {
  return new Response(null, { status: 200 })
}
