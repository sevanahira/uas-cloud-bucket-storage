import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  formatBytes,
  formatIndonesianDate,
  getBucketPreset,
  isPreviewableImage,
  isPreviewablePdf,
} from '../lib/fileValidation';
import {
  SearchScope,
  StorageFileItem,
  StorageFolderItem,
} from '../types/storage';

interface FileTableProps {
  activeBucketId: string | null;
  currentPath: string;
  folders: StorageFolderItem[];
  files: StorageFileItem[];
  searchResults: StorageFileItem[];
  searchQuery: string;
  searchScope: SearchScope;
  isLoading: boolean;
  isSearching: boolean;
  onNavigateFolder: (folderPath: string) => void;
  onJumpToLocation: (bucketId: string, folderPath: string) => void;
  onCreateSuggestedFolder: (folderName: string) => void;
  onPreviewFile: (file: StorageFileItem) => void;
  onDownloadFile: (file: StorageFileItem) => void;
  onDeleteFile: (file: StorageFileItem) => void;
  onDeleteFolder: (folder: StorageFolderItem) => void;
}

function getFileIcon(ext: string) {
  if (ext === 'jpg' || ext === 'jpeg') {
    return <FileImage className="w-4 h-4 text-amber-600 shrink-0" />;
  }
  if (ext === 'xlsx') {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />;
  }
  if (ext === 'pdf') {
    return <FileText className="w-4 h-4 text-red-600 shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-blue-700 shrink-0" />;
}

/**
 * Tabel utama daftar folder dan dokumen di bucket/folder aktif,
 * sekaligus menampilkan hasil pencarian terfilter beserta indikator lokasi lengkap.
 */
export function FileTable({
  activeBucketId,
  currentPath,
  folders,
  files,
  searchResults,
  searchQuery,
  searchScope,
  isLoading,
  isSearching,
  onNavigateFolder,
  onJumpToLocation,
  onCreateSuggestedFolder,
  onPreviewFile,
  onDownloadFile,
  onDeleteFile,
  onDeleteFolder,
}: FileTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isSearchMode = searchQuery.trim().length > 0;
  const displayedFiles = isSearchMode ? searchResults : files;
  const displayedFolders = isSearchMode ? [] : folders;

  const preset = activeBucketId && !currentPath ? getBucketPreset(activeBucketId) : undefined;
  const existingFolderNames = new Set(folders.map((f) => f.name));
  const missingPresetFolders = preset
    ? preset.defaultFolders.filter((name) => !existingFolderNames.has(name))
    : [];

  const handleCopyUrl = async (file: StorageFileItem) => {
    const key = `${file.bucketId}/${file.fullPath}`;
    try {
      await navigator.clipboard.writeText(file.publicUrl);
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  const parentPath = currentPath.includes('/')
    ? currentPath.slice(0, currentPath.lastIndexOf('/'))
    : '';

  if (!activeBucketId && !isSearchMode) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <FolderOpen className="w-9 h-9 text-slate-300 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-slate-900">
          Belum ada bucket aktif
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
          Pilih salah satu bucket di panel kiri, atau gunakan tombol &ldquo;Inisialisasi Bucket Awal&rdquo; untuk membuat 5 bucket standar institusi pendidikan.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Saran folder bawaan apabila berada di root bucket standar dan folder belum dibuat */}
      {!isSearchMode && missingPresetFolders.length > 0 && !isLoading && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="text-xs text-slate-600">
            <span className="font-medium text-slate-800">Folder rekomendasi untuk {activeBucketId}:</span>{' '}
            klik untuk membuat cepat di Supabase.
          </div>
          <div className="flex items-center flex-wrap gap-1.5">
            {missingPresetFolders.map((folderName) => (
              <button
                key={folderName}
                type="button"
                onClick={() => onCreateSuggestedFolder(folderName)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition-colors"
              >
                <FolderPlus className="w-3 h-3" />
                {folderName}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header status pencarian atau navigasi kembali */}
      {isSearchMode ? (
        <div className="flex items-center justify-between gap-3 text-xs text-slate-600 px-1">
          <span className="inline-flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-slate-500" />
            Hasil pencarian untuk{' '}
            <strong className="text-slate-900">&ldquo;{searchQuery.trim()}&rdquo;</strong>{' '}
            pada{' '}
            <span className="font-medium text-slate-800">
              {searchScope === 'all'
                ? 'semua bucket'
                : searchScope === 'bucket'
                  ? `bucket ${activeBucketId}`
                  : `folder ${currentPath || '/'}`}
            </span>
          </span>
          <span className="tabular-nums font-medium text-slate-700">
            {isSearching ? 'Mencari...' : `${displayedFiles.length} file ditemukan`}
          </span>
        </div>
      ) : (
        currentPath && (
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => onNavigateFolder(parentPath)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke {parentPath || activeBucketId}
            </button>
          </div>
        )
      )}

      {/* Kontainer Tabel Daftar Folder & Dokumen */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                <th scope="col" className="py-2.5 px-4">
                  Nama
                </th>
                <th scope="col" className="py-2.5 px-4">
                  Lokasi / Path
                </th>
                <th scope="col" className="py-2.5 px-4 text-right">
                  Ukuran
                </th>
                <th scope="col" className="py-2.5 px-4">
                  Tanggal &amp; Status
                </th>
                <th scope="col" className="py-2.5 px-4 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading || isSearching ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row} className="h-11">
                    <td className="px-4 py-2.5" colSpan={5}>
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))
              ) : displayedFolders.length === 0 && displayedFiles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-800">
                      {isSearchMode
                        ? 'Tidak ada dokumen yang cocok dengan kata kunci pencarian'
                        : 'Folder ini belum berisi dokumen'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {isSearchMode
                        ? 'Coba ubah kata kunci atau perluas cakupan pencarian ke "Semua bucket".'
                        : 'Unggah file PDF, DOCX, XLSX, atau JPG melalui tombol Unggah atau area drag-and-drop di atas.'}
                    </p>
                  </td>
                </tr>
              ) : (
                <>
                  {/* Baris Folder */}
                  {displayedFolders.map((folder) => (
                    <tr
                      key={folder.path}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onNavigateFolder(folder.path)}
                          className="inline-flex items-center gap-2.5 font-medium text-slate-900 hover:text-blue-700 text-left transition-colors"
                        >
                          <Folder className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="truncate max-w-[260px] sm:max-w-xs">
                            {folder.name}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                        {folder.bucketId}/{folder.path}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-400 tabular-nums">
                        —
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        Folder · Aktif
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onNavigateFolder(folder.path)}
                            className="px-2.5 py-1 rounded text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors"
                          >
                            Buka
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFolder(folder)}
                            title={`Hapus folder ${folder.name}`}
                            aria-label={`Hapus folder ${folder.name}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Baris Dokumen */}
                  {displayedFiles.map((file) => {
                    const canPreview =
                      isPreviewableImage(file.extension) || isPreviewablePdf(file.extension);
                    const locationLabel = file.folderPath
                      ? `${file.bucketId}/${file.folderPath}`
                      : `${file.bucketId}/`;
                    const isCopied = copiedId === `${file.bucketId}/${file.fullPath}` || copiedId === file.fullPath;

                    return (
                      <tr
                        key={`${file.bucketId}/${file.fullPath}`}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {getFileIcon(file.extension)}
                            <button
                              type="button"
                              onClick={() => onPreviewFile(file)}
                              className="font-medium text-slate-900 hover:text-blue-700 truncate max-w-[240px] sm:max-w-xs text-left transition-colors"
                              title={file.name}
                            >
                              {file.name}
                            </button>
                            <span className="font-mono text-[11px] text-slate-400 uppercase shrink-0">
                              {file.extension || 'file'}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-2.5">
                          {isSearchMode ? (
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToLocation(file.bucketId, file.folderPath)
                              }
                              className="font-mono text-xs text-blue-700 hover:underline truncate max-w-[240px] block text-left"
                              title={`Buka lokasi ${locationLabel}`}
                            >
                              {locationLabel}
                            </button>
                          ) : (
                            <span
                              className="font-mono text-xs text-slate-500 truncate max-w-[240px] block"
                              title={locationLabel}
                            >
                              {locationLabel}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatBytes(file.sizeBytes)}
                        </td>

                        <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          <span>Publik</span>
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span>{formatIndonesianDate(file.updatedAt || file.createdAt)}</span>
                        </td>

                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onPreviewFile(file)}
                              title={
                                canPreview
                                  ? 'Buka preview dokumen'
                                  : 'Lihat detail & tautan dokumen'
                              }
                              aria-label={`Preview ${file.name}`}
                              className="p-1.5 rounded text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDownloadFile(file)}
                              title="Unduh file"
                              aria-label={`Unduh ${file.name}`}
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyUrl(file)}
                              title="Salin URL akses publik"
                              aria-label={`Salin URL ${file.name}`}
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteFile(file)}
                              title="Hapus file"
                              aria-label={`Hapus ${file.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
