import {
  BucketSummary,
  SearchScope,
  StorageFileItem,
  StorageFolderItem,
  UploadBatchResult,
  ValidationFailure,
} from '../types/storage';
import {
  EMPTY_FOLDER_PLACEHOLDER,
  getBucketPreset,
  getFileExtension,
  INITIAL_INSTITUTION_BUCKETS,
  sanitizeObjectName,
  validateUploadFile,
} from './fileValidation';
import { getSupabaseClient, getSupabaseConfig } from './supabase';

/**
 * Meng-encode setiap segmen path pada URL publik Supabase Storage secara aman
 * (misalnya nama folder/file berspasi seperti "Data Nilai") tanpa double-encoding.
 */
export function encodePublicStorageUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.pathname = parsed.pathname
      .split('/')
      .map((segment) => {
        if (!segment) return '';
        try {
          return encodeURIComponent(decodeURIComponent(segment));
        } catch {
          return encodeURIComponent(segment);
        }
      })
      .join('/');
    return parsed.toString();
  } catch {
    return encodeURI(rawUrl);
  }
}

function getSafePublicUrl(bucketId: string, objectPath: string): string {
  const supabase = getSupabaseClient();
  const { data: pub } = supabase.storage.from(bucketId).getPublicUrl(objectPath);
  return encodePublicStorageUrl(pub.publicUrl);
}

/**
 * Menerjemahkan error mentah dari Supabase Storage menjadi pesan bahasa Indonesia
 * yang jelas beserta arahan perbaikan apabila terkait URL atau RLS policy.
 */
export function formatSupabaseError(error: unknown, context?: string): string {
  const { status } = getSupabaseConfig();
  if (!status.isConfigured) {
    return 'URL Proyek Supabase (VITE_SUPABASE_URL) belum diatur. Silakan isi URL proyek Supabase Anda melalui tombol "Konfigurasi Supabase" di pojok kanan atas atau file .env.';
  }

  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error || 'Terjadi kesalahan pada Supabase Storage.');

  const lower = rawMessage.toLowerCase();

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('enotfound')) {
    return `Gagal terhubung ke server Supabase (${status.supabaseUrl}). Periksa kembali URL proyek atau koneksi internet Anda.`;
  }

  if (lower.includes('row-level security') || lower.includes('violates row-level security') || lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not allowed')) {
    return `Akses ditolak oleh policy keamanan Supabase (RLS)${context ? ` saat ${context}` : ''}. Pastikan Anda sudah menjalankan script SQL policy akses publik pada storage.buckets dan storage.objects (lihat Panduan Setup).`;
  }

  if (lower.includes('already exists') || lower.includes('duplicate')) {
    return `Data sudah ada di Supabase${context ? ` (${context})` : ''}: ${rawMessage}`;
  }

  if (lower.includes('bucket not found')) {
    return 'Bucket tidak ditemukan di proyek Supabase Anda.';
  }

  return context ? `${context}: ${rawMessage}` : rawMessage;
}

/**
 * Mengambil seluruh object path secara rekursif di dalam satu bucket.
 * Jika includePlaceholders = false, file .emptyFolderPlaceholder dilewati.
 */
async function collectBucketEntriesRecursive(
  bucketId: string,
  prefix = '',
  includePlaceholders = false
): Promise<{ files: StorageFileItem[]; rawPaths: string[] }> {
  const supabase = getSupabaseClient();
  const files: StorageFileItem[] = [];
  const rawPaths: string[] = [];

  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase.storage.from(bucketId).list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(formatSupabaseError(error, `membaca isi bucket "${bucketId}"`));
    }

    if (!data || data.length === 0) break;

    for (const item of data) {
      const itemPath = prefix ? `${prefix}/${item.name}` : item.name;

      // Di Supabase Storage, folder ditandai oleh id === null
      if (item.id === null) {
        const subResult = await collectBucketEntriesRecursive(
          bucketId,
          itemPath,
          includePlaceholders
        );
        files.push(...subResult.files);
        rawPaths.push(...subResult.rawPaths);
        continue;
      }

      rawPaths.push(itemPath);

      if (!includePlaceholders && item.name === EMPTY_FOLDER_PLACEHOLDER) {
        continue;
      }

      const sizeBytes = Number(item.metadata?.size ?? 0);
      const mimeType = String(item.metadata?.mimetype ?? '');
      const publicUrl = getSafePublicUrl(bucketId, itemPath);

      files.push({
        kind: 'file',
        id: item.id,
        name: item.name,
        bucketId,
        folderPath: prefix,
        fullPath: itemPath,
        sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
        mimeType,
        extension: getFileExtension(item.name),
        updatedAt: item.updated_at || item.created_at || '',
        createdAt: item.created_at || '',
        publicUrl,
      });
    }

    if (data.length < pageSize) break;
    offset += pageSize;
  }

  return { files, rawPaths };
}

