import { fileResponse, errorResponse } from '@/lib/utils'
import { mergePDFs } from '@/lib/pdf/merge'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const formData = await request.formData()
  const files = formData.getAll('files') as File[]
  if (!files || files.length < 2) return errorResponse('At least 2 PDF files are required')
  if (files.length > 30) return errorResponse('Maximum 30 files allowed')

  for (const file of files) {
    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf'))
      return errorResponse(`File "${file.name}" is not a PDF`)
    if (file.size > 50 * 1024 * 1024)
      return errorResponse(`File "${file.name}" exceeds 50MB limit`)
  }

  const outputName = (formData.get('outputName') as string) || 'merged'
  const safeName = outputName.replace(/[^a-zA-Z0-9_\-. ]/g, '').trim() || 'merged'

  try {
    const buffers = await Promise.all(files.map(f => f.arrayBuffer().then(ab => Buffer.from(ab))))
    const result = await mergePDFs(buffers)
    return fileResponse(result, `${safeName}.pdf`, 'application/pdf')
  } catch (err) {
    console.error('merge error:', err)
    return errorResponse('Failed to merge PDFs', 500)
  }
}
