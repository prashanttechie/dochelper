import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib'

export type EditOperation =
  | { type: 'rotate'; pageIndices: number[]; degrees: 90 | 180 | 270 }
  | { type: 'delete'; pageIndices: number[] }
  | { type: 'reorder'; newOrder: number[] }
  | {
      type: 'watermark'
      text: string
      fontSize: number
      opacity: number
      color: string
      position: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    }

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.substring(0, 2), 16) / 255
  const g = parseInt(clean.substring(2, 4), 16) / 255
  const b = parseInt(clean.substring(4, 6), 16) / 255
  return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b }
}

export async function applyEdits(buffer: Buffer, operations: EditOperation[]): Promise<Buffer> {
  // Sort: reorder must come first to avoid index confusion
  const sorted = [
    ...operations.filter(o => o.type === 'reorder'),
    ...operations.filter(o => o.type !== 'reorder'),
  ]

  let doc = await PDFDocument.load(buffer)

  for (const op of sorted) {
    if (op.type === 'rotate') {
      for (const idx of op.pageIndices) {
        if (idx < 0 || idx >= doc.getPageCount()) continue
        const page = doc.getPage(idx)
        const current = page.getRotation().angle
        page.setRotation(degrees((current + op.degrees) % 360))
      }
    } else if (op.type === 'delete') {
      // Delete in reverse order to avoid shifting indices
      const sorted = [...new Set(op.pageIndices)]
        .filter(i => i >= 0 && i < doc.getPageCount())
        .sort((a, b) => b - a)
      for (const idx of sorted) {
        doc.removePage(idx)
      }
    } else if (op.type === 'reorder') {
      const validOrder = op.newOrder.filter(i => i >= 0 && i < doc.getPageCount())
      if (validOrder.length > 0) {
        const newDoc = await PDFDocument.create()
        const copiedPages = await newDoc.copyPages(doc, validOrder)
        copiedPages.forEach(p => newDoc.addPage(p))
        doc = newDoc
      }
    } else if (op.type === 'watermark') {
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const { r, g, b } = hexToRgb(op.color)
      const textWidth = font.widthOfTextAtSize(op.text, op.fontSize)
      const textHeight = op.fontSize

      for (const page of doc.getPages()) {
        const { width, height } = page.getSize()
        let x: number
        let y: number
        const margin = 20

        switch (op.position) {
          case 'center':
            x = (width - textWidth) / 2
            y = (height - textHeight) / 2
            break
          case 'top-left':
            x = margin
            y = height - textHeight - margin
            break
          case 'top-right':
            x = width - textWidth - margin
            y = height - textHeight - margin
            break
          case 'bottom-left':
            x = margin
            y = margin
            break
          case 'bottom-right':
            x = width - textWidth - margin
            y = margin
            break
        }

        page.drawText(op.text, {
          x,
          y,
          size: op.fontSize,
          font,
          color: rgb(r, g, b),
          opacity: op.opacity,
        })
      }
    }
  }

  return Buffer.from(await doc.save())
}

export async function getPDFPageCount(buffer: Buffer): Promise<number> {
  const doc = await PDFDocument.load(buffer)
  return doc.getPageCount()
}
