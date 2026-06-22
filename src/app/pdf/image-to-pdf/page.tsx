'use client'

import { useState } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { FileList, type FileItem } from '@/components/FileList'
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
import { toast } from 'sonner'

export default function ImageToPdfPage() {
  const [items, setItems] = useState<FileItem[]>([])
  const [pageSize, setPageSize] = useState('a4')
  const [imageFit, setImageFit] = useState('fit')
  const [orientation, setOrientation] = useState('portrait')
  const [outputName, setOutputName] = useState('document')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  function addFiles(files: File[]) {
    setResult(null)
    const newItems: FileItem[] = files.map(f => ({
      id: `${f.name}-${Date.now()}-${Math.random()}`,
      file: f,
      preview: URL.createObjectURL(f),
    }))
    setItems(prev => [...prev, ...newItems])
  }

  async function handleSubmit() {
    if (items.length === 0) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      items.forEach(item => fd.append('files', item.file, item.file.name))
      fd.append('pageSize', pageSize)
      fd.append('imageFit', imageFit)
      fd.append('orientation', orientation)
      fd.append('outputName', outputName)

      const res = await fetch('/api/pdf/image-to-pdf', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const filename = `${outputName || 'document'}.pdf`
      setResult({ blob, filename })
      toast.success(`PDF created with ${items.length} page${items.length !== 1 ? 's' : ''} — choose how to save it below`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to convert images to PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Images to PDF</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Convert one or more images into a PDF. Drag to reorder pages.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={addFiles}
        accept={{
          'image/jpeg': ['.jpg', '.jpeg'],
          'image/png': ['.png'],
          'image/webp': ['.webp'],
          'image/avif': ['.avif'],
          'image/gif': ['.gif'],
          'image/bmp': ['.bmp'],
          'image/tiff': ['.tiff', '.tif'],
        }}
        multiple
        label="Drop images here or click to browse"
        hint="JPEG, PNG, WebP, AVIF, GIF, BMP, TIFF — drag to reorder"
        showCamera
      />

      {items.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{items.length} image{items.length !== 1 ? 's' : ''} — drag to reorder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FileList items={items} onChange={setItems} showPreview />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Page size</Label>
                <Select value={pageSize} onValueChange={v => { if (v) setPageSize(v) }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="a4">A4</SelectItem>
                    <SelectItem value="letter">Letter</SelectItem>
                    <SelectItem value="legal">Legal</SelectItem>
                    <SelectItem value="fit">Fit to image</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Image fit</Label>
                <Select value={imageFit} onValueChange={v => { if (v) setImageFit(v) }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fit">Fit (with margins)</SelectItem>
                    <SelectItem value="fill">Fill (may crop)</SelectItem>
                    <SelectItem value="stretch">Stretch</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {pageSize !== 'fit' && (
              <div className="space-y-1">
                <Label>Orientation</Label>
                <Select value={orientation} onValueChange={v => { if (v) setOrientation(v) }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="portrait">Portrait</SelectItem>
                    <SelectItem value="landscape">Landscape</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1">
              <Label>Output filename</Label>
              <div className="flex gap-2">
                <Input
                  value={outputName}
                  onChange={e => setOutputName(e.target.value)}
                  placeholder="document"
                />
                <span className="flex items-center text-sm text-muted-foreground">.pdf</span>
              </div>
            </div>

            <ProgressButton
              onClick={handleSubmit}
              loading={loading}
              loadingText="Converting…"
              className="w-full"
            >
              Convert to PDF
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
