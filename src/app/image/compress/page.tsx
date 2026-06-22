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

export default function CompressPage() {
  const [file, setFile] = useState<File | null>(null)
  const [targetSize, setTargetSize] = useState('500')
  const [unit, setUnit] = useState('KB')
  const [format, setFormat] = useState('jpeg')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  async function handleSubmit() {
    if (!file) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('targetSize', targetSize)
      fd.append('unit', unit)
      fd.append('format', format)

      const res = await fetch('/api/image/compress', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const cd = res.headers.get('Content-Disposition') || ''
      const match = cd.match(/filename="?([^"]+)"?/)
      const filename = match ? decodeURIComponent(match[1]) : 'compressed.jpg'
      setResult({ blob, filename })
      toast.success(`Compressed to ${formatBytes(blob.size)}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to compress image')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Compress Image</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Reduce file size to a target. Uses quality binary-search; falls back to dimension scaling if needed.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={([f]) => { setFile(f); setResult(null) }}
        accept={{ 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tiff', '.bmp'] }}
        multiple={false}
        files={file ? [file] : []}
        onRemove={() => { setFile(null); setResult(null) }}
        label="Drop an image here or click to browse"
        hint="Max 100MB"
        showCamera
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
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-1">
                <Label htmlFor="target">Target size</Label>
                <Input
                  id="target"
                  type="number"
                  min={1}
                  value={targetSize}
                  onChange={e => setTargetSize(e.target.value)}
                  placeholder="500"
                />
              </div>
              <div className="space-y-1">
                <Label>Unit</Label>
                <Select value={unit} onValueChange={v => { if (v) setUnit(v) }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KB">KB</SelectItem>
                    <SelectItem value="MB">MB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Output format</Label>
              <Select value={format} onValueChange={v => { if (v) setFormat(v) }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="jpeg">JPEG (best compression)</SelectItem>
                  <SelectItem value="webp">WebP (modern, smaller)</SelectItem>
                  <SelectItem value="avif">AVIF (best quality/size)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">PNG is lossless and cannot target a size</p>
            </div>

            <ProgressButton
              onClick={handleSubmit}
              loading={loading}
              loadingText="Compressing…"
              className="w-full"
              disabled={!targetSize || parseFloat(targetSize) <= 0}
            >
              Compress
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
