'use client'

import { useState } from 'react'
import { FileDropzone } from '@/components/FileDropzone'
import { ProgressButton } from '@/components/ProgressButton'
import { ShareActions, type ShareResult } from '@/components/ShareActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { formatBytes } from '@/lib/utils'

export default function SplitPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState('ranges')
  const [ranges, setRanges] = useState('1-3, 5, 7-10')
  const [everyN, setEveryN] = useState('2')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  async function handleSubmit() {
    if (!file) return
    setLoading(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('mode', mode)
      if (mode === 'ranges') fd.append('ranges', ranges)
      else fd.append('n', everyN)

      const res = await fetch('/api/pdf/split', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error)
      }
      const blob = await res.blob()
      const cd = res.headers.get('Content-Disposition') || ''
      const match = cd.match(/filename="?([^"]+)"?/)
      const filename = match ? decodeURIComponent(match[1]) : 'split.pdf'
      setResult({ blob, filename })
      toast.success('PDF split — choose how to save it below')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to split PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Split PDF</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Divide a PDF by page ranges or every N pages. Multiple outputs are packaged as a ZIP.
        </p>
      </div>

      <FileDropzone
        onFilesAdded={([f]) => { setFile(f); setResult(null) }}
        accept={{ 'application/pdf': ['.pdf'] }}
        multiple={false}
        files={file ? [file] : []}
        onRemove={() => { setFile(null); setResult(null) }}
        label="Drop a PDF here or click to browse"
        hint="Max 200MB"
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
            <Tabs value={mode} onValueChange={setMode}>
              <TabsList className="w-full">
                <TabsTrigger value="ranges" className="flex-1">By page ranges</TabsTrigger>
                <TabsTrigger value="every-n" className="flex-1">Every N pages</TabsTrigger>
              </TabsList>

              <TabsContent value="ranges" className="space-y-2 pt-2">
                <Label htmlFor="ranges">Page ranges</Label>
                <Input
                  id="ranges"
                  value={ranges}
                  onChange={e => setRanges(e.target.value)}
                  placeholder="1-3, 5, 7-10"
                />
                <p className="text-xs text-muted-foreground">
                  Comma-separated ranges. Each range becomes a separate PDF. E.g. <code>1-3, 5, 7-9</code>
                </p>
              </TabsContent>

              <TabsContent value="every-n" className="space-y-2 pt-2">
                <Label htmlFor="every-n">Split every</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="every-n"
                    type="number"
                    min={1}
                    value={everyN}
                    onChange={e => setEveryN(e.target.value)}
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">pages</span>
                </div>
              </TabsContent>
            </Tabs>

            <ProgressButton
              onClick={handleSubmit}
              loading={loading}
              loadingText="Splitting…"
              className="w-full"
            >
              Split
            </ProgressButton>

            <ShareActions result={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
