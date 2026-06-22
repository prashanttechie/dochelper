'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmailShareDialog } from '@/components/EmailShareDialog'
import { Loader2, Download, Share2, Mail } from 'lucide-react'

export interface ShareResult {
  blob: Blob
  filename: string
}

interface ShareActionsProps {
  result: ShareResult | null
  loading?: boolean
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function ShareActions({ result, loading }: ShareActionsProps) {
  const [emailOpen, setEmailOpen] = useState(false)
  const [shareUnsupported, setShareUnsupported] = useState(false)

  if (!result && !loading) return null

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Processing…
      </div>
    )
  }

  if (!result) return null

  async function handleWhatsApp() {
    if (!result) return
    const file = new File([result.blob], result.filename, { type: result.blob.type })
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) {
      setShareUnsupported(true)
      setTimeout(() => setShareUnsupported(false), 3000)
      return
    }
    try {
      await navigator.share({ files: [file], title: result.filename })
    } catch (err) {
      // User cancelled or share failed — ignore
      if (err instanceof Error && err.name !== 'AbortError') {
        console.error('Share error:', err)
      }
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
        {result.filename} — ready
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => triggerDownload(result.blob, result.filename)}>
          <Download className="mr-2 h-4 w-4" />
          Download
        </Button>

        <div className="relative">
          <Button variant="outline" onClick={handleWhatsApp}>
            <Share2 className="mr-2 h-4 w-4" />
            Share
          </Button>
          {shareUnsupported && (
            <div className="absolute bottom-full left-0 mb-1 w-48 rounded-md border bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-md">
              Web Share is only available on mobile browsers
            </div>
          )}
        </div>

        <Button variant="outline" onClick={() => setEmailOpen(true)}>
          <Mail className="mr-2 h-4 w-4" />
          Send by Email
        </Button>
      </div>

      <EmailShareDialog
        open={emailOpen}
        onOpenChange={setEmailOpen}
        blob={result.blob}
        filename={result.filename}
      />
    </div>
  )
}
