import { AlertCircle, CheckCircle2, CloudUpload, FileUp, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { ACCEPTED_FILE_INPUT } from '../lib/fileValidation';
import { ValidationFailure } from '../types/storage';

interface DropZoneProps {
  activeBucketId: string | null;
  currentPath: string;
  isUploading: boolean;
  uploadErrors: ValidationFailure[];
  lastUploadedCount: number;
  onFilesDropped: (files: File[]) => void;
  onDismissFeedback: () => void;
}

/**
 * Area drag-and-drop unggah dokumen dengan validasi ketat format PDF, DOCX, XLSX, atau JPG.
 */
export function DropZone({
  activeBucketId,
  currentPath,
  isUploading,
  uploadErrors,
  lastUploadedCount,
  onFilesDropped,
  onDismissFeedback,
}: DropZoneProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!activeBucketId || isUploading) return;
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (!activeBucketId || isUploading) return;

    const droppedFiles = Array.from(e.dataTransfer.files ?? []);
    if (droppedFiles.length > 0) {
      onFilesDropped(droppedFiles);
    }
  };

  const handleClickSelect = () => {
    if (!activeBucketId || isUploading) return;
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      onFilesDropped(selected);
    }
    e.target.value = '';
  };

  const targetLocation = activeBucketId
    ? currentPath
      ? `${activeBucketId}/${currentPath}`
      : activeBucketId
    : 'Belum ada bucket dipilih';

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={activeBucketId ? 0 : -1}
        onClick={handleClickSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClickSelect();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed px-5 py-5 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          !activeBucketId
            ? 'border-slate-200 bg-slate-50/50 opacity-60 cursor-not-allowed'
            : isDraggingOver
              ? 'border-blue-600 bg-blue-50/80 cursor-copy'
              : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/60 cursor-pointer'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_INPUT}
          onChange={handleInputChange}
          className="hidden"
        />

        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isDraggingOver
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {isUploading ? (
              <CloudUpload className="w-5 h-5 animate-bounce text-blue-700" />
            ) : (
              <FileUp className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">
              {isUploading
                ? 'Sedang mengunggah dokumen ke Supabase Storage...'
                : isDraggingOver
                  ? 'Lepaskan file untuk langsung mengunggah'
                  : 'Seret & lepas dokumen ke sini, atau klik untuk memilih file'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Format diizinkan: <span className="font-mono text-slate-700">PDF, DOCX, XLSX, JPG</span>
              <span aria-hidden="true"> · </span>
              Tujuan:{' '}
              <span className="font-mono text-slate-700 break-all">{targetLocation}</span>
            </p>
          </div>
        </div>

        <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
          Pilih Dokumen
        </span>
      </div>

      {/* Notifikasi sukses unggah */}
      {lastUploadedCount > 0 && uploadErrors.length === 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Berhasil mengunggah <strong className="tabular-nums">{lastUploadedCount}</strong>{' '}
              dokumen ke <span className="font-mono">{targetLocation}</span>.
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            aria-label="Tutup notifikasi"
            className="text-emerald-700 hover:text-emerald-950 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pesan error validasi format / gagal unggah */}
      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {lastUploadedCount > 0
                    ? `${lastUploadedCount} dokumen berhasil diunggah, namun ${uploadErrors.length} file ditolak:`
                    : 'Unggah file ditolak karena format tidak sesuai atau gagal diproses:'}
                </p>
                <ul className="space-y-0.5 list-disc list-inside text-red-800">
                  {uploadErrors.map((err, idx) => (
                    <li key={`${err.fileName}-${idx}`}>
                      <span className="font-mono font-medium">{err.fileName}</span>: {err.reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissFeedback}
              aria-label="Tutup pesan error"
              className="text-red-700 hover:text-red-950 p-0.5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
