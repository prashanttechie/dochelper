import sharp from 'sharp'

type CompressFormat = 'jpeg' | 'webp' | 'avif'

async function encodeAtQuality(
  buffer: Buffer,
  format: CompressFormat,
  quality: number
): Promise<Buffer> {
  let pipeline = sharp(buffer)
  if (format === 'jpeg') pipeline = pipeline.jpeg({ quality })
  else if (format === 'webp') pipeline = pipeline.webp({ quality })
  else pipeline = pipeline.avif({ quality })
  return pipeline.toBuffer()
}

export async function compressToTargetSize(
  buffer: Buffer,
  targetBytes: number,
  format: CompressFormat
): Promise<Buffer> {
  // Try quality binary search first
  let lo = 1
  let hi = 95
  let best: Buffer | null = null

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const encoded = await encodeAtQuality(buffer, format, mid)
    if (encoded.length <= targetBytes) {
      best = encoded
      lo = mid + 1 // try higher quality
    } else {
      hi = mid - 1 // need smaller
    }
  }

  if (best) return best

  // Quality=1 still overshoots — reduce dimensions
  const metadata = await sharp(buffer).metadata()
  let width = metadata.width ?? 800
  let scaleFactor = 0.9

  while (scaleFactor >= 0.1) {
    const scaledWidth = Math.max(1, Math.floor(width * scaleFactor))
    const scaled = await sharp(buffer)
      .resize({ width: scaledWidth, fit: 'inside' })
      .toBuffer()

    const encoded = await encodeAtQuality(scaled, format, 1)
    if (encoded.length <= targetBytes) {
      return encoded
    }
    scaleFactor -= 0.1
  }

  // Return smallest possible result
  return encodeAtQuality(buffer, format, 1)
}

export const MIME_TYPES: Record<CompressFormat, string> = {
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
}

export const EXTENSIONS: Record<CompressFormat, string> = {
  jpeg: 'jpg',
  webp: 'webp',
  avif: 'avif',
}
