'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useDropzone, type Accept } from 'react-dropzone'
import { Upload, X, Camera } from 'lucide-react'
import { cn, formatBytes } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface FileDropzoneProps {
  onFilesAdded: (files: File[]) => void
  accept?: Accept
  multiple?: boolean
  maxSize?: number
  files?: File[]
  onRemove?: (index: number) => void
  disabled?: boolean
  label?: string
  hint?: string
  showCamera?: boolean
}

export function FileDropzone({
  onFilesAdded,
  accept,
  multiple = false,
  maxSize = 200 * 1024 * 1024,
  files = [],
  onRemove,
  disabled = false,
  label = 'Drop file here or click to browse',
  hint,
  showCamera = false,
}: FileDropzoneProps) {
  const [isMobile, setIsMobile] = useState(false)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setIsMobile(navigator.maxTouchPoints > 0)
  }, [])

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) onFilesAdded(acceptedFiles)
    },
    [onFilesAdded]
  )

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDrop,
    accept,
    multiple,
    maxSize,
    disabled,
  })

  function handleCameraChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) onFilesAdded([file])
    // Reset so the same file can be re-captured if needed
    e.target.value = ''
  }

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 hover:border-primary/50',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input {...getInputProps()} />
        <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
        <p className="text-sm text-muted-foreground">{label}</p>
        {hint && <p className="text-xs text-muted-foreground/70 mt-1">{hint}</p>}
      </div>

      {showCamera && isMobile && (
        <>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleCameraChange}
          />
          <Button
            variant="outline"
            className="w-full"
            disabled={disabled}
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera className="h-4 w-4 mr-2" />
            Take Photo
          </Button>
        </>
      )}

      {fileRejections.length > 0 && (
        <p className="text-xs text-destructive">
          {fileRejections[0].errors[0].message}
        </p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, i) => (
            <li key={i} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span className="truncate flex-1 mr-2">{file.name}</span>
              <span className="text-xs text-muted-foreground shrink-0 mr-2">{formatBytes(file.size)}</span>
              {onRemove && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0"
                  onClick={() => onRemove(i)}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
