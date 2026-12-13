/**
 * Definisi tipe data utama untuk manajemen Bucket Storage institusi pendidikan.
 */

export interface InstitutionalBucketPreset {
  id: string;
  label: string;
  description: string;
  defaultFolders: string[];
}

export interface BucketSummary {
  id: string;
  name: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  fileCount: number;
  totalBytes: number;
  description?: string;
}

export interface StorageFolderItem {
  kind: 'folder';
  name: string;
  path: string; // path relatif di dalam bucket, contoh: "Data_Mahasiswa" atau "Data_Mahasiswa/2026"
  bucketId: string;
}

export interface StorageFileItem {
  kind: 'file';
  id: string;
  name: string;
  bucketId: string;
  folderPath: string; // "" jika di root bucket
  fullPath: string; // path lengkap di dalam bucket, contoh: "Data_Mahasiswa/KRS_2026.pdf"
  sizeBytes: number;
  mimeType: string;
  extension: string;
  updatedAt: string;
  createdAt: string;
  publicUrl: string;
}

export type StorageEntry = StorageFolderItem | StorageFileItem;

export type SearchScope = 'folder' | 'bucket' | 'all';

export interface ValidationFailure {
  fileName: string;
  reason: string;
}

export interface UploadBatchResult {
  uploaded: StorageFileItem[];
  rejected: ValidationFailure[];
  errors: ValidationFailure[];
}

export interface SupabaseConnectionStatus {
  isConfigured: boolean;
  urlSource: 'env' | 'runtime' | 'placeholder';
  supabaseUrl: string;
  usingFallbackKey: boolean;
}
