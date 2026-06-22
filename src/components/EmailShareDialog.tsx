'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ProgressButton } from '@/components/ProgressButton'
import { toast } from 'sonner'
import { Loader2, CheckCircle2 } from 'lucide-react'

interface EmailShareDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  blob: Blob
  filename: string
}

export function EmailShareDialog({ open, onOpenChange, blob, filename }: EmailShareDialogProps) {
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSend() {
    if (!to.trim()) return
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('file', new File([blob], filename, { type: blob.type }))
      fd.append('to', to.trim())
      fd.append('filename', filename)

      const res = await fetch('/api/share/email', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      setSent(true)
      toast.success(`File sent to ${to}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setLoading(false)
    }
  }

  function handleClose(open: boolean) {
    if (!open) {
      setTo('')
      setSent(false)
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Send by Email</DialogTitle>
          <DialogDescription>
            {filename} will be sent as an email attachment.
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 className="h-10 w-10 text-green-500" />
            <p className="text-sm font-medium">Sent to {to}</p>
            <Button variant="outline" onClick={() => handleClose(false)}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="email-to">Recipient email</Label>
              <Input
                id="email-to"
                type="email"
                placeholder="someone@example.com"
                value={to}
                onChange={e => setTo(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && to.trim()) handleSend() }}
                disabled={loading}
                autoFocus
              />
            </div>
            <ProgressButton
              onClick={handleSend}
              loading={loading}
              loadingText="Sending…"
              className="w-full"
              disabled={!to.trim()}
            >
              Send
            </ProgressButton>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
