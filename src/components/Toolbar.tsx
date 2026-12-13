import {
  ChevronRight,
  FolderPlus,
  Home,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { ACCEPTED_FILE_INPUT } from '../lib/fileValidation';
import { BucketSummary, SearchScope } from '../types/storage';

interface ToolbarProps {
  activeBucket: BucketSummary | null;
  currentPath: string;
  searchQuery: string;
  searchScope: SearchScope;
  isUploading: boolean;
  onNavigatePath: (path: string) => void;
  onSearchQueryChange: (q: string) => void;
  onSearchScopeChange: (scope: SearchScope) => void;
  onOpenNewFolder: () => void;
  onFilesSelected: (files: File[]) => void;
  onOpenDeleteBucket: () => void;
}

/**
 * Toolbar utama panel kanan: breadcrumb bucket/folder aktif, kolom pencarian "Cari nama...",
 * tombol "Folder baru", "Unggah file", dan "Hapus bucket".
 */
export function Toolbar({
  activeBucket,
  currentPath,
  searchQuery,
  searchScope,
  isUploading,
  onNavigatePath,
  onSearchQueryChange,
  onSearchScopeChange,
  onOpenNewFolder,
  onFilesSelected,
  onOpenDeleteBucket,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pathSegments = currentPath ? currentPath.split('/').filter(Boolean) : [];

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (fileList && fileList.length > 0) {
      onFilesSelected(Array.from(fileList));
    }
    e.target.value = '';
  };

  return (
    <div className="bg-white border-b border-slate-200 px-5 py-4 space-y-3.5">
      {/* Baris atas: Breadcrumb path aktif + Tombol Aksi */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="min-w-0">
          {activeBucket ? (
            <nav aria-label="Lokasi folder aktif" className="flex items-center flex-wrap gap-1 text-sm">
              <button
                type="button"
                onClick={() => onNavigatePath('')}
                className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-900 hover:text-blue-700 transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-slate-500" />
                {activeBucket.name}
              </button>

              {pathSegments.map((segment, index) => {
                const segmentPath = pathSegments.slice(0, index + 1).join('/');
                const isLast = index === pathSegments.length - 1;
                return (
                  <span key={segmentPath} className="inline-flex items-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => onNavigatePath(segmentPath)}
                      className={`font-mono text-sm transition-colors ${
                        isLast
                          ? 'font-semibold text-blue-700'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {segment}
                    </button>
                  </span>
                );
              })}
            </nav>
          ) : (
            <p className="text-sm font-medium text-slate-500">
              Pilih atau buat bucket pada panel sebelah kiri
            </p>
          )}

          {activeBucket?.description && (
            <p className="text-xs text-slate-500 mt-0.5">{activeBucket.description}</p>
          )}
        </div>

        {/* Tombol aksi utama: Folder baru, Unggah file, Hapus bucket */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNewFolder}
            disabled={!activeBucket}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <FolderPlus className="w-4 h-4 text-slate-600" />
            Folder baru
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_FILE_INPUT}
            onChange={handleFileInputChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={!activeBucket || isUploading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <Upload className="w-4 h-4" />
            {isUploading ? 'Mengunggah...' : 'Unggah file'}
          </button>

          <button
            type="button"
            onClick={onOpenDeleteBucket}
            disabled={!activeBucket}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-medium hover:bg-red-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-600"
          >
            <Trash2 className="w-4 h-4" />
            Hapus bucket
          </button>
        </div>
      </div>

      {/* Baris kedua: Kolom pencarian "Cari nama..." & pemilih cakupan */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Cari nama..."
            aria-label="Cari nama dokumen"
            className="w-full pl-9 pr-9 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label="Bersihkan pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented control cakupan pencarian */}
        <div
          role="group"
          aria-label="Cakupan pencarian"
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start sm:self-auto"
        >
          {(
            [
              { id: 'folder', label: 'Folder ini' },
              { id: 'bucket', label: 'Bucket ini' },
              { id: 'all', label: 'Semua bucket' },
            ] as const
          ).map((opt) => {
            const active = searchScope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSearchScopeChange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
