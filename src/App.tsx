import { AlertTriangle, CheckCircle2, Settings, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DropZone } from './components/DropZone';
import { FileTable } from './components/FileTable';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  DeleteTarget,
  FilePreviewModal,
  SupabaseSetupModal,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { Toolbar } from './components/Toolbar';
import {
  createBucketInSupabase,
  createFolderInSupabase,
  deleteBucketForce,
  deleteFileInSupabase,
  deleteFolderRecursive,
  downloadFileFromSupabase,
  listBucketsWithStats,
  listFolderContents,
  searchFilesInSupabase,
  seedInstitutionalBuckets,
  uploadValidatedFiles,
} from './lib/storageService';
import { getSupabaseConfig } from './lib/supabase';
import {
  BucketSummary,
  SearchScope,
  StorageFileItem,
  StorageFolderItem,
  ValidationFailure,
} from './types/storage';

/**
 * Komponen utama aplikasi manajemen Bucket Storage institusi pendidikan.
 * Seluruh operasi terhubung langsung ke Supabase Storage API.
 */
export default function App() {
  const [configVersion, setConfigVersion] = useState(0);
  const connectionStatus = useMemo(
    () => getSupabaseConfig().status,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configVersion]
  );

  // State daftar bucket & bucket/folder aktif
  const [buckets, setBuckets] = useState<BucketSummary[]>([]);
  const [activeBucketId, setActiveBucketId] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>('');

  // State isi folder aktif
  const [folders, setFolders] = useState<StorageFolderItem[]>([]);
  const [files, setFiles] = useState<StorageFileItem[]>([]);

  // State pencarian
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('bucket');
  const [searchResults, setSearchResults] = useState<StorageFileItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // State loading & feedback
  const [isBucketsLoading, setIsBucketsLoading] = useState(false);
  const [isContentsLoading, setIsContentsLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isMutatingModal, setIsMutatingModal] = useState(false);

  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<ValidationFailure[]>([]);
  const [lastUploadedCount, setLastUploadedCount] = useState(0);

  // State modal
  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<StorageFileItem | null>(null);

  const [pendingDelete, setPendingDelete] = useState<{
    target: DeleteTarget;
    action: () => Promise<void>;
  } | null>(null);

  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === activeBucketId) ?? null,
    [buckets, activeBucketId]
  );

  /**
   * Memuat daftar seluruh bucket dari Supabase beserta jumlah file & total kapasitas.
   */
  const loadBuckets = useCallback(
    async (preferredBucketId?: string | null) => {
      if (!connectionStatus.isConfigured) {
        setBuckets([]);
        setActiveBucketId(null);
        setFolders([]);
        setFiles([]);
        return;
      }

      setIsBucketsLoading(true);
      setGlobalError(null);
      try {
        const loaded = await listBucketsWithStats();
        setBuckets(loaded);

        setActiveBucketId((prev) => {
          const candidate = preferredBucketId !== undefined ? preferredBucketId : prev;
          if (candidate && loaded.some((b) => b.id === candidate)) {
            return candidate;
          }
          return loaded[0]?.id ?? null;
        });
      } catch (err) {
        setGlobalError(
          err instanceof Error ? err.message : 'Gagal memuat daftar bucket dari Supabase.'
        );
      } finally {
        setIsBucketsLoading(false);
      }
    },
    [connectionStatus.isConfigured]
  );

  /**
   * Memuat daftar folder dan dokumen pada bucket & path aktif.
   */
  const loadContents = useCallback(
    async (bucketId: string | null, folderPath: string) => {
      if (!bucketId || !connectionStatus.isConfigured) {
        setFolders([]);
        setFiles([]);
        return;
      }

      setIsContentsLoading(true);
      setGlobalError(null);
      try {
        const result = await listFolderContents(bucketId, folderPath);
        setFolders(result.folders);
        setFiles(result.files);
      } catch (err) {
        setGlobalError(
          err instanceof Error ? err.message : 'Gagal memuat isi folder dari Supabase.'
        );
      } finally {
        setIsContentsLoading(false);
      }
    },
    [connectionStatus.isConfigured]
  );

  useEffect(() => {
    void loadBuckets();
  }, [loadBuckets]);

  useEffect(() => {
    void loadContents(activeBucketId, currentPath);
  }, [activeBucketId, currentPath, loadContents]);

  /**
   * Menjalankan pencarian dokumen langsung ke Supabase Storage dengan debounce singkat.
   */
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || !connectionStatus.isConfigured) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const results = await searchFilesInSupabase({
          query: trimmed,
          scope: searchScope,
          activeBucketId,
          activeFolderPath: currentPath,
          allBucketIds: buckets.map((b) => b.id),
        });
        if (!cancelled) {
          setSearchResults(results);
        }
      } catch (err) {
        if (!cancelled) {
          setGlobalError(
            err instanceof Error ? err.message : 'Gagal mencari dokumen di Supabase.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    searchQuery,
    searchScope,
    activeBucketId,
    currentPath,
    buckets,
    connectionStatus.isConfigured,
  ]);

  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setCurrentPath('');
    setUploadErrors([]);
    setLastUploadedCount(0);
  };

  const handleNavigatePath = (path: string) => {
    setCurrentPath(path);
    setUploadErrors([]);
    setLastUploadedCount(0);
  };

  const handleJumpToLocation = (bucketId: string, folderPath: string) => {
    setActiveBucketId(bucketId);
    setCurrentPath(folderPath);
    setSearchQuery('');
  };

  const handleSeedDefaultBuckets = async () => {
    setIsSeeding(true);
    setGlobalError(null);
    setGlobalNotice(null);
    try {
      const summary = await seedInstitutionalBuckets();
      await loadBuckets(activeBucketId ?? 'bucket-akademik');
      await loadContents(activeBucketId ?? 'bucket-akademik', '');
      setGlobalNotice(
        summary.createdBuckets.length > 0
          ? `Berhasil membuat ${summary.createdBuckets.length} bucket awal (${summary.createdBuckets.join(', ')}) beserta struktur folder standarnya.`
          : `Seluruh 5 bucket institusi sudah tersedia dan ${summary.createdFolders} folder standar telah disinkronkan.`
      );
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Gagal menginisialisasi bucket awal.'
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const handleCreateBucket = async (
    bucketId: string,
    isPublic: boolean,
    seedFolders: boolean
  ) => {
    setIsMutatingModal(true);
    try {
      await createBucketInSupabase(bucketId, {
        isPublic,
        seedPresetFolders: seedFolders,
      });
      setCurrentPath('');
      await loadBuckets(bucketId);
      setGlobalNotice(`Bucket "${bucketId}" berhasil dibuat di Supabase.`);
    } finally {
      setIsMutatingModal(false);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucketId) return;
    setIsMutatingModal(true);
    try {
      await createFolderInSupabase(activeBucketId, currentPath, folderName);
      await loadContents(activeBucketId, currentPath);
      setGlobalNotice(`Folder "${folderName}" berhasil dibuat.`);
    } finally {
      setIsMutatingModal(false);
    }
  };

  const handleCreateSuggestedFolder = async (folderName: string) => {
    if (!activeBucketId) return;
    setGlobalError(null);
    try {
      await createFolderInSupabase(activeBucketId, '', folderName);
      await loadContents(activeBucketId, currentPath);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : `Gagal membuat folder "${folderName}".`
      );
    }
  };

  const handleFilesSelected = async (selectedFiles: File[]) => {
    if (!activeBucketId) return;
    setIsUploading(true);
    setGlobalError(null);
    setUploadErrors([]);
    setLastUploadedCount(0);

    try {
      const result = await uploadValidatedFiles(
        activeBucketId,
        currentPath,
        selectedFiles
      );
      setLastUploadedCount(result.uploaded.length);
      setUploadErrors([...result.rejected, ...result.errors]);

      if (result.uploaded.length > 0) {
        await Promise.all([
          loadContents(activeBucketId, currentPath),
          loadBuckets(activeBucketId),
        ]);
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah file.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleRequestDeleteBucket = () => {
    if (!activeBucket) return;
    const targetId = activeBucket.id;
    setPendingDelete({
      target: {
        type: 'bucket',
        title: `Hapus bucket "${targetId}"?`,
        description:
          activeBucket.fileCount > 0
            ? `Bucket ini berisi ${activeBucket.fileCount} dokumen. Seluruh folder dan file di dalamnya akan dihapus permanen dari Supabase Storage.`
            : 'Bucket ini akan dihapus permanen dari Supabase Storage.',
        confirmLabel: 'Ya, Hapus Bucket',
      },
      action: async () => {
        await deleteBucketForce(targetId);
        setCurrentPath('');
        await loadBuckets(null);
        setGlobalNotice(`Bucket "${targetId}" berhasil dihapus.`);
      },
    });
  };

  const handleRequestDeleteFolder = (folder: StorageFolderItem) => {
    setPendingDelete({
      target: {
        type: 'folder',
        title: `Hapus folder "${folder.name}"?`,
        description: `Seluruh dokumen di dalam folder "${folder.path}" akan ikut terhapus secara permanen dari bucket "${folder.bucketId}".`,
        confirmLabel: 'Ya, Hapus Folder',
      },
      action: async () => {
        await deleteFolderRecursive(folder.bucketId, folder.path);
        await Promise.all([
          loadContents(folder.bucketId, currentPath),
          loadBuckets(folder.bucketId),
        ]);
        setGlobalNotice(`Folder "${folder.name}" berhasil dihapus.`);
      },
    });
  };

  const handleRequestDeleteFile = (file: StorageFileItem) => {
    setPendingDelete({
      target: {
        type: 'file',
        title: `Hapus dokumen "${file.name}"?`,
        description: `Dokumen di lokasi "${file.bucketId}/${file.fullPath}" akan dihapus permanen dari Supabase Storage.`,
        confirmLabel: 'Ya, Hapus Dokumen',
      },
      action: async () => {
        await deleteFileInSupabase(file.bucketId, file.fullPath);
        await Promise.all([
          loadContents(activeBucketId, currentPath),
          loadBuckets(activeBucketId),
        ]);
        if (searchQuery.trim()) {
          setSearchResults((prev) =>
            prev.filter(
              (item) =>
                !(item.bucketId === file.bucketId && item.fullPath === file.fullPath)
            )
          );
        }
        setGlobalNotice(`Dokumen "${file.name}" berhasil dihapus.`);
      },
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsMutatingModal(true);
    setGlobalError(null);
    try {
      await pendingDelete.action();
      setPendingDelete(null);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Gagal menghapus data di Supabase.'
      );
      setPendingDelete(null);
    } finally {
      setIsMutatingModal(false);
    }
  };

  const handleDownloadFile = async (file: StorageFileItem) => {
    try {
      await downloadFileFromSupabase(file);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : `Gagal mengunduh "${file.name}".`
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: satu baris rapi dengan judul brand, status koneksi, dan tombol setup */}
      <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-8 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          EduBucket
        </span>

        <div className="hidden md:flex items-center gap-4 text-xs text-slate-500 min-w-0">
          <span className="truncate">
            Penyimpanan Dokumen Publik Institusi Pendidikan
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-700 truncate">
            {connectionStatus.isConfigured
              ? new URL(connectionStatus.supabaseUrl).host
              : 'URL Supabase belum diatur'}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsSetupModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <Settings className="w-3.5 h-3.5 text-slate-600" />
            Konfigurasi Supabase
          </button>
        </div>
      </header>

      {/* Workspace 2 Kolom: Panel Kiri Daftar Bucket + Panel Kanan Explorer */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <Sidebar
          buckets={buckets}
          activeBucketId={activeBucketId}
          isLoading={isBucketsLoading}
          isSeeding={isSeeding}
          isConfigured={connectionStatus.isConfigured}
          onSelectBucket={handleSelectBucket}
          onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
          onSeedDefaultBuckets={handleSeedDefaultBuckets}
          onRefresh={() => {
            void loadBuckets(activeBucketId);
            void loadContents(activeBucketId, currentPath);
          }}
        />

        <main className="flex-1 flex flex-col min-w-0">
          <Toolbar
            activeBucket={activeBucket}
            currentPath={currentPath}
            searchQuery={searchQuery}
            searchScope={searchScope}
            isUploading={isUploading}
            onNavigatePath={handleNavigatePath}
            onSearchQueryChange={setSearchQuery}
            onSearchScopeChange={setSearchScope}
            onOpenNewFolder={() => setIsCreateFolderOpen(true)}
            onFilesSelected={handleFilesSelected}
            onOpenDeleteBucket={handleRequestDeleteBucket}
          />

          <div className="flex-1 p-5 space-y-4 overflow-y-auto">
            {/* Banner panduan apabila VITE_SUPABASE_URL belum diisi */}
            {!connectionStatus.isConfigured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-950 space-y-1">
                    <p className="font-semibold text-sm">
                      Hubungkan Proyek Supabase Anda untuk Memulai
                    </p>
                    <p className="text-amber-900 leading-relaxed">
                      <span className="font-mono">VITE_SUPABASE_URL</span> belum diatur. Klik tombol di samping untuk memasukkan URL proyek Supabase dan menyalin SQL policy akses publik, atau lengkapi file <span className="font-mono">.env</span>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSetupModalOpen(true)}
                  className="px-4 py-2 rounded-lg bg-amber-700 text-white text-xs font-medium hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Atur URL &amp; Panduan Setup
                </button>
              </div>
            )}

            {/* Banner Error Global dari Supabase */}
            {globalError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-900"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium leading-relaxed">{globalError}</p>
                    <button
                      type="button"
                      onClick={() => setIsSetupModalOpen(true)}
                      className="text-red-800 underline font-medium hover:text-red-950"
                    >
                      Buka Panduan Setup &amp; Policy SQL Supabase
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalError(null)}
                  aria-label="Tutup pesan kesalahan"
                  className="text-red-700 hover:text-red-950 p-0.5 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Banner Notifikasi Sukses Operasi */}
            {globalNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{globalNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalNotice(null)}
                  aria-label="Tutup pemberitahuan"
                  className="text-emerald-700 hover:text-emerald-950 p-0.5 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Area Drag & Drop Unggah File */}
            <DropZone
              activeBucketId={activeBucketId}
              currentPath={currentPath}
              isUploading={isUploading}
              uploadErrors={uploadErrors}
              lastUploadedCount={lastUploadedCount}
              onFilesDropped={handleFilesSelected}
              onDismissFeedback={() => {
                setUploadErrors([]);
                setLastUploadedCount(0);
              }}
            />

            {/* Tabel Daftar Folder & Dokumen / Hasil Pencarian */}
            <FileTable
              activeBucketId={activeBucketId}
              currentPath={currentPath}
              folders={folders}
              files={files}
              searchResults={searchResults}
              searchQuery={searchQuery}
              searchScope={searchScope}
              isLoading={isContentsLoading}
              isSearching={isSearching}
              onNavigateFolder={handleNavigatePath}
              onJumpToLocation={handleJumpToLocation}
              onCreateSuggestedFolder={handleCreateSuggestedFolder}
              onPreviewFile={setPreviewFile}
              onDownloadFile={handleDownloadFile}
              onDeleteFile={handleRequestDeleteFile}
              onDeleteFolder={handleRequestDeleteFolder}
            />
          </div>
        </main>
      </div>

      {/* Modal-modal Interaktif */}
      <CreateBucketModal
        isOpen={isCreateBucketOpen}
        existingBucketIds={buckets.map((b) => b.id)}
        isSubmitting={isMutatingModal}
        onClose={() => setIsCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        activeBucketId={activeBucketId}
        currentPath={currentPath}
        isSubmitting={isMutatingModal}
        onClose={() => setIsCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <ConfirmDeleteModal
        target={pendingDelete?.target ?? null}
        isDeleting={isMutatingModal}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
      />

      <SupabaseSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
        onSavedConfig={() => setConfigVersion((v) => v + 1)}
      />
    </div>
  );
}
