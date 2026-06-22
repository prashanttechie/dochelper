'use client'

import { useState } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { FileList, type FileItem } from '@/components/FileList'
import { ProgressButton } from '@/components/ProgressButton'
import { ShareActions, type ShareResult } from '@/components/ShareActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'

export default function MergePage() {
  const [items, setItems] = useState<FileItem[]>([])
  const [outputName, setOutputName] = useState('merged')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  function addFiles(files: File[]) {
    const newItems: FileItem[] = files.map(f => ({
      id: `${f.name}-${Date.now()}-${Math.random()}`,
      file: f,
    }))
    setItems(prev => [...prev, ...newItems])
    setResult(null)
  }

  async function handleSubmit() {
    if (items.length < 2) {
      toast.error('Add at least 2 PDF files')
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      items.forEach(item => fd.append('files', item.file, item.file.name))
      fd.append('outputName', outputName)

      const res = await fetch('/api/pdf/merge', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const filename = `${outputName || 'merged'}.pdf`
      setResult({ blob, filename })
      toast.success('PDFs merged — choose how to save it below')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to merge PDFs')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Merge PDFs</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Combine multiple PDFs into one. Drag to reorder before merging.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={addFiles}
        accept={{ 'application/pdf': ['.pdf'] }}
        multiple
        label="Drop PDF files here or click to browse"
        hint="Multiple files allowed — drag to reorder after uploading"
      />

      {items.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{items.length} file{items.length !== 1 ? 's' : ''} — drag to reorder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FileList items={items} onChange={setItems} />

            <div className="space-y-1">
              <Label htmlFor="outputName">Output filename</Label>
              <div className="flex gap-2">
                <Input
                  id="outputName"
                  value={outputName}
                  onChange={e => setOutputName(e.target.value)}
                  placeholder="merged"
                />
                <span className="flex items-center text-sm text-muted-foreground">.pdf</span>
              </div>
            </div>

            <ProgressButton
              onClick={handleSubmit}
              loading={loading}
              loadingText="Merging…"
              className="w-full"
              disabled={items.length < 2}
            >
              Merge
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
