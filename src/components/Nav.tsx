'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { FileImage, FileText, BarChart2 } from 'lucide-react'

const imageLinks = [
  { href: '/image/resize', label: 'Resize' },
  { href: '/image/compress', label: 'Compress' },
]

const pdfLinks = [
  { href: '/pdf/merge', label: 'Merge' },
  { href: '/pdf/split', label: 'Split' },
  { href: '/pdf/image-to-pdf', label: 'Image → PDF' },
  { href: '/pdf/pdf-to-image', label: 'PDF → Image' },
  { href: '/pdf/edit', label: 'Edit' },
]

export function Nav() {
  const pathname = usePathname()

  return (
    <nav className="border-b bg-background sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-6">
        <Link href="/" className="font-semibold text-sm shrink-0">
          DocHelper
        </Link>
        <div className="flex items-center gap-1 flex-wrap">
          <span className="flex items-center gap-1 text-xs text-muted-foreground mr-1">
            <FileImage className="h-3 w-3" /> Image
          </span>
          {imageLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'text-xs px-2 py-1 rounded-md transition-colors',
                pathname === link.href
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {link.label}
            </Link>
          ))}
          <span className="mx-1 text-muted-foreground">|</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground mr-1">
            <FileText className="h-3 w-3" /> PDF
          </span>
          {pdfLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'text-xs px-2 py-1 rounded-md transition-colors',
                pathname === link.href
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {link.label}
            </Link>
          ))}
          <span className="mx-1 text-muted-foreground">|</span>
          <Link
            href="/visitorinfo"
            className={cn(
              'flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors',
              pathname === '/visitorinfo'
                ? 'bg-primary text-primary-foreground'
                : 'hover:bg-muted text-muted-foreground hover:text-foreground'
            )}
          >
            <BarChart2 className="h-3 w-3" />
            Analytics
          </Link>
        </div>
      </div>
    </nav>
  )
}
