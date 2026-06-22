import {
  ImageIcon,
  Minimize2,
  FilePlus2,
  Scissors,
  FileImage,
  Images,
  PenLine,
} from 'lucide-react'
import { ToolCard } from '@/components/ToolCard'
import { Separator } from '@/components/ui/separator'
import { VisitorCounter } from '@/components/VisitorCounter'

export default function HomePage() {
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">DocHelper</h1>
        <p className="text-muted-foreground mt-1">
          Free browser-based tools for images and PDFs. All processing happens on the server — no data stored.
        </p>
        <VisitorCounter />
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <ImageIcon className="h-5 w-5" />
          Image Tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ToolCard
            href="/image/resize"
            icon={ImageIcon}
            title="Resize Image"
            description="Change width and height with aspect ratio control. Supports JPEG, PNG, WebP, AVIF."
          />
          <ToolCard
            href="/image/compress"
            icon={Minimize2}
            title="Compress Image"
            description="Reduce file size to a target KB or MB. Binary-search quality for the best result."
          />
        </div>
      </section>

      <Separator />

      <section>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <FileImage className="h-5 w-5" />
          PDF Tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ToolCard
            href="/pdf/merge"
            icon={FilePlus2}
            title="Merge PDFs"
            description="Combine multiple PDF files into one. Drag to reorder before merging."
          />
          <ToolCard
            href="/pdf/split"
            icon={Scissors}
            title="Split PDF"
            description="Divide a PDF by page ranges (e.g. 1-3, 5) or every N pages."
          />
          <ToolCard
            href="/pdf/image-to-pdf"
            icon={Images}
            title="Images to PDF"
            description="Convert one or more images into a single PDF. Supports JPEG, PNG, WebP and more."
          />
          <ToolCard
            href="/pdf/pdf-to-image"
            icon={FileImage}
            title="PDF to Images"
            description="Extract pages as PNG or JPEG files. Choose DPI and page range."
          />
          <ToolCard
            href="/pdf/edit"
            icon={PenLine}
            title="Edit PDF"
            description="Rotate, delete, reorder pages and add text watermarks."
          />
        </div>
      </section>
    </div>
  )
}
