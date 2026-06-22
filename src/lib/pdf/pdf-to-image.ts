import JSZip from 'jszip'
import path from 'path'

export function parsePageNumbers(input: string, totalPages: number): number[] {
  if (input.trim().toLowerCase() === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  const pages = new Set<number>()
  const parts = input.split(',').map(s => s.trim()).filter(Boolean)
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-')
      const start = Math.max(1, parseInt(startStr.trim(), 10))
      const end = Math.min(totalPages, parseInt(endStr.trim(), 10))
      for (let i = start; i <= end; i++) pages.add(i)
    } else {
      const page = parseInt(part, 10)
      if (page >= 1 && page <= totalPages) pages.add(page)
    }
  }
  return [...pages].sort((a, b) => a - b)
}

export async function pdfToImages(
  buffer: Buffer,
  pageNumbers: number[],
  format: 'png' | 'jpeg',
  dpi: number
): Promise<{ data: Buffer; filename: string }[]> {
  const { createCanvas } = await import('canvas')
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')

  // Use file:// URL to the worker so pdfjs can spawn it from Node.js
  const workerPath = path.join(process.cwd(), 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = `file://${workerPath}`

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    useSystemFonts: true,
  })
  const pdf = await loadingTask.promise
  const scale = dpi / 72

  const results: { data: Buffer; filename: string }[] = []

  for (const pageNum of pageNumbers) {
    if (pageNum < 1 || pageNum > pdf.numPages) continue
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale })

    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))

    await page.render({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      canvas: canvas as any,
      viewport,
    }).promise

    const imageBuffer =
      format === 'png'
        ? canvas.toBuffer('image/png')
        : canvas.toBuffer('image/jpeg', { quality: 0.85 })

    results.push({ data: imageBuffer, filename: `page-${pageNum}.${format}` })
    page.cleanup()
  }

  return results
}

export async function packImagesToZip(
  images: { data: Buffer; filename: string }[],
  baseName: string
): Promise<Buffer> {
  const zip = new JSZip()
  const folder = zip.folder(baseName)!
  for (const img of images) {
    folder.file(img.filename, img.data)
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }) as Promise<Buffer>
}
