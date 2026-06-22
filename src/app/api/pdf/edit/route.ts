import { fileResponse, errorResponse } from '@/lib/utils'
import { applyEdits, getPDFPageCount, type EditOperation } from '@/lib/pdf/edit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')
  if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf'))
    return errorResponse('File must be a PDF')
  if (file.size > 200 * 1024 * 1024) return errorResponse('File too large (max 200MB)')

  const operationsStr = formData.get('operations') as string | null
  if (!operationsStr) return errorResponse('No operations provided')

  let operations: EditOperation[]
  try {
    operations = JSON.parse(operationsStr)
    if (!Array.isArray(operations)) throw new Error('operations must be an array')
  } catch {
    return errorResponse('Invalid operations JSON')
  }

  if (operations.length === 0) return errorResponse('No operations to apply')

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await applyEdits(buffer, operations)
    const baseName = file.name.replace(/\.pdf$/i, '')
    return fileResponse(result, `${baseName}_edited.pdf`, 'application/pdf')
  } catch (err) {
    console.error('pdf edit error:', err)
    return errorResponse('Failed to edit PDF', 500)
  }
}

// Returns page count for a PDF — used by the edit UI to know how many pages exist
export async function PUT(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return errorResponse('No file provided')

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const pageCount = await getPDFPageCount(buffer)
    return Response.json({ pageCount })
  } catch {
    return errorResponse('Could not read PDF page count')
  }
}
