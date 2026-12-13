import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Loader2,
  Settings,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatBytes,
  formatIndonesianDate,
  getBucketPreset,
  INITIAL_INSTITUTION_BUCKETS,
  isPreviewableImage,
  isPreviewablePdf,
  normalizeBucketId,
  validateBucketId,
  validateFolderName,
} from '../lib/fileValidation';
import {
  clearRuntimeSupabaseConfig,
  DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  getSupabaseConfig,
  PLACEHOLDER_SUPABASE_URL,
  saveRuntimeSupabaseConfig,
} from '../lib/supabase';
import { StorageFileItem } from '../types/storage';

/* ============================================================================
 * 1. Modal Buat Bucket Baru
 * ========================================================================== */

interface CreateBucketModalProps {
  isOpen: boolean;
  existingBucketIds: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (bucketId: string, isPublic: boolean, seedFolders: boolean) => Promise<void>;
}

export function CreateBucketModal({
  isOpen,
  existingBucketIds,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  const [rawName, setRawName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [seedFolders, setSeedFolders] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRawName('');
      setIsPublic(true);
      setSeedFolders(true);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const normalized = normalizeBucketId(rawName);
  const missingPresets = INITIAL_INSTITUTION_BUCKETS.filter(
    (p) => !existingBucketIds.includes(p.id)
  );
  const matchedPreset = getBucketPreset(normalized);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateBucketId(normalized);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (existingBucketIds.includes(normalized)) {
      setError(`Bucket "${normalized}" sudah ada di Supabase.`);
      return;
    }
    setError(null);
    try {
      await onSubmit(normalized, isPublic, Boolean(matchedPreset && seedFolders));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bucket-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 id="create-bucket-title" className="text-base font-semibold text-slate-900">
            Buat Bucket Baru
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {missingPresets.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">
                Isi cepat nama bucket standar institusi:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setRawName(preset.id);
                      setError(null);
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition-colors"
                  >
                    {preset.id}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="bucket-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Bucket (huruf kecil, angka, tanda hubung)
            </label>
            <input
              id="bucket-name-input"
              type="text"
              value={rawName}
              onChange={(e) => {
                setRawName(e.target.value);
                setError(null);
              }}
              placeholder="contoh: bucket-akademik"
              autoFocus
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {rawName && normalized !== rawName && (
              <p className="mt-1 text-[11px] text-slate-500">
                ID bucket di Supabase: <span className="font-mono text-slate-800">{normalized}</span>
              </p>
            )}
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>
              <strong className="font-medium text-slate-900">Akses Publik (Public Bucket)</strong>
              <span className="block text-slate-500 mt-0.5">
                Dokumen dapat diakses, diunduh, dan di-preview melalui URL publik Supabase.
              </span>
            </span>
          </label>

          {matchedPreset && (
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={seedFolders}
                onChange={(e) => setSeedFolders(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>
                <strong className="font-medium text-slate-900">
                  Buat folder bawaan otomatis
                </strong>
                <span className="block text-slate-500 mt-0.5 font-mono">
                  {matchedPreset.defaultFolders.join(', ')}
                </span>
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Menyimpan...' : 'Buat Bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Modal Buat Folder Baru
 * ========================================================================== */

interface CreateFolderModalProps {
  isOpen: boolean;
  activeBucketId: string | null;
  currentPath: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  isOpen,
  activeBucketId,
  currentPath,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [folderName, setFolderName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFolderName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !activeBucketId) return null;

  const preset = !currentPath ? getBucketPreset(activeBucketId) : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateFolderName(folderName);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    try {
      await onSubmit(folderName.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-folder-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-blue-700" />
            <h3 id="create-folder-title" className="text-base font-semibold text-slate-900">
              Folder Baru
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-xs text-slate-500">
            Lokasi induk:{' '}
            <span className="font-mono text-slate-800">
              {currentPath ? `${activeBucketId}/${currentPath}` : activeBucketId}
            </span>
          </div>

          {preset && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">
                Rekomendasi folder untuk {activeBucketId}:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {preset.defaultFolders.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setFolderName(item);
                      setError(null);
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition-colors"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="folder-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                setError(null);
              }}
              placeholder="contoh: Data_Mahasiswa"
              autoFocus
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Membuat...' : 'Buat Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Modal Konfirmasi Hapus (Bucket / Folder / File)
 * ========================================================================== */

export interface DeleteTarget {
  type: 'bucket' | 'folder' | 'file';
  title: string;
  description: string;
  confirmLabel: string;
}

interface ConfirmDeleteModalProps {
  target: DeleteTarget | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  target,
  isDeleting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="confirm-delete-title" className="text-base font-semibold text-slate-900">
                {target.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {target.description}
              </p>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
            >
              {isDeleting ? 'Menghapus...' : target.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Modal Preview Dokumen (Preview Gambar JPG / Ringkasan & Aksi PDF, DOCX, XLSX)
 * ========================================================================== */

interface FilePreviewModalProps {
  file: StorageFileItem | null;
  onClose: () => void;
  onDownload: (file: StorageFileItem) => void;
}

export function FilePreviewModal({
  file,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const isImg = file ? isPreviewableImage(file.extension) : false;
  const isPdf = file ? isPreviewablePdf(file.extension) : false;

  useEffect(() => {
    setImageFailed(false);
    setImageLoading(Boolean(file && isPreviewableImage(file.extension)));
    setCopied(false);
  }, [file]);

  if (!file) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Abaikan
    }
  };

  const fullLocationPath = `${file.bucketId}/${file.fullPath}`;
  const fileTypeLabel = isPdf
    ? 'Dokumen PDF (.PDF)'
    : isImg
      ? `Gambar (.${file.extension.toUpperCase()})`
      : `Dokumen (.${(file.extension || 'FILE').toUpperCase()})`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-file-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header modal preview */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3
              id="preview-file-title"
              className="text-sm font-semibold text-slate-900 truncate"
            >
              {file.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono truncate">
              {fullLocationPath} · {formatBytes(file.sizeBytes)} ·{' '}
              {formatIndonesianDate(file.updatedAt || file.createdAt)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Salin URL
                </>
              )}
            </button>
            <a
              href={file.publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                isPdf
                  ? 'bg-blue-700 text-white hover:bg-blue-800'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka di Tab Baru
            </a>
            <button
              type="button"
              onClick={() => onDownload(file)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                isPdf
                  ? 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  : 'bg-blue-700 text-white hover:bg-blue-800'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup preview"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Konten Preview */}
        <div className="flex-1 overflow-auto bg-slate-100 p-5 flex flex-col items-center justify-center min-h-[320px]">
          {isImg && !imageFailed ? (
            <div className="relative w-full flex items-center justify-center">
              {imageLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
                  <span>Memuat gambar...</span>
                </div>
              )}
              <img
                src={file.publicUrl}
                alt={file.name}
                referrerPolicy="no-referrer"
                onLoad={() => setImageLoading(false)}
                onError={() => {
                  setImageLoading(false);
                  setImageFailed(true);
                }}
                className={`max-w-full max-h-[68vh] rounded-lg object-contain bg-white border border-slate-200 transition-opacity ${
                  imageLoading ? 'opacity-0' : 'opacity-100'
                }`}
              />
            </div>
          ) : (
            <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900 break-words">
                    {isPdf
                      ? 'Ringkasan Dokumen PDF'
                      : isImg
                        ? 'Gambar gagal dimuat di dalam preview'
                        : `Ringkasan Dokumen .${(file.extension || 'FILE').toUpperCase()}`}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {isPdf
                      ? 'Dokumen PDF dibuka langsung melalui tab baru browser agar tampilan halaman penuh tetap stabil dan tidak diblokir oleh sandbox frame.'
                      : 'Gunakan aksi di bawah untuk membuka tautan publik dokumen atau mengunduh file ke perangkat Anda.'}
                  </p>
                </div>
              </div>

              {/* Ringkasan Informasi File */}
              <dl className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Nama file</dt>
                  <dd className="font-medium text-slate-900 text-right break-all">
                    {file.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Path</dt>
                  <dd className="font-mono text-slate-700 text-right break-all">
                    {fullLocationPath}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Ukuran</dt>
                  <dd className="font-mono text-slate-800 tabular-nums">
                    {formatBytes(file.sizeBytes)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Tipe</dt>
                  <dd className="font-mono text-slate-800">{fileTypeLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Diperbarui</dt>
                  <dd className="text-slate-700 tabular-nums">
                    {formatIndonesianDate(file.updatedAt || file.createdAt)}
                  </dd>
                </div>
              </dl>

              {/* Aksi Utama: Buka di Tab Baru + Unduh + Salin URL */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin URL
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Unduh
                </button>
                <a
                  href={file.publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 whitespace-nowrap"
                >
                  <ExternalLink className="w-4 h-4" />
                  Buka di Tab Baru
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Modal Konfigurasi & Panduan Setup SQL Policy Supabase
 * ========================================================================== */

const SUPABASE_PUBLIC_SQL = `-- Jalankan script ini di Supabase Dashboard -> SQL Editor
-- agar aplikasi dapat mengelola bucket & dokumen secara publik.

-- 1. Izinkan baca, buat, ubah, dan hapus bucket publik pada storage.buckets
DROP POLICY IF EXISTS "Public Access Buckets" ON storage.buckets;
CREATE POLICY "Public Access Buckets"
ON storage.buckets
FOR ALL
TO public
USING (true)
WITH CHECK (true);

-- 2. Izinkan baca, unggah, ubah, dan hapus objek dokumen pada storage.objects
DROP POLICY IF EXISTS "Public Access Objects" ON storage.objects;
CREATE POLICY "Public Access Objects"
ON storage.objects
FOR ALL
TO public
USING (true)
WITH CHECK (true);`;

interface SupabaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavedConfig: () => void;
}

export function SupabaseSetupModal({
  isOpen,
  onClose,
  onSavedConfig,
}: SupabaseSetupModalProps) {
  const current = getSupabaseConfig();
  const [urlInput, setUrlInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = getSupabaseConfig();
      setUrlInput(cfg.status.isConfigured ? cfg.url : '');
      setKeyInput(cfg.status.usingFallbackKey ? '' : cfg.anonKey);
      setSqlCopied(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveRuntimeSupabaseConfig(urlInput, keyInput);
    onSavedConfig();
    onClose();
  };

  const handleReset = () => {
    clearRuntimeSupabaseConfig();
    onSavedConfig();
    onClose();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_PUBLIC_SQL);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      // Abaikan
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-supabase-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-blue-700" />
            <h3 id="setup-supabase-title" className="text-base font-semibold text-slate-900">
              Konfigurasi &amp; Panduan Setup Supabase
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs text-slate-700">
          {/* Status konfigurasi saat ini */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900">Status Konfigurasi Klien Saat Ini</p>
            <p>
              URL Aktif:{' '}
              <span className="font-mono text-slate-900">
                {current.status.isConfigured ? current.url : `${PLACEHOLDER_SUPABASE_URL} (Belum diatur)`}
              </span>
            </p>
            <p>
              Publishable / Anon Key:{' '}
              <span className="font-mono text-slate-900">
                {current.anonKey.slice(0, 22)}...
              </span>{' '}
              ({current.status.usingFallbackKey ? 'Menggunakan fallback key default' : 'Dari env/override'})
            </p>
          </div>

          {/* Form override runtime */}
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label
                htmlFor="supabase-url-input"
                className="block font-medium text-slate-800 mb-1"
              >
                VITE_SUPABASE_URL (Project URL Supabase)
              </label>
              <input
                id="supabase-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="supabase-key-input"
                className="block font-medium text-slate-800 mb-1"
              >
                VITE_SUPABASE_ANON_KEY (Opsional — kosongkan untuk pakai fallback default)
              </label>
              <input
                id="supabase-key-input"
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={DEFAULT_SUPABASE_PUBLISHABLE_KEY}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Gunakan Default .env
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-700 text-white font-medium hover:bg-blue-800"
              >
                Simpan &amp; Hubungkan
              </button>
            </div>
          </form>

          {/* Panduan SQL Policy Supabase */}
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-semibold text-slate-900">
                Policy Akses Publik Supabase Storage (SQL Editor)
              </h4>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                {sqlCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    SQL Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin SQL
                  </>
                )}
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Karena simulasi ini mengelola bucket &amp; dokumen secara publik langsung dari browser menggunakan publishable key, jalankan policy berikut di menu <strong>SQL Editor</strong> proyek Supabase Anda:
            </p>
            <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto">
              {SUPABASE_PUBLIC_SQL}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