/**
 * Mengambil seluruh daftar bucket dari Supabase Storage beserta jumlah file dan total kapasitas terpakai.
 */
export async function listBucketsWithStats(): Promise<BucketSummary[]> {
  const { status } = getSupabaseConfig();
  if (!status.isConfigured) {
    throw new Error(formatSupabaseError(new Error('Not configured')));
  }

  const supabase = getSupabaseClient();
  const { data: buckets, error } = await supabase.storage.listBuckets();

  if (error) {
    throw new Error(formatSupabaseError(error, 'mengambil daftar bucket'));
  }

  if (!buckets || buckets.length === 0) {
    return [];
  }

  const summaries = await Promise.all(
    buckets.map(async (bucket) => {
      let fileCount = 0;
      let totalBytes = 0;
      try {
        const { files } = await collectBucketEntriesRecursive(bucket.id, '', false);
        fileCount = files.length;
        totalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);
      } catch {
        // Apabila policy baca object belum aktif pada bucket tertentu, tetap tampilkan bucket-nya
        fileCount = 0;
        totalBytes = 0;
      }

      const preset = getBucketPreset(bucket.id);

      return {
        id: bucket.id,
        name: bucket.name,
        isPublic: Boolean(bucket.public),
        createdAt: bucket.created_at,
        updatedAt: bucket.updated_at,
        fileCount,
        totalBytes,
        description: preset?.description,
      } satisfies BucketSummary;
    })
  );

  // Urutkan bucket standar institusi terlebih dahulu, diikuti bucket kustom secara alfabetis
  const presetOrder = new Map(
    INITIAL_INSTITUTION_BUCKETS.map((preset, idx) => [preset.id, idx])
  );

  return summaries.sort((a, b) => {
    const orderA = presetOrder.get(a.id);
    const orderB = presetOrder.get(b.id);
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
    if (orderA !== undefined) return -1;
    if (orderB !== undefined) return 1;
    return a.name.localeCompare(b.name, 'id');
  });
}

/**
 * Membuat bucket baru di Supabase Storage (default: akses publik) dan opsional membuat folder awal.
 */
export async function createBucketInSupabase(
  bucketId: string,
  options?: { isPublic?: boolean; seedPresetFolders?: boolean }
): Promise<void> {
  const supabase = getSupabaseClient();
  const isPublic = options?.isPublic ?? true;

  const { error } = await supabase.storage.createBucket(bucketId, {
    public: isPublic,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, `membuat bucket "${bucketId}"`));
  }

  if (options?.seedPresetFolders) {
    const preset = getBucketPreset(bucketId);
    if (preset) {
      for (const folderName of preset.defaultFolders) {
        await createFolderInSupabase(bucketId, '', folderName);
      }
    }
  }
}

/**
 * Menginisialisasi seluruh 5 bucket standar institusi pendidikan beserta struktur folder awalnya.
 */
export async function seedInstitutionalBuckets(): Promise<{
  createdBuckets: string[];
  skippedBuckets: string[];
  createdFolders: number;
}> {
  const supabase = getSupabaseClient();
  const { data: existingBuckets, error } = await supabase.storage.listBuckets();

  if (error) {
    throw new Error(formatSupabaseError(error, 'memeriksa daftar bucket'));
  }

  const existingIds = new Set((existingBuckets ?? []).map((b) => b.id));
  const createdBuckets: string[] = [];
  const skippedBuckets: string[] = [];
  let createdFolders = 0;

  for (const preset of INITIAL_INSTITUTION_BUCKETS) {
    if (!existingIds.has(preset.id)) {
      const { error: createErr } = await supabase.storage.createBucket(preset.id, {
        public: true,
      });
      if (createErr) {
        throw new Error(formatSupabaseError(createErr, `membuat bucket "${preset.id}"`));
      }
      createdBuckets.push(preset.id);
    } else {
      skippedBuckets.push(preset.id);
    }

    // Pastikan setiap folder awal tersedia di dalam bucket
    for (const folderName of preset.defaultFolders) {
      const placeholderPath = `${folderName}/${EMPTY_FOLDER_PLACEHOLDER}`;
      const { error: folderErr } = await supabase.storage
        .from(preset.id)
        .upload(placeholderPath, new Blob([''], { type: 'text/plain' }), {
          upsert: true,
          contentType: 'text/plain',
        });

      if (!folderErr) {
        createdFolders += 1;
      }
    }
  }

  return { createdBuckets, skippedBuckets, createdFolders };
}

