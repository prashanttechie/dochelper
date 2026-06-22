import { fileResponse, errorResponse } from '@/lib/utils'
import { compressToTargetSize, MIME_TYPES, EXTENSIONS } from '@/lib/image/compress'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type CompressFormat = 'jpeg' | 'webp' | 'avif'
const VALID_FORMATS: CompressFormat[] = ['jpeg', 'webp', 'avif']

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')
  if (!file.type.startsWith('image/')) return errorResponse('File must be an image')
  if (file.size > 100 * 1024 * 1024) return errorResponse('File too large (max 100MB)')

  const targetStr = formData.get('targetSize') as string | null
  const unit = (formData.get('unit') as string) || 'KB'
  const format = ((formData.get('format') as string) || 'jpeg') as CompressFormat

  if (!targetStr) return errorResponse('Target size is required')
  if (!VALID_FORMATS.includes(format)) return errorResponse('Format must be jpeg, webp, or avif')

  const targetNum = parseFloat(targetStr)
  if (isNaN(targetNum) || targetNum <= 0) return errorResponse('Invalid target size')

  const targetBytes = unit === 'MB' ? targetNum * 1024 * 1024 : targetNum * 1024

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await compressToTargetSize(buffer, targetBytes, format)
    const baseName = file.name.replace(/\.[^.]+$/, '')
    return fileResponse(result, `${baseName}_compressed.${EXTENSIONS[format]}`, MIME_TYPES[format])
  } catch (err) {
    console.error('compress error:', err)
    return errorResponse('Failed to compress image', 500)
  }
}
