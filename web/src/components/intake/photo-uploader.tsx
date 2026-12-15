"use client";

import { useRef, useState, useEffect, type DragEvent } from "react";
import { cn } from "@/lib/utils";
import { ImagePlus, X, FileImage, Camera } from "lucide-react";

interface PhotoUploaderProps {
  /** FormData field name — must match the backend's expected key. */
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  compact?: boolean;
  onFile?: (file: File | null) => void;
}

/**
 * Drag-and-drop uploader with instant thumbnail preview.
 * The real <input type="file"> stays mounted so FormData picks it up unchanged.
 */
export function PhotoUploader({
  name,
  label,
  required = false,
  hint,
  compact = false,
  onFile,
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const accept = (f: File | undefined | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Please attach an image file (JPEG, PNG or WebP).");
      return;
    }
    setError(null);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(f);
    objectUrlRef.current = url;
    setPreview(url);
    setFileName(f.name);
    onFile?.(f);

    try {
      const dt = new DataTransfer();
      dt.items.add(f);
      if (inputRef.current) inputRef.current.files = dt.files;
    } catch {
      /* DataTransfer unsupported — input still holds the file from its own change */
    }
  };

  const clear = () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setPreview(null);
    setFileName(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
    onFile?.(null);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    accept(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155]">
        {label}
        {required && <span className="ml-1 text-[#DC2626]">*</span>}
      </label>

      <input
        ref={inputRef}
        name={name}
        type="file"
        accept="image/*"
        required={required}
        className="sr-only"
        onChange={(e) => accept(e.target.files?.[0])}
      />

      {preview ? (
        <div className="group relative overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
          <img
            src={preview}
            alt="Evidence preview"
            className={cn(
              "w-full object-cover",
              compact ? "h-28" : "h-40"
            )}
          />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent px-3 py-2">
            <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-white">
              <FileImage className="h-3 w-3 shrink-0" />
              <span className="truncate font-medium">{fileName}</span>
            </span>
            <button
              type="button"
              onClick={clear}
              className="shrink-0 rounded p-1 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
              aria-label="Remove photo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 text-center transition-all duration-150",
            compact ? "h-24" : "h-32",
            dragging
              ? "border-[#1D4ED8] bg-[#EFF6FF]"
              : error
                ? "border-[#FECACA] bg-[#FEF2F2]"
                : "border-[#CBD5E1] bg-white hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/50"
          )}
        >
          <div
            className={cn(
              "mb-1.5 flex h-8 w-8 items-center justify-center rounded-md border",
              dragging
                ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]"
            )}
          >
            {compact ? (
              <Camera className="h-4 w-4" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
          </div>
          <p className="text-xs font-medium text-[#334155]">
            <span className="text-[#1D4ED8]">Click to upload</span> or drag and drop
          </p>
          {!compact && (
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              JPEG, PNG, WebP · original camera file keeps EXIF intact
            </p>
          )}
        </div>
      )}

      {error && <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>}
      {!error && hint && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
}