/**
 * Menghapus bucket secara penuh: mengosongkan seluruh isi objek terlebih dahulu
 * (karena Supabase Storage melarang penghapusan bucket yang masih berisi file), lalu menghapus bucket.
 */
export async function deleteBucketForce(bucketId: string): Promise<void> {
  const supabase = getSupabaseClient();

  const { rawPaths } = await collectBucketEntriesRecursive(bucketId, '', true);

  // Hapus objek per batch 100 item
  for (let i = 0; i < rawPaths.length; i += 100) {
    const batch = rawPaths.slice(i, i + 100);
    const { error: removeError } = await supabase.storage.from(bucketId).remove(batch);
    if (removeError) {
      throw new Error(
        formatSupabaseError(removeError, `mengosongkan isi bucket "${bucketId}"`)
      );
    }
  }

  const { error: deleteError } = await supabase.storage.deleteBucket(bucketId);
  if (deleteError) {
    throw new Error(formatSupabaseError(deleteError, `menghapus bucket "${bucketId}"`));
  }
}

/**
 * Mengambil daftar folder dan file pada path tertentu di dalam sebuah bucket.
 */
export async function listFolderContents(
  bucketId: string,
  folderPath = ''
): Promise<{ folders: StorageFolderItem[]; files: StorageFileItem[] }> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.storage.from(bucketId).list(folderPath, {
    limit: 1000,
    sortBy: { column: 'name', order: 'asc' },
  });

  if (error) {
    throw new Error(formatSupabaseError(error, `membuka folder "${folderPath || '/'}"`));
  }

  const folders: StorageFolderItem[] = [];
  const files: StorageFileItem[] = [];

  for (const item of data ?? []) {
    if (item.id === null) {
      const childPath = folderPath ? `${folderPath}/${item.name}` : item.name;
      folders.push({
        kind: 'folder',
        name: item.name,
        path: childPath,
        bucketId,
      });
      continue;
    }

    if (item.name === EMPTY_FOLDER_PLACEHOLDER) {
      continue;
    }

    const fullPath = folderPath ? `${folderPath}/${item.name}` : item.name;
    const sizeBytes = Number(item.metadata?.size ?? 0);
    const mimeType = String(item.metadata?.mimetype ?? '');
    const publicUrl = getSafePublicUrl(bucketId, fullPath);

    files.push({
      kind: 'file',
      id: item.id,
      name: item.name,
      bucketId,
      folderPath,
      fullPath,
      sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
      mimeType,
      extension: getFileExtension(item.name),
      updatedAt: item.updated_at || item.created_at || '',
      createdAt: item.created_at || '',
      publicUrl,
    });
  }

  return { folders, files };
}

/**
 * Membuat folder baru dengan mengunggah file penanda .emptyFolderPlaceholder ke Supabase Storage.
 */
export async function createFolderInSupabase(
  bucketId: string,
  parentFolderPath: string,
  folderName: string
): Promise<string> {
  const supabase = getSupabaseClient();
  const cleanName = folderName.trim();
  const newFolderPath = parentFolderPath ? `${parentFolderPath}/${cleanName}` : cleanName;
  const placeholderPath = `${newFolderPath}/${EMPTY_FOLDER_PLACEHOLDER}`;

  const { error } = await supabase.storage
    .from(bucketId)
    .upload(placeholderPath, new Blob([''], { type: 'text/plain' }), {
      upsert: true,
      contentType: 'text/plain',
    });

  if (error) {
    throw new Error(formatSupabaseError(error, `membuat folder "${cleanName}"`));
  }

  return newFolderPath;
}

