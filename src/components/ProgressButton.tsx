'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ButtonProps = React.ComponentProps<typeof Button>

interface ProgressButtonProps extends ButtonProps {
  loading?: boolean
  loadingText?: string
  children?: React.ReactNode
}

export function ProgressButton({ loading, loadingText, children, disabled, ...props }: ProgressButtonProps) {
  return (
    <Button disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {loading ? (loadingText ?? 'Processing…') : children}
    </Button>
  )
}
