import { InstitutionalBucketPreset, ValidationFailure } from '../types/storage';

/**
 * Nama file penanda folder kosong sesuai konvensi Supabase Storage.
 * File ini disembunyikan dari daftar dokumen pengguna dan tidak dihitung sebagai dokumen.
 */
export const EMPTY_FOLDER_PLACEHOLDER = '.emptyFolderPlaceholder';

/**
 * Daftar 5 bucket standar institusi pendidikan beserta folder bawaan yang disarankan.
 */
export const INITIAL_INSTITUTION_BUCKETS: InstitutionalBucketPreset[] = [
  {
    id: 'bucket-akademik',
    label: 'Akademik & Mahasiswa',
    description: 'Penyimpanan data mahasiswa',
    defaultFolders: [
      'Data_Mahasiswa',
      'Data Nilai',
      'Kartu_Rencana_Studi',
      'Transkrip_Nilai',
    ],
  },
  {
    id: 'bucket-dosen',
    label: 'Dosen & Pengajar',
    description: 'Penyimpanan data dosen',
    defaultFolders: ['Data Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    id: 'bucket-materi',
    label: 'Materi Perkuliahan',
    description: 'Penyimpanan materi perkuliahan',
    defaultFolders: ['Slide_Kuliah', 'Modul_Praktikum', 'Referensi_Bacaan'],
  },
  {
    id: 'bucket-administrasi',
    label: 'Administrasi Kampus',
    description: 'Dokumen administrasi',
    defaultFolders: ['Surat_Keputusan', 'Kalender_Akademik', 'Formulir_Layanan'],
  },
  {
    id: 'bucket-arsip',
    label: 'Arsip Akademik',
    description: 'Penyimpanan arsip akademik',
    defaultFolders: ['Arsip_Wisuda', 'Akreditasi_Prodi', 'Dokumen_Lama'],
  },
];

export function getBucketPreset(bucketId: string): InstitutionalBucketPreset | undefined {
  return INITIAL_INSTITUTION_BUCKETS.find((preset) => preset.id === bucketId);
}

/**
 * Format ekstensi & MIME yang diizinkan sesuai ketentuan: PDF, DOCX, XLSX, atau JPG.
 */
export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'] as const;

export const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  pdf: ['application/pdf'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream', // beberapa browser mengirim octet-stream untuk docx
  ],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
  ],
  jpg: ['image/jpeg', 'image/pjpeg'],
  jpeg: ['image/jpeg', 'image/pjpeg'],
};

export const ACCEPTED_FILE_INPUT =
  '.pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg';

/**
 * Batas ukuran upload per file (50 MB — batas standar Supabase Storage free tier).
 */
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

/**
 * Validasi format dokumen yang diunggah: wajib PDF, DOCX, XLSX, atau JPG/JPEG.
 */
export function validateUploadFile(file: File): ValidationFailure | null {
  const ext = getFileExtension(file.name);

  if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
    return {
      fileName: file.name,
      reason: `Format ".${ext || 'tidak dikenal'}" ditolak. Hanya file PDF, DOCX, XLSX, atau JPG yang diizinkan.`,
    };
  }

  // Jika browser menyertakan MIME type non-kosong, verifikasi kesesuaiannya dengan ekstensi
  if (file.type) {
    const allowedMimes = ALLOWED_MIME_TYPES[ext] ?? [];
    if (!allowedMimes.includes(file.type.toLowerCase())) {
      return {
        fileName: file.name,
        reason: `Tipe MIME "${file.type}" tidak sesuai dengan format .${ext.toUpperCase()} yang diizinkan.`,
      };
    }
  }

  if (file.size === 0) {
    return {
      fileName: file.name,
      reason: 'File kosong (0 byte) tidak dapat diunggah.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      fileName: file.name,
      reason: `Ukuran file (${formatBytes(file.size)}) melebihi batas maksimal 50 MB.`,
    };
  }

  return null;
}

/**
 * Normalisasi nama file agar aman di path URL Supabase Storage tanpa menghilangkan keterbacaan.
 */
export function sanitizeObjectName(rawName: string): string {
  return rawName
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, ' ');
}

/**
 * Validasi nama bucket sesuai aturan Supabase Storage (huruf kecil, angka, tanda hubung).
 */
export function normalizeBucketId(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function validateBucketId(bucketId: string): string | null {
  if (!bucketId) return 'Nama bucket tidak boleh kosong.';
  if (bucketId.length < 3 || bucketId.length > 63) {
    return 'Nama bucket harus terdiri dari 3 hingga 63 karakter.';
  }
  if (!/^[a-z0-9][a-z0-9-_]*[a-z0-9]$/.test(bucketId)) {
    return 'Nama bucket hanya boleh berisi huruf kecil, angka, tanda hubung (-), atau garis bawah (_).';
  }
  return null;
}

export function validateFolderName(folderName: string): string | null {
  const cleaned = folderName.trim();
  if (!cleaned) return 'Nama folder tidak boleh kosong.';
  if (cleaned === '.' || cleaned === '..') return 'Nama folder tidak valid.';
  if (/[/\\]/.test(cleaned)) {
    return 'Nama folder tidak boleh mengandung garis miring (/ atau \\).';
  }
  if (cleaned.length > 80) {
    return 'Nama folder maksimal 80 karakter.';
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 10 || exp === 0 ? value.toFixed(exp === 0 ? 0 : 1) : value.toFixed(2)} ${units[exp]}`;
}

export function formatIndonesianDate(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function isPreviewableImage(ext: string): boolean {
  return ext === 'jpg' || ext === 'jpeg';
}

export function isPreviewablePdf(ext: string): boolean {
  return ext === 'pdf';
}
