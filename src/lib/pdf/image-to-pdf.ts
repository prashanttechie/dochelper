import { PDFDocument, PageSizes } from 'pdf-lib'
import sharp from 'sharp'

type PageSize = 'a4' | 'letter' | 'legal' | 'fit'
type ImageFit = 'fit' | 'fill' | 'stretch'
type Orientation = 'portrait' | 'landscape'

const PAGE_SIZE_MAP: Record<Exclude<PageSize, 'fit'>, [number, number]> = {
  a4: PageSizes.A4,
  letter: PageSizes.Letter,
  legal: PageSizes.Legal,
}

async function toJpegOrPng(
  buffer: Buffer,
  mimeType: string
): Promise<{ data: Buffer; isPng: boolean }> {
  const nativelySupportedByPdfLib = mimeType === 'image/jpeg' || mimeType === 'image/png'
  if (nativelySupportedByPdfLib) {
    return { data: buffer, isPng: mimeType === 'image/png' }
  }
  // Convert to JPEG for all other formats (WebP, AVIF, GIF, TIFF, BMP)
  const data = await sharp(buffer).jpeg({ quality: 90 }).toBuffer()
  return { data, isPng: false }
}

export async function imagesToPDF(
  files: { buffer: Buffer; mimeType: string }[],
  options: {
    pageSize: PageSize
    imageFit: ImageFit
    orientation: Orientation
  }
): Promise<Buffer> {
  const doc = await PDFDocument.create()

  for (const file of files) {
    const { data, isPng } = await toJpegOrPng(file.buffer, file.mimeType)
    const image = isPng ? await doc.embedPng(data) : await doc.embedJpg(data)
    const imgDims = image.size()

    let pageWidth: number
    let pageHeight: number

    if (options.pageSize === 'fit') {
      pageWidth = imgDims.width
      pageHeight = imgDims.height
    } else {
      const [w, h] = PAGE_SIZE_MAP[options.pageSize]
      if (options.orientation === 'landscape') {
        pageWidth = Math.max(w, h)
        pageHeight = Math.min(w, h)
      } else {
        pageWidth = Math.min(w, h)
        pageHeight = Math.max(w, h)
      }
    }

    const page = doc.addPage([pageWidth, pageHeight])
    const margin = options.pageSize === 'fit' ? 0 : 20

    const availW = pageWidth - margin * 2
    const availH = pageHeight - margin * 2

    let drawW: number
    let drawH: number
    let drawX: number
    let drawY: number

    if (options.imageFit === 'stretch' || options.pageSize === 'fit') {
      drawW = availW
      drawH = availH
      drawX = margin
      drawY = margin
    } else if (options.imageFit === 'fit') {
      // Scale to fit inside while preserving aspect ratio
      const scale = Math.min(availW / imgDims.width, availH / imgDims.height)
      drawW = imgDims.width * scale
      drawH = imgDims.height * scale
      drawX = margin + (availW - drawW) / 2
      drawY = margin + (availH - drawH) / 2
    } else {
      // fill: scale to fill while preserving aspect ratio (may crop)
      const scale = Math.max(availW / imgDims.width, availH / imgDims.height)
      drawW = imgDims.width * scale
      drawH = imgDims.height * scale
      drawX = margin + (availW - drawW) / 2
      drawY = margin + (availH - drawH) / 2
    }

    page.drawImage(image, { x: drawX, y: drawY, width: drawW, height: drawH })
  }

  return Buffer.from(await doc.save())
}
