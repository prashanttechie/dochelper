import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'

export function parseRanges(input: string, totalPages: number): number[][] {
  const groups: number[][] = []
  const parts = input.split(',').map(s => s.trim()).filter(Boolean)
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-')
      const start = Math.max(1, parseInt(startStr.trim(), 10))
      const end = Math.min(totalPages, parseInt(endStr.trim(), 10))
      if (start <= end) {
        const pages: number[] = []
        for (let i = start; i <= end; i++) pages.push(i - 1) // 0-indexed
        groups.push(pages)
      }
    } else {
      const page = parseInt(part, 10)
      if (page >= 1 && page <= totalPages) {
        groups.push([page - 1])
      }
    }
  }
  return groups
}

export function splitByN(totalPages: number, n: number): number[][] {
  const groups: number[][] = []
  for (let start = 0; start < totalPages; start += n) {
    const pages: number[] = []
    for (let i = start; i < Math.min(start + n, totalPages); i++) pages.push(i)
    groups.push(pages)
  }
  return groups
}

export async function splitPDF(buffer: Buffer, pageGroups: number[][]): Promise<Buffer[]> {
  const source = await PDFDocument.load(buffer)
  const results: Buffer[] = []
  for (const group of pageGroups) {
    const doc = await PDFDocument.create()
    const pages = await doc.copyPages(source, group)
    pages.forEach(p => doc.addPage(p))
    const bytes = await doc.save()
    results.push(Buffer.from(bytes))
  }
  return results
}

export async function packageAsZip(
  buffers: Buffer[],
  baseName: string
): Promise<Buffer> {
  const zip = new JSZip()
  buffers.forEach((buf, i) => {
    zip.file(`${baseName}_part${i + 1}.pdf`, buf)
  })
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }) as Promise<Buffer>
}
