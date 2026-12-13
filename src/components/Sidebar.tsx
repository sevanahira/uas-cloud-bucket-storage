import { Database, FolderPlus, HardDrive, Layers, Plus, RefreshCw } from 'lucide-react';
import { formatBytes, INITIAL_INSTITUTION_BUCKETS } from '../lib/fileValidation';
import { BucketSummary } from '../types/storage';

interface SidebarProps {
  buckets: BucketSummary[];
  activeBucketId: string | null;
  isLoading: boolean;
  isSeeding: boolean;
  isConfigured: boolean;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
  onSeedDefaultBuckets: () => void;
  onRefresh: () => void;
}

/**
 * Panel kiri: Daftar Bucket Storage Supabase, ringkasan total kapasitas terpakai,
 * tombol "Buat bucket", dan fitur inisialisasi cepat 5 bucket standar institusi.
 */
export function Sidebar({
  buckets,
  activeBucketId,
  isLoading,
  isSeeding,
  isConfigured,
  onSelectBucket,
  onOpenCreateBucket,
  onSeedDefaultBuckets,
  onRefresh,
}: SidebarProps) {
  const totalBytes = buckets.reduce((acc, b) => acc + b.totalBytes, 0);
  const totalFiles = buckets.reduce((acc, b) => acc + b.fileCount, 0);

  const existingIds = new Set(buckets.map((b) => b.id));
  const missingDefaultCount = INITIAL_INSTITUTION_BUCKETS.filter(
    (preset) => !existingIds.has(preset.id)
  ).length;

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      {/* Header panel bucket + tombol Buat bucket */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-4 h-4 text-slate-700 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 truncate">
            Daftar Bucket
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || !isConfigured}
            title="Muat ulang daftar bucket"
            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenCreateBucket}
            disabled={!isConfigured}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat bucket
          </button>
        </div>
      </div>

      {/* Ringkasan total kapasitas terpakai di seluruh bucket */}
      <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <HardDrive className="w-3.5 h-3.5 text-slate-500" />
            Total Kapasitas Terpakai
          </span>
          <span className="font-mono tabular-nums text-slate-700 font-medium">
            {formatBytes(totalBytes)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
          <span>{buckets.length} bucket</span>
          <span aria-hidden="true">·</span>
          <span>{totalFiles} dokumen tersimpan</span>
        </div>
      </div>

      {/* Tombol Inisialisasi Cepat 5 Bucket Institusi */}
      <div className="px-4 py-3 border-b border-slate-200">
        <button
          type="button"
          onClick={onSeedDefaultBuckets}
          disabled={isSeeding || !isConfigured}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          {isSeeding ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-700" />
          ) : (
            <Layers className="w-3.5 h-3.5 text-blue-700" />
          )}
          {missingDefaultCount > 0
            ? `Inisialisasi ${missingDefaultCount} Bucket Awal`
            : 'Sinkronkan Folder Standar'}
        </button>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
          Menyiapkan 5 bucket institusi beserta struktur folder akademik bawaan di Supabase.
        </p>
      </div>

      {/* Daftar Bucket */}
      <nav aria-label="Daftar Bucket Storage" className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading && buckets.length === 0 ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-14 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <FolderPlus className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-700">
              {isConfigured ? 'Belum ada bucket di Supabase' : 'Supabase belum terhubung'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              {isConfigured
                ? 'Klik "Inisialisasi Bucket Awal" atau "Buat bucket" untuk memulai.'
                : 'Atur URL proyek Supabase Anda untuk memuat daftar bucket.'}
            </p>
          </div>
        ) : (
          buckets.map((bucket) => {
            const isActive = bucket.id === activeBucketId;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onSelectBucket(bucket.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-blue-50 text-blue-950 ring-1 ring-inset ring-blue-200'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-semibold truncate ${
                      isActive ? 'text-blue-800' : 'text-slate-900'
                    }`}
                  >
                    {bucket.name}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                    {bucket.isPublic ? 'Publik' : 'Privat'}
                  </span>
                </div>

                {bucket.description && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {bucket.description}
                  </p>
                )}

                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                  <span>{bucket.fileCount} file</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{formatBytes(bucket.totalBytes)}</span>
                </div>
              </button>
            );
          })
        )}
      </nav>
    </aside>
  );
}
