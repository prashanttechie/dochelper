'use client'

import { useState } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { ProgressButton } from '@/components/ProgressButton'
import { ShareActions, type ShareResult } from '@/components/ShareActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { formatBytes } from '@/lib/utils'

export default function PdfToImagePage() {
  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState('all')
  const [format, setFormat] = useState('png')
  const [dpi, setDpi] = useState('150')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  async function handleSubmit() {
    if (!file) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('pages', pages)
      fd.append('format', format)
      fd.append('dpi', dpi)

      const res = await fetch('/api/pdf/pdf-to-image', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const cd = res.headers.get('Content-Disposition') || ''
      const match = cd.match(/filename="?([^"]+)"?/)
      const filename = match ? decodeURIComponent(match[1]) : 'pdf_images.zip'
      setResult({ blob, filename })
      toast.success('Converted — choose how to save it below')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to convert PDF to images')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">PDF to Images</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Extract PDF pages as PNG or JPEG files. Output is a ZIP archive.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={([f]) => setFile(f)}
        accept={{ 'application/pdf': ['.pdf'] }}
        multiple={false}
        files={file ? [file] : []}
        onRemove={() => { setFile(null); setResult(null) }}
        label="Drop a PDF here or click to browse"
        hint="Max 200MB — max 50 pages at once"
      />

      {file && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              {file.name}
              <Badge variant="secondary">{formatBytes(file.size)}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="pages">Pages</Label>
              <Input
                id="pages"
                value={pages}
                onChange={e => setPages(e.target.value)}
                placeholder="all"
              />
              <p className="text-xs text-muted-foreground">
                &quot;all&quot; or range like &quot;1,3,5-10&quot;. Max 50 pages.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Output format</Label>
                <Select value={format} onValueChange={v => { if (v) setFormat(v) }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="png">PNG (lossless)</SelectItem>
                    <SelectItem value="jpeg">JPEG (smaller)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Resolution</Label>
                <Select value={dpi} onValueChange={v => { if (v) setDpi(v) }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="72">72 DPI (screen)</SelectItem>
                    <SelectItem value="150">150 DPI (balanced)</SelectItem>
                    <SelectItem value="300">300 DPI (print quality)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <ProgressButton
              onClick={handleSubmit}
              loading={loading}
              loadingText="Converting… (may take a moment)"
              className="w-full"
            >
              Convert to Images
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
