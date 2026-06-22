'use client'

import { useState } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { ProgressButton } from '@/components/ProgressButton'
import { ShareActions, type ShareResult } from '@/components/ShareActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { formatBytes } from '@/lib/utils'
import { Trash2, RotateCw, Plus } from 'lucide-react'
import type { EditOperation } from '@/lib/pdf/edit'

export default function EditPdfPage() {
  const [file, setFile] = useState<File | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [loadingInfo, setLoadingInfo] = useState(false)

  // Rotate
  const [rotatePages, setRotatePages] = useState('')
  const [rotateDeg, setRotateDeg] = useState<'90' | '180' | '270'>('90')

  // Delete
  const [deletePages, setDeletePages] = useState('')

  // Reorder
  const [reorderStr, setReorderStr] = useState('')

  // Watermark
  const [wmText, setWmText] = useState('CONFIDENTIAL')
  const [wmFontSize, setWmFontSize] = useState(36)
  const [wmOpacity, setWmOpacity] = useState(0.3)
  const [wmColor, setWmColor] = useState('#ff0000')
  const [wmPosition, setWmPosition] = useState<'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>('center')

  const [operations, setOperations] = useState<EditOperation[]>([])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  async function onFileAdded([f]: File[]) {
    setFile(f)
    setOperations([])
    setLoadingInfo(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      const res = await fetch('/api/pdf/edit', { method: 'PUT', body: fd })
      if (res.ok) {
        const { pageCount } = await res.json()
        setPageCount(pageCount)
        setReorderStr(Array.from({ length: pageCount }, (_, i) => i + 1).join(', '))
      }
    } catch {
      // ignore info errors
    } finally {
      setLoadingInfo(false)
    }
  }

  function parsePageList(str: string): number[] {
    const pages: number[] = []
    for (const part of str.split(',').map(s => s.trim()).filter(Boolean)) {
      if (part.includes('-')) {
        const [a, b] = part.split('-').map(Number)
        for (let i = a; i <= b; i++) if (i >= 1) pages.push(i - 1)
      } else {
        const n = parseInt(part, 10)
        if (n >= 1) pages.push(n - 1)
      }
    }
    return [...new Set(pages)]
  }

  function addRotate() {
    const pageIndices = rotatePages.trim().toLowerCase() === 'all'
      ? Array.from({ length: pageCount }, (_, i) => i)
      : parsePageList(rotatePages)
    if (pageIndices.length === 0) { toast.error('Enter valid page numbers'); return }
    setOperations(prev => [...prev, { type: 'rotate', pageIndices, degrees: parseInt(rotateDeg) as 90 | 180 | 270 }])
    toast.success(`Added: rotate ${pageIndices.length} page(s) by ${rotateDeg}°`)
  }

  function addDelete() {
    const pageIndices = parsePageList(deletePages)
    if (pageIndices.length === 0) { toast.error('Enter valid page numbers'); return }
    setOperations(prev => [...prev, { type: 'delete', pageIndices }])
    toast.success(`Added: delete ${pageIndices.length} page(s)`)
  }

  function addReorder() {
    const newOrder = reorderStr.split(',').map(s => parseInt(s.trim(), 10) - 1).filter(n => !isNaN(n) && n >= 0)
    if (newOrder.length === 0) { toast.error('Enter valid page order'); return }
    setOperations(prev => [...prev, { type: 'reorder', newOrder }])
    toast.success(`Added: reorder ${newOrder.length} page(s)`)
  }

  function addWatermark() {
    if (!wmText.trim()) { toast.error('Enter watermark text'); return }
    setOperations(prev => [...prev, {
      type: 'watermark',
      text: wmText,
      fontSize: wmFontSize,
      opacity: wmOpacity,
      color: wmColor,
      position: wmPosition,
    }])
    toast.success('Added: watermark')
  }

  async function handleApply() {
    if (!file || operations.length === 0) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('operations', JSON.stringify(operations))

      const res = await fetch('/api/pdf/edit', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const cd = res.headers.get('Content-Disposition') || ''
      const match = cd.match(/filename="?([^"]+)"?/)
      const filename = match ? decodeURIComponent(match[1]) : 'edited.pdf'
      setResult({ blob, filename })
      toast.success('PDF edited — choose how to save it below')
      setOperations([])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to edit PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Edit PDF</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Queue operations (rotate, delete, reorder, watermark), then apply all at once.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={onFileAdded}
        accept={{ 'application/pdf': ['.pdf'] }}
        multiple={false}
        files={file ? [file] : []}
        onRemove={() => { setFile(null); setPageCount(0); setOperations([]); setResult(null) }}
        label="Drop a PDF here or click to browse"
        hint="Max 200MB"
      />

      {file && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 flex-wrap">
              {file.name}
              <Badge variant="secondary">{formatBytes(file.size)}</Badge>
              {loadingInfo
                ? <Badge variant="outline">Loading page count…</Badge>
                : pageCount > 0 && <Badge variant="outline">{pageCount} pages</Badge>
              }
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs defaultValue="rotate">
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="rotate"><RotateCw className="h-3 w-3 mr-1" />Rotate</TabsTrigger>
                <TabsTrigger value="delete"><Trash2 className="h-3 w-3 mr-1" />Delete</TabsTrigger>
                <TabsTrigger value="reorder">Reorder</TabsTrigger>
                <TabsTrigger value="watermark">Watermark</TabsTrigger>
              </TabsList>

              <TabsContent value="rotate" className="space-y-3 pt-3">
                <div className="space-y-1">
                  <Label>Pages (e.g. &quot;1,3,5-7&quot; or &quot;all&quot;)</Label>
                  <Input value={rotatePages} onChange={e => setRotatePages(e.target.value)} placeholder="all" />
                </div>
                <div className="space-y-1">
                  <Label>Rotation</Label>
                  <Select value={rotateDeg} onValueChange={v => setRotateDeg(v as '90' | '180' | '270')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="90">90° clockwise</SelectItem>
                      <SelectItem value="180">180°</SelectItem>
                      <SelectItem value="270">270° clockwise (90° CCW)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="secondary" size="sm" onClick={addRotate}><Plus className="h-3 w-3 mr-1" />Add rotation</Button>
              </TabsContent>

              <TabsContent value="delete" className="space-y-3 pt-3">
                <div className="space-y-1">
                  <Label>Pages to delete (e.g. &quot;2, 4-6&quot;)</Label>
                  <Input value={deletePages} onChange={e => setDeletePages(e.target.value)} placeholder="2, 4-6" />
                </div>
                <Button variant="destructive" size="sm" onClick={addDelete}><Trash2 className="h-3 w-3 mr-1" />Add deletion</Button>
              </TabsContent>

              <TabsContent value="reorder" className="space-y-3 pt-3">
                <div className="space-y-1">
                  <Label>New page order (comma-separated page numbers)</Label>
                  <Input
                    value={reorderStr}
                    onChange={e => setReorderStr(e.target.value)}
                    placeholder="3, 1, 2, 4"
                  />
                  <p className="text-xs text-muted-foreground">
                    E.g. to move page 3 to the front of a 4-page PDF: <code>3, 1, 2, 4</code>
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={addReorder}><Plus className="h-3 w-3 mr-1" />Add reorder</Button>
              </TabsContent>

              <TabsContent value="watermark" className="space-y-3 pt-3">
                <div className="space-y-1">
                  <Label>Watermark text</Label>
                  <Input value={wmText} onChange={e => setWmText(e.target.value)} placeholder="CONFIDENTIAL" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Font size: {wmFontSize}px</Label>
                    <Slider min={8} max={120} step={1} value={[wmFontSize]} onValueChange={(v) => setWmFontSize(Array.isArray(v) ? v[0] : (v as number))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Opacity: {Math.round(wmOpacity * 100)}%</Label>
                    <Slider min={0.05} max={1} step={0.05} value={[wmOpacity]} onValueChange={(v) => setWmOpacity(Array.isArray(v) ? v[0] : (v as number))} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Color</Label>
                    <div className="flex gap-2 items-center">
                      <input type="color" value={wmColor} onChange={e => setWmColor(e.target.value)} className="h-9 w-12 rounded cursor-pointer border" />
                      <Input value={wmColor} onChange={e => setWmColor(e.target.value)} className="font-mono" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Position</Label>
                    <Select value={wmPosition} onValueChange={v => setWmPosition(v as typeof wmPosition)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="top-left">Top left</SelectItem>
                        <SelectItem value="top-right">Top right</SelectItem>
                        <SelectItem value="bottom-left">Bottom left</SelectItem>
                        <SelectItem value="bottom-right">Bottom right</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={addWatermark}><Plus className="h-3 w-3 mr-1" />Add watermark</Button>
              </TabsContent>
            </Tabs>

            {operations.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Queued operations ({operations.length})</Label>
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setOperations([])}>Clear all</Button>
                </div>
                <ul className="space-y-1">
                  {operations.map((op, i) => (
                    <li key={i} className="flex items-center justify-between rounded border px-3 py-1.5 text-xs">
                      <span>
                        {op.type === 'rotate' && `Rotate pages [${op.pageIndices.map(p => p + 1).join(', ')}] by ${op.degrees}°`}
                        {op.type === 'delete' && `Delete pages [${op.pageIndices.map(p => p + 1).join(', ')}]`}
                        {op.type === 'reorder' && `Reorder → [${op.newOrder.map(p => p + 1).join(', ')}]`}
                        {op.type === 'watermark' && `Watermark: "${op.text}" (${op.position})`}
                      </span>
                      <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setOperations(prev => prev.filter((_, j) => j !== i))}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ProgressButton
              onClick={handleApply}
              loading={loading}
              loadingText="Applying…"
              className="w-full"
              disabled={operations.length === 0}
            >
              Apply Changes
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