/**
 * Menghapus folder beserta seluruh file di dalamnya.
 */
export async function deleteFolderRecursive(
  bucketId: string,
  folderPath: string
): Promise<void> {
  const supabase = getSupabaseClient();
  const { rawPaths } = await collectBucketEntriesRecursive(bucketId, folderPath, true);

  if (rawPaths.length === 0) return;

  for (let i = 0; i < rawPaths.length; i += 100) {
    const batch = rawPaths.slice(i, i + 100);
    const { error } = await supabase.storage.from(bucketId).remove(batch);
    if (error) {
      throw new Error(formatSupabaseError(error, `menghapus folder "${folderPath}"`));
    }
  }
}

/**
 * Memvalidasi dan mengunggah sekumpulan file ke bucket/folder aktif di Supabase Storage.
 */
export async function uploadValidatedFiles(
  bucketId: string,
  folderPath: string,
  files: File[]
): Promise<UploadBatchResult> {
  const supabase = getSupabaseClient();
  const uploaded: StorageFileItem[] = [];
  const rejected: ValidationFailure[] = [];
  const errors: ValidationFailure[] = [];

  for (const file of files) {
    const validationError = validateUploadFile(file);
    if (validationError) {
      rejected.push(validationError);
      continue;
    }

    const safeFileName = sanitizeObjectName(file.name);
    const objectPath = folderPath ? `${folderPath}/${safeFileName}` : safeFileName;

    const { error } = await supabase.storage.from(bucketId).upload(objectPath, file, {
      upsert: true,
      contentType: file.type || undefined,
    });

    if (error) {
      errors.push({
        fileName: file.name,
        reason: formatSupabaseError(error, `mengunggah "${file.name}"`),
      });
      continue;
    }

    const publicUrl = getSafePublicUrl(bucketId, objectPath);
    const nowIso = new Date().toISOString();

    uploaded.push({
      kind: 'file',
      id: objectPath,
      name: safeFileName,
      bucketId,
      folderPath,
      fullPath: objectPath,
      sizeBytes: file.size,
      mimeType: file.type,
      extension: getFileExtension(safeFileName),
      updatedAt: nowIso,
      createdAt: nowIso,
      publicUrl,
    });
  }

  return { uploaded, rejected, errors };
}

/**
 * Menghapus satu file dari Supabase Storage.
 */
export async function deleteFileInSupabase(
  bucketId: string,
  fullPath: string
): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.storage.from(bucketId).remove([fullPath]);
  if (error) {
    throw new Error(formatSupabaseError(error, `menghapus file "${fullPath}"`));
  }
}

/**
 * Mengunduh file langsung dari Supabase Storage atau membuka public URL sebagai fallback.
 */
export async function downloadFileFromSupabase(file: StorageFileItem): Promise<void> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(file.bucketId)
    .download(file.fullPath);

  if (error || !data) {
    // Fallback mengunduh melalui URL publik apabila download blob gagal
    const link = document.createElement('a');
    link.href = `${file.publicUrl}?download=${encodeURIComponent(file.name)}`;
    link.download = file.name;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  const blobUrl = URL.createObjectURL(data);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

/**
 * Mencari dokumen berdasarkan nama pada cakupan folder aktif, bucket aktif, atau seluruh bucket.
 */
export async function searchFilesInSupabase(params: {
  query: string;
  scope: SearchScope;
  activeBucketId: string | null;
  activeFolderPath: string;
  allBucketIds: string[];
}): Promise<StorageFileItem[]> {
  const keyword = params.query.trim().toLowerCase();
  if (!keyword) return [];

  let collected: StorageFileItem[] = [];

  if (params.scope === 'all') {
    const perBucket = await Promise.all(
      params.allBucketIds.map(async (bucketId) => {
        try {
          const { files } = await collectBucketEntriesRecursive(bucketId, '', false);
          return files;
        } catch {
          return [];
        }
      })
    );
    collected = perBucket.flat();
  } else if (params.activeBucketId) {
    const prefix = params.scope === 'folder' ? params.activeFolderPath : '';
    const { files } = await collectBucketEntriesRecursive(
      params.activeBucketId,
      prefix,
      false
    );
    collected = files;
  }

  return collected.filter(
    (file) =>
      file.name.toLowerCase().includes(keyword) ||
      file.fullPath.toLowerCase().includes(keyword)
  );
}
