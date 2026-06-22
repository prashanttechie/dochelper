import sharp from 'sharp'

type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'original'

const MIME_TYPES: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
}

const EXTENSIONS: Record<string, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
}

function detectFormat(mimeType: string): 'jpeg' | 'png' | 'webp' | 'avif' {
  if (mimeType.includes('png')) return 'png'
  if (mimeType.includes('webp')) return 'webp'
  if (mimeType.includes('avif')) return 'avif'
  return 'jpeg'
}

export async function resizeImage(
  buffer: Buffer,
  options: {
    width?: number
    height?: number
    maintainAspectRatio: boolean
    format: OutputFormat
    quality: number
    originalMimeType: string
  }
): Promise<{ buffer: Buffer; mimeType: string; ext: string }> {
  let pipeline = sharp(buffer)

  if (options.width || options.height) {
    pipeline = pipeline.resize({
      width: options.width || undefined,
      height: options.height || undefined,
      fit: options.maintainAspectRatio ? 'inside' : 'fill',
      withoutEnlargement: false,
    })
  }

  const outputFormat =
    options.format === 'original' ? detectFormat(options.originalMimeType) : options.format

  if (outputFormat === 'jpeg') {
    pipeline = pipeline.jpeg({ quality: options.quality })
  } else if (outputFormat === 'png') {
    pipeline = pipeline.png({ compressionLevel: 9 })
  } else if (outputFormat === 'webp') {
    pipeline = pipeline.webp({ quality: options.quality })
  } else if (outputFormat === 'avif') {
    pipeline = pipeline.avif({ quality: options.quality })
  }

  const result = await pipeline.toBuffer()
  return {
    buffer: result,
    mimeType: MIME_TYPES[outputFormat],
    ext: EXTENSIONS[outputFormat],
  }
}

export async function getImageMetadata(buffer: Buffer) {
  const metadata = await sharp(buffer).metadata()
  return {
    width: metadata.width ?? 0,
    height: metadata.height ?? 0,
    format: metadata.format ?? 'unknown',
  }
}
