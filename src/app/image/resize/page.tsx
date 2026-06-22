'use client'

import { useState, useRef, useEffect } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { ProgressButton } from '@/components/ProgressButton'
import { ShareActions, type ShareResult } from '@/components/ShareActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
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
import { Link } from 'lucide-react'

interface ImageMeta {
  width: number
  height: number
  size: number
}

export default function ResizePage() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [meta, setMeta] = useState<ImageMeta | null>(null)
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [lockAspect, setLockAspect] = useState(true)
  const [format, setFormat] = useState('original')
  const [quality, setQuality] = useState(85)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)
  const aspectRef = useRef<number | null>(null)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    const img = new Image()
    img.onload = () => {
      setMeta({ width: img.naturalWidth, height: img.naturalHeight, size: file.size })
      setWidth(String(img.naturalWidth))
      setHeight(String(img.naturalHeight))
      aspectRef.current = img.naturalWidth / img.naturalHeight
    }
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  function onWidthChange(val: string) {
    setWidth(val)
    if (lockAspect && aspectRef.current && val) {
      const w = parseInt(val, 10)
      if (!isNaN(w)) setHeight(String(Math.round(w / aspectRef.current)))
    }
  }

  function onHeightChange(val: string) {
    setHeight(val)
    if (lockAspect && aspectRef.current && val) {
      const h = parseInt(val, 10)
      if (!isNaN(h)) setWidth(String(Math.round(h * aspectRef.current)))
    }
  }

  async function handleSubmit() {
    if (!file) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      if (width) fd.append('width', width)
      if (height) fd.append('height', height)
      fd.append('maintainAspectRatio', String(lockAspect))
      fd.append('format', format)
      fd.append('quality', String(quality))

      const res = await fetch('/api/image/resize', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const cd = res.headers.get('Content-Disposition') || ''
      const match = cd.match(/filename="?([^"]+)"?/)
      const filename = match ? decodeURIComponent(match[1]) : 'resized.jpg'
      setResult({ blob, filename })
      toast.success('Image resized — choose how to save it below')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resize image')
    } finally {
      setLoading(false)
    }
  }

  const showQuality = ['jpeg', 'webp', 'avif'].includes(format)

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Resize Image</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Change dimensions with optional aspect ratio lock.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={([f]) => { setFile(f); setResult(null) }}
        accept={{ 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tiff'] }}
        multiple={false}
        label="Drop an image here or click to browse"
        hint="JPEG, PNG, WebP, AVIF, GIF, TIFF — max 100MB"
        showCamera
      />

      {meta && preview && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              Original
              <Badge variant="secondary">{meta.width} × {meta.height}px</Badge>
              <Badge variant="secondary">{formatBytes(meta.size)}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="preview" className="max-h-48 rounded border object-contain w-full" />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="width">Width (px)</Label>
                <Input
                  id="width"
                  type="number"
                  min={1}
                  value={width}
                  onChange={e => onWidthChange(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="height">Height (px)</Label>
                <Input
                  id="height"
                  type="number"
                  min={1}
                  value={height}
                  onChange={e => onHeightChange(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch id="aspect" checked={lockAspect} onCheckedChange={setLockAspect} />
              <Label htmlFor="aspect" className="flex items-center gap-1 cursor-pointer">
                <Link className="h-3 w-3" />
                Lock aspect ratio
              </Label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Output format</Label>
                <Select value={format} onValueChange={v => { if (v) setFormat(v) }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="original">Same as input</SelectItem>
                    <SelectItem value="jpeg">JPEG</SelectItem>
                    <SelectItem value="png">PNG</SelectItem>
                    <SelectItem value="webp">WebP</SelectItem>
                    <SelectItem value="avif">AVIF</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {showQuality && (
                <div className="space-y-1">
                  <Label>Quality: {quality}%</Label>
                  <Slider
                    min={1}
                    max={100}
                    step={1}
                    value={[quality]}
                    onValueChange={(v) => setQuality(Array.isArray(v) ? v[0] : (v as number))}
                    className="mt-2"
                  />
                </div>
              )}
            </div>

            <ProgressButton onClick={handleSubmit} loading={loading} loadingText="Resizing…" className="w-full">
              Resize
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
