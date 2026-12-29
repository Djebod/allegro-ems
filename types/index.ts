/**
 * MODEL DATA (typed domain models)
 * Dibuat lebih dulu sesuai disiplin implementasi di blueprint.
 */

export type Role =
  | "ADMIN"
  | "FINANCE"
  | "MANDOR"
  | "HR"
  | "OWNER"
  | "KARYAWAN";

/** PENDING = sudah login Google tetapi belum diberi peran oleh Admin. */
export type RoleOrPending = Role | "PENDING";

export type UserStatus = "ACTIVE" | "INACTIVE" | "PENDING";

export interface AppUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: RoleOrPending;
  employeeId?: string | null;
  projectIds: string[];
  sectionIds: string[];
  status: UserStatus;
  /** Href menu yang dimatikan dari bawaan peran (lib/menu.ts). Kosong = bawaan. */
  aksesMati?: string[];
  /** Modul tambahan pribadi di luar peran (hak per modul, 5 Des 2026). */
  aksesTambah?: string[];
  /** Jabatan dari jabatanAkses/{id}; modulnya DISALIN ke modulJabatan supaya rules cukup membaca profil. */
  jabatanId?: string;
  jabatanNama?: string;
  modulJabatan?: string[];
  /** Id dokumen logHakAkses terakhir; rules mewajibkannya tiap kolom akses berubah. */
  aksesLogId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}

export type ProjectStatus = "ACTIVE" | "COMPLETED" | "SUSPENDED" | "ARCHIVED";

/**
 * ID dokumen = kode proyek (mis. "AGC-01").
 * Dipakai sebagai ID supaya kodenya dijamin unik oleh Firestore sendiri,
 * tanpa perlu server. Konsekuensinya kode tidak bisa diubah setelah disimpan.
 */
export interface Project {
  id: string;
  code: string;
  name: string;
  description?: string;
  address: string;
  latitude: number;
  longitude: number;
  attendanceRadiusMeter: number;
  status: ProjectStatus;
  startDate?: string;
  endDate?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SectionStatus = "ACTIVE" | "INACTIVE";

/** ID dokumen = "<kodeProyek>__<kodeSection>". */
export interface Section {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description?: string;
  status: SectionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type Position = "MANDOR" | "TUKANG" | "KENEK" | "STAF" | "PIC";
export type EmployeeStatus = "ACTIVE" | "INACTIVE";
export type JenisKelamin = "L" | "P";
export type StatusKepegawaian = "PKWT" | "HARIAN_LEPAS" | "BORONGAN" | "MAGANG";
export type PaymentMode = "DAILY" | "HOURLY";

/** ID dokumen = kode karyawan (mis. "TKG-001"). */
export interface Employee {
  id: string;
  employeeCode: string;
  nik: string;
  /** Jejak koreksi NIK terakhir (10 Des 2026). */
  nikSebelumnya?: string;
  nikDiubahOleh?: string;
  name: string;
  nickname?: string;
  position: Position;
  phone?: string;
  address?: string;
  joinDate?: string;
  /**
   * Hari terakhir bekerja (Firda, 10 Des 2026). Sesudah tanggal ini tidak
   * dihitung alpa, dan gaji pokok bulan itu proporsional.
   */
  tanggalKeluar?: string;
  /** Tanggal lahir, YYYY-MM-DD (10 Des 2026). Kosong pada data lama. */
  tanggalLahir?: string;
  /**
   * Isian kolom tambahan dari Pengaturan fitur (11 Des 2026), per id kolom
   * (mis. k_golongan_darah). Definisinya di pengaturanFitur/karyawan.
   */
  tambahan?: Record<string, string>;
  status: EmployeeStatus;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  /** Dipakai untuk aturan "satu divisi hanya satu orang cuti bersamaan". */
  divisi?: string;

  /* --- Data untuk laporan pajak dan BPJS --- */
  jenisKelamin?: JenisKelamin;
  /** Status PTKP, mis. TK/0 atau K/2. Dipakai laporan pajak. */
  statusPtkp?: string;
  npwp?: string;
  bpjsKesehatan?: string;
  bpjsKetenagakerjaan?: string;
  /**
   * Iuran BPJS yang dipotong dari gaji tiap bulan, rupiah, dipotong penuh.
   * Diisi Admin/HR sebagai angka, bukan persen, karena besarnya ditetapkan
   * di luar aplikasi. Kosong atau nol berarti tidak dipotong.
   * Dipisah Kesehatan dan Ketenagakerjaan (client A6, 10 Okt 2026).
   * `iuranBpjs` adalah kolom lama sebelum dipisah; dibaca sebagai
   * Ketenagakerjaan bila `iuranBpjsKetenagakerjaan` belum diisi, karena
   * saat itu perusahaan belum mendaftarkan BPJS Kesehatan.
   */
  iuranBpjsKesehatan?: number;
  iuranBpjsKetenagakerjaan?: number;
  iuranBpjs?: number;

  /* --- Kepegawaian --- */
  statusKepegawaian?: StatusKepegawaian;
  kontrakMulai?: string;
  kontrakSelesai?: string;

  /** Rekening perusahaan yang dipakai membayar orang ini. */
  rekeningPembayar?: string;

  /** Kantor tempat orang ini absen. Kosong berarti pekerja lapangan. */
  kantorId?: string;

  /**
   * Direksi/owner tidak wajib absen (keputusan client, 28 Sep 2026).
   * Kosong atau false berarti WAJIB absen - jadi data lama tidak perlu diubah.
   * Yang tidak wajib absen tidak masuk rekap dan tidak pernah dihitung alpa.
   */
  tidakWajibAbsen?: boolean;

  /**
   * Tidak dihitung lembur (keputusan client 10 Okt 2026, contoh: Reinaldo).
   * Pengakuan lembur atas namanya ditolak, kolom lembur payroll bulanan
   * dikunci nol. Pengajuan masuk hari libur tetap boleh (untuk pencatatan).
   * Kosong atau false berarti lembur dihitung seperti biasa.
   */
  tanpaLembur?: boolean;

  /**
   * Atasan langsung, berisi kode karyawan. Dipakai supaya atasan bisa
   * melihat kehadiran bawahannya. Untuk tukang dan kenek, isinya kode
   * mandornya.
   */
  atasanId?: string;
  atasanNama?: string;

  /* --- Jadwal kerja kantor --- */
  jamMasuk?: string;
  jamPulang?: string;
  /** Sabtu pulang lebih awal: admin 12.00, planner 15.00. */
  jamPulangSabtu?: string;
  profilePhotoUrl?: string | null;
  profilePublicId?: string | null;
  /**
   * Cerminan penugasan yang sedang berjalan. Histori lengkapnya ada di
   * employeeAssignments; tiga kolom ini disimpan di sini supaya Security
   * Rules bisa membatasi mandor hanya melihat anggota timnya sendiri.
   */
  currentProjectId?: string | null;
  currentSectionId?: string | null;
  currentMandorId?: string | null;
  /**
   * Proyek tambahan tempat absen kantornya diterima, di luar proyek
   * penugasan utama. Untuk orang yang mengawasi beberapa proyek sekaligus:
   * absen masuk di proyek A dan pulang di proyek B sama-sama sah.
   * Penugasan utama tetap satu karena dipakai payroll dan tim mandor.
   */
  lokasiAbsenProyekIds?: string[];
  /**
   * Terisi bila rekening (bank, nomor, atas nama) terakhir diubah oleh
   * karyawannya sendiri, bukan Admin. Rekening boleh diisi sendiri sejak
   * 9 Okt 2026; jejak ini supaya HR tahu perubahan itu bukan dari kantor.
   */
  rekeningDiubahSendiriPada?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Tarif gaji ---------------- */

/**
 * Tarif tidak pernah ditimpa. Tarif lama ditutup masa berlakunya,
 * lalu tarif baru dibuat. Payroll lama harus tetap memakai angka
 * yang berlaku saat itu.
 */
export interface SalaryRate {
  id: string;
  employeeId: string;
  paymentMode: PaymentMode;
  dailyRate: number;
  hourlyRate: number;
  overtimeHourlyRate: number;
  /** Tanggal "YYYY-MM-DD". */
  effectiveFrom: string;
  /** Kosong berarti masih berlaku sampai sekarang. */
  effectiveUntil: string | null;
  createdBy: string;
  createdAt?: unknown;
}

/* ---------------- Penugasan ---------------- */

export type AssignmentStatus = "ACTIVE" | "ENDED";

export interface EmployeeAssignment {
  id: string;
  employeeId: string;
  projectId: string;
  sectionId: string;
  mandorId: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
  status: AssignmentStatus;
  reason?: string;
  createdBy: string;
  createdAt?: unknown;
}

/** Disimpan terpisah karena hanya Admin yang boleh membacanya. */
export interface EmployeePrivate {
  employeeId: string;
  ktpPhotoUrl: string | null;
  ktpPublicId: string | null;
  /** Foto kartu NPWP (10 Des 2026); disimpan bersama KTP karena sama-sama identitas resmi. */
  npwpPhotoUrl?: string | null;
  npwpPublicId?: string | null;
  updatedAt?: unknown;
}

/* ---------------- Absensi ---------------- */

export type JenisSesi =
  | "checkIn"
  | "breakStart"
  | "breakEnd"
  | "checkOut"
  | "overtimeStart"
  | "overtimeEnd";

export interface TitikAbsen {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceFromProjectMeter: number;
}

export type HasilValidasi = "VALID" | "TIDAK_VALID";

export interface ValidasiEvent {
  hasil: HasilValidasi;
  /** Wajib diisi bila hasilnya TIDAK_VALID. */
  alasan?: string;
  /** Wajib diisi bila hasilnya TIDAK_VALID. Foto bukti dari galeri. */
  buktiUrl?: string | null;
  oleh: string;
  pada?: unknown;
}

export interface EventAbsen {
  /**
   * Jam ISO saat sesi dicatat. Sejak 9 Okt 2026 diambil dari jam server
   * (lib/jam-server.ts); catatan sebelumnya memakai jam perangkat.
   */
  waktu: string;
  /** Selisih jam perangkat terhadap jam server saat mencatat, detik (positif = perangkat lebih maju). */
  selisihJamPerangkatDetik?: number;
  /**
   * Jam hasil koreksi Admin. Kalau terisi, inilah yang dipakai
   * menghitung, dan jam aslinya tetap tersimpan di atas.
   */
  waktuAktual?: string | null;
  /** Jam menurut server, ini yang dipercaya saat ada selisih. */
  recordedAt?: unknown;
  recordedBy: string;
  location: TitikAbsen;
  photoUrl: string;
  validasi?: ValidasiEvent | null;
}

/**
 * Tanda tangan Admin yang dibubuhkan pada setiap revisi absen. Digambar di
 * layar saat itu juga, diunggah sebagai gambar, lalu tautannya disimpan
 * bersama jejak koreksinya. Tanpa ini, koreksi ditolak Security Rules.
 */
export interface TandaTangan {
  url: string;
  /** Nama orang yang menandatangani, disalin dari profil saat itu. */
  nama: string;
  email: string;
}

/** Satu baris jejak audit. Tidak pernah diubah atau dihapus. */
export interface AttendanceCorrection {
  id: string;
  attendanceId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  field: JenisSesi;
  hasil: HasilValidasi;
  waktuLama: string;
  waktuBaru: string | null;
  alasan: string;
  attachmentUrl: string | null;
  approvedBy: string;
  /** Kosong pada koreksi lama (sebelum 9 Okt 2026). */
  tandaTangan?: TandaTangan | null;
  createdAt?: unknown;
}

/**
 * Jejak koreksi absensi kantor. Sebelum 9 Okt 2026 koreksi kantor hanya
 * menimpa kolom alasanKoreksi, jadi koreksi kedua menghapus jejak yang
 * pertama. Sekarang tiap revisi dicatat di sini, tambah-saja, bertanda tangan.
 */
export interface OfficeAttendanceCorrection {
  id: string;
  attendanceId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  jenis: "KOREKSI_JAM" | "KEPUTUSAN_LUAR_RADIUS";
  /** Jam koreksi yang dipasang, "HH:MM" atau null bila tidak diubah. */
  koreksiMasuk: string | null;
  koreksiIstirahat: string | null;
  koreksiSelesaiIstirahat: string | null;
  koreksiPulang: string | null;
  /** Untuk keputusan absen luar radius. */
  hasilValidasi: "DITERIMA" | "DITOLAK" | null;
  alasan: string;
  approvedBy: string;
  tandaTangan: TandaTangan;
  createdAt?: unknown;
}

export type StatusAbsen = "BELUM" | "HADIR" | "TIDAK_LENGKAP" | "SELESAI";

/** ID dokumen = "<employeeId>_<YYYY-MM-DD>", jadi tidak mungkin dobel. */
export interface Attendance {
  id: string;
  employeeId: string;
  employeeName: string;
  projectId: string;
  sectionId: string;
  mandorId: string;
  date: string;

  checkIn?: EventAbsen | null;
  breakStart?: EventAbsen | null;
  breakEnd?: EventAbsen | null;
  checkOut?: EventAbsen | null;
  overtimeStart?: EventAbsen | null;
  overtimeEnd?: EventAbsen | null;

  workHours: number;
  overtimeHours: number;
  status: StatusAbsen;
  isOverridden: boolean;

  /** Sesi terakhir yang tercatat; dipakai Security Rules memeriksa jarak. */
  terakhir?: { jenis: JenisSesi; jarakMeter: number } | null;

  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Bon karyawan ---------------- */

export type StatusBon = "OPEN" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";

export interface EmployeeLoan {
  id: string;
  employeeId: string;
  employeeName: string;
  originalAmount: number;
  remainingAmount: number;
  loanDate: string;
  description: string;
  status: StatusBon;

  /** Rencana pelunasan, sesuai formulir kasbon perusahaan. */
  tenorBulan: number;
  /** Bulan mulai dipotong, bentuk "YYYY-MM". */
  mulaiPotong: string;
  /** Besar potongan tiap bulan, dibulatkan ke atas. */
  cicilanPerBulan: number;
  /**
   * Kasbon pekerja lapangan (Mandor/Tukang/Kenek). Admin hanya boleh
   * melihat dan mengurus kasbon lapangan; kasbon staf kantor hanya
   * Finance dan Owner (keputusan rapat 27 Okt 2026). Kosong = data lama,
   * diperlakukan sebagai bukan lapangan.
   */
  lapangan?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Penanda bahwa seorang karyawan sedang punya bon berjalan.
 * ID dokumennya adalah kode karyawan, sehingga Firestore sendiri yang
 * menolak bon aktif kedua — bukan pemeriksaan di layar yang bisa
 * kebobolan kalau dua orang menyimpan bersamaan.
 */
export interface LoanLock {
  employeeId: string;
  loanId: string;
  createdAt?: unknown;
}

export interface LoanRepayment {
  id: string;
  loanId: string;
  employeeId: string;
  /** Kosong bila dibayar tunai di luar payroll. */
  payrollId: string | null;
  amount: number;
  /** Salinan EmployeeLoan.lapangan, supaya hak baca Admin bisa dicek per baris. */
  lapangan?: boolean;
  catatan: string;
  createdBy: string;
  createdAt?: unknown;
}

/* ---------------- Payroll mingguan ---------------- */

export type StatusPayroll = "DRAFT" | "REVIEW" | "APPROVED" | "PAID" | "LOCKED";

/** ID dokumen = "<proyek>__<section>__<tanggalMulai>", jadi satu periode
 *  tidak mungkin dihitung dua kali untuk section yang sama. */
export interface Payroll {
  id: string;
  projectId: string;
  sectionId: string;
  sectionName: string;
  periodStart: string;
  periodEnd: string;
  status: StatusPayroll;
  totalEmployees: number;
  totalGrossPay: number;
  totalLoanDeduction: number;
  totalOtherDeduction: number;
  totalNetPay: number;
  /** Penanda bahwa potongan bon sudah dibukukan, supaya tidak dobel. */
  bonDiproses: boolean;
  createdBy: string;
  approvedBy?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PayrollItem {
  id: string;
  payrollId: string;
  employeeId: string;
  employeeName: string;
  position: Position;
  paymentMode: PaymentMode;

  totalWorkDays: number;
  totalWorkHours: number;
  totalOvertimeHours: number;
  /** Lembur yang tercatat tetapi gugur karena kurang dari batas minimum. */
  lemburGugurJam: number;
  /**
   * Lembur yang tercatat di absensi tetapi tidak punya pengajuan lembur
   * yang disetujui, jadi tidak dibayar. Kosong pada payroll lama.
   */
  lemburTanpaPengajuanJam?: number;
  hariTidakLengkap: number;

  /** Salinan tarif yang dipakai. Disimpan supaya histori tidak ikut
   *  berubah ketika tarif karyawan dinaikkan di kemudian hari. */
  dailyRate: number;
  hourlyRate: number;
  overtimeHourlyRate: number;
  tarifBerubahDiPeriode: boolean;

  regularPay: number;
  overtimePay: number;
  additionalPay: number;
  grossPay: number;
  loanDeduction: number;
  otherDeduction: number;
  netPay: number;

  /** Rekening pembayar, disalin dari data karyawan; boleh diubah per periode (client A9, 10 Okt 2026). */
  rekeningPembayar?: string;
  catatan: string;
  createdAt?: unknown;
}

/* ---------------- Hari libur ---------------- */

export type JenisLibur = "NASIONAL" | "CUTI_BERSAMA" | "PERUSAHAAN";

/** ID dokumen = tanggal "YYYY-MM-DD", jadi satu tanggal tidak bisa dobel. */
export interface HariLibur {
  id: string;
  tanggal: string;
  nama: string;
  jenis: JenisLibur;
  /** Untuk cuti bersama: sudah dipotongkan ke saldo karyawan atau belum. */
  saldoDipotong?: boolean;
  dibuatOleh: string;
  createdAt?: unknown;
}

/* ---------------- Saldo cuti ---------------- */

/** ID dokumen = "<kodeKaryawan>_<tahun>". */
export interface SaldoCuti {
  id: string;
  employeeId: string;
  employeeName: string;
  tahun: number;

  /** Hak cuti tahunan. 0 bila belum genap setahun bekerja. */
  jatahTahunan: number;
  /** Penyesuaian saldo awal saat sistem mulai dipakai. */
  penyesuaian: number;
  tahunanTerpakai: number;
  /**
   * Hari cuti tahunan yang sudah diuangkan (gaji Desember 2026). Mengurangi
   * sisa seperti cuti terpakai. Diisi saat payroll bulan itu disetujui Owner.
   */
  diuangkan?: number;
  /** Bulan gaji tempat sisa cuti diuangkan, "YYYY-MM". */
  diuangkanBulan?: string;

  jatahSakit: number;
  sakitTerpakai: number;

  catatan?: string;
  updatedAt?: unknown;
}

/* ---------------- Pengajuan cuti & izin ---------------- */

export type StatusPengajuan = "DIAJUKAN" | "DISETUJUI" | "DITOLAK" | "DIBATALKAN";

export interface PengajuanCuti {
  /** Disetujui sendiri oleh Owner/direksi tanpa atasan & Finance (10 Des 2026, rules v22). */
  bypassOwner?: boolean;
  /** Izin/sakit milik Finance disetujui sendiri, langsung (10 Des 2026, rules v23). */
  setujuSendiri?: boolean;
  /** Disetujui langsung Owner sebelum tahap atasan/Finance lengkap (rules v24). */
  lewatiTahapOwner?: boolean;
  /** Izin/sakit yang disetujui Finance lalu dicabut Ko Freddy (status DIBATALKAN). */
  dicabut?: boolean;
  /** Diteruskan ke Owner karena di atas batas kewenangan (5 Des 2026). */
  diteruskanOleh?: string | null;
  diteruskanPada?: unknown;
  catatanTeruskan?: string;
  id: string;
  employeeId: string;
  employeeName: string;
  divisi: string;
  /** Salinan atasan saat pengajuan dibuat. */
  atasanId: string;
  jenis: string;

  tanggalMulai: string;
  tanggalSelesai: string;
  /** Hari kerja yang terpakai; 0 untuk izin berbasis jam. */
  jumlahHari: number;

  /** Untuk izin berbasis jam. */
  jamKeluar?: string;
  jamKembali?: string;
  keperluan?: "DINAS" | "PRIBADI";
  /** Khusus Lupa absen (17 Des 2026): absen mana yang terlupa dan jam sebenarnya. */
  lupaAbsen?: "MASUK" | "PULANG" | "KEDUANYA";
  jamMasukSebenarnya?: string;
  jamPulangSebenarnya?: string;

  alasan: string;
  lampiranUrl?: string | null;
  /** Lampiran surat sakit yang diunggah menyusul (paling lambat H+3 setelah masuk kembali). */
  lampiranSusulanPada?: unknown;
  /** Finance/HR menandai surat sakit sudah diterima (mis. kertasnya diserahkan): dihitung bersurat. */
  suratDiterimaOleh?: string | null;
  suratDiterimaPada?: unknown;
  mendesak: boolean;

  status: StatusPengajuan;
  diajukanOleh: string;
  /**
   * Dua tahap seperti formulir kertas (client C3, 10 Okt 2026): "Diketahui"
   * oleh atasan langsung (atasanId; HR/Admin cadangan), baru "Disetujui"
   * oleh HR/Owner/Admin. Kosong pada pengajuan lama.
   */
  diketahuiOleh?: string | null;
  diketahuiPada?: unknown;
  /**
   * Tahap 2 (10 Des 2026): diperiksa Finance (Firda; HR/Admin cadangan) lalu
   * diteruskan ke Owner. Persetujuan akhir selalu Owner (Ko Freddy).
   */
  diperiksaOleh?: string | null;
  diperiksaPada?: unknown;
  catatanPeriksa?: string;
  diputuskanOleh?: string | null;
  /** Jam server saat disetujui/ditolak; dasar batas pembatalan 48 jam. */
  diputuskanPada?: unknown;
  /** Dibatalkan Owner/direksi sesudah disetujui (paling lama 48 jam). */
  dibatalkanOleh?: string | null;
  dibatalkanPada?: unknown;
  catatanKeputusan?: string;
  /** Saldo sudah dipotong atau belum, supaya tidak terpotong dua kali. */
  saldoDipotong: boolean;

  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Pengajuan lembur ---------------- */

/**
 * Pengakuan lembur. Jam lembur di absensi saja tidak cukup untuk dibayar:
 * harus ada pengajuan beralasan yang disetujui HR/Owner, seperti cuti.
 * Diajukan paling lambat BATAS_AJUKAN_LEMBUR_HARI setelah tanggalnya;
 * lewat itu hanya Admin/HR yang bisa mengajukan atas nama karyawan.
 */
export interface PengajuanLembur {
  /** Diteruskan ke Owner karena di atas batas kewenangan (5 Des 2026). */
  diteruskanOleh?: string | null;
  diteruskanPada?: unknown;
  catatanTeruskan?: string;
  id: string;
  employeeId: string;
  employeeName: string;
  divisi: string;
  /** Salinan atasan saat pengajuan dibuat, supaya atasan bisa membacanya. */
  atasanId: string;
  /** Mandor yang membawahi saat itu (pekerja lapangan), untuk hak baca mandor. */
  mandorId: string;

  /**
   * LEMBUR = pengakuan lembur sesudah dikerjakan (bawaan; kosong pada data
   * lama). MASUK_LIBUR = pengajuan masuk pada hari Minggu / hari libur,
   * boleh diajukan sebelum harinya. Bukan lembur: bila disetujui, hari itu
   * dihitung hari kerja biasa di rekap kantor (client, 10 Okt 2026).
   */
  jenis?: "LEMBUR" | "MASUK_LIBUR";

  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  /** Lama lembur (atau lama kerja hari libur) yang diminta, jam, dua angka di belakang koma. */
  jamLembur: number;
  alasan: string;
  lampiranUrl?: string | null;
  /** Foto opsional saat mulai dan selesai lembur, bukti untuk yang memutuskan (29 Des 2026). */
  fotoMulaiUrl?: string | null;
  fotoSelesaiUrl?: string | null;

  /** Diajukan lewat batas waktu, jadi dimasukkan Admin/HR atas nama karyawan. */
  terlambat: boolean;
  /** Siapa yang menekan tombol ajukan: pemilik sendiri, mandornya, atau pengelola. */
  sumber: "SENDIRI" | "MANDOR" | "PENGELOLA";

  status: StatusPengajuan;
  diajukanOleh: string;
  diputuskanOleh?: string | null;
  catatanKeputusan?: string;
  /** Jam yang disetujui; boleh lebih kecil dari yang diminta. */
  jamDisetujui?: number | null;

  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Surat Peringatan ---------------- */

export type TingkatSP = 1 | 2 | 3;

/**
 * Kategori masalah. Sengaja jadi daftar yang dikelola HR, bukan ketikan
 * bebas: kenaikan tingkat SP dihitung per kategori yang SAMA, jadi
 * "Keterlambatan" dan "keterlambatan" harus mustahil jadi dua kategori
 * berbeda.
 */
export interface KategoriSP {
  id: string;
  nama: string;
  aktif: boolean;
  dibuatOleh: string;
  createdAt?: unknown;
}

export interface SuratPeringatan {
  id: string;
  employeeId: string;
  employeeName: string;
  divisi: string;

  kategoriId: string;
  kategoriNama: string;
  tingkat: TingkatSP;

  tanggalTerbit: string;
  /** Tiga bulan sejak terbit. Sesudah tanggal ini, hitungan mulai lagi dari SP 1. */
  berlakuSampai: string;

  uraian: string;
  lampiranUrl?: string | null;

  /** Draf otomatis akibat skor telat; efektif setelah Ko Freddy/Owner menerbitkan. */
  status?: "DRAFT" | "TERBIT";
  /** Bulan rekap yang memicu draf otomatis. */
  bulanPemicu?: string;
  /** Dicabut sebelum masa berlakunya habis. */
  dicabut: boolean;
  alasanPencabutan?: string;

  diterbitkanOleh: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Kantor ---------------- */

/** ID dokumen = kode kantor, mis. "BDG" atau "JKT". */
export interface Kantor {
  id: string;
  code: string;
  nama: string;
  alamat: string;
  latitude: number;
  longitude: number;
  radiusMeter: number;
  status: "ACTIVE" | "INACTIVE";
  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Absensi kantor ---------------- */

export interface EventAbsenKantor {
  /** Jam ISO dari server (sejak 9 Okt 2026); catatan sebelumnya dari jam perangkat. */
  waktu: string;
  recordedAt?: unknown;
  /** Selisih jam perangkat terhadap jam server saat mencatat, detik (positif = perangkat lebih maju). */
  selisihJamPerangkatDetik?: number;
  location: TitikAbsen;
  photoUrl: string;
  /** Absen dari luar jangkauan kantor mana pun. */
  diLuarRadius: boolean;
  /** Wajib diisi bila di luar radius. */
  alasan: string;
  /** Titik terdekat yang dipakai mengukur jarak: kantor atau proyek. */
  kantorId: string;
  kantorNama: string;
  /**
   * Jenis titik yang dipakai. Kosong pada catatan lama (sebelum 1 Okt 2026),
   * yang semuanya titik kantor.
   */
  jenisTitik?: "KANTOR" | "PROYEK";
}

export type StatusAbsenKantor = "HADIR" | "SELESAI";

/** ID dokumen = "<kodeKaryawan>_<YYYY-MM-DD>". */
export interface AbsenKantor {
  id: string;
  employeeId: string;
  employeeName: string;
  divisi: string;
  date: string;

  masuk: EventAbsenKantor | null;
  /** Kosong pada catatan lama (sebelum 28 Sep 2026) dan hari Sabtu. */
  istirahat?: EventAbsenKantor | null;
  selesaiIstirahat?: EventAbsenKantor | null;
  pulang: EventAbsenKantor | null;

  jadwalMasuk: string;
  jadwalPulang: string;

  /** Salinan atasan saat kejadian, supaya atasan bisa membaca catatannya. */
  atasanId: string;

  workHours: number;
  terlambatMenit: number;
  pulangCepatMenit: number;
  istirahatMenit?: number;
  /** Istirahat lebih dari 1 jam - hanya dicatat, tanpa sanksi. */
  istirahatLebihMenit?: number;
  /** Sudah absen istirahat, belum selesai istirahat. Admin memutuskan. */
  istirahatTerbuka?: boolean;
  status: StatusAbsenKantor;

  /** Ada sesi di luar radius yang menunggu keputusan Admin. */
  perluValidasi: boolean;
  hasilValidasi?: "DITERIMA" | "DITOLAK" | null;
  catatanValidasi?: string;

  koreksiMasuk?: string | null;
  koreksiPulang?: string | null;
  koreksiIstirahat?: string | null;
  koreksiSelesaiIstirahat?: string | null;
  alasanKoreksi?: string;
  isOverridden: boolean;

  createdAt?: unknown;
  updatedAt?: unknown;
}

/* ---------------- Payroll bulanan (staf kantor) ---------------- */

/**
 * Gaji pokok bulanan staf kantor. Sama seperti tarif harian: tidak pernah
 * ditimpa. Gaji lama ditutup masa berlakunya, lalu gaji baru dibuat,
 * supaya payroll bulan-bulan lalu tetap bisa ditelusuri.
 */
/**
 * Jenis tunjangan diatur HR/Finance/Owner di aplikasi (tab Tunjangan),
 * bukan di kode. Satuan menentukan cara menghitung:
 *  - BULAN: nominal tetap sebulan (mis. tunjangan jabatan, pulsa)
 *  - HARI : nominal x hari masuk kerja (mis. uang makan, transport)
 */
export type SatuanTunjangan = "BULAN" | "HARI";

/**
 * Cara menghitung tunjangan kehadiran (jenis bersatuan HARI: uang makan,
 * transport) seorang karyawan - diatur Finance per orang (10 Des 2026):
 *  - HARIAN  : nominal per hari x hari masuk kerja. Ini cara lama; catatan
 *              gaji tanpa `tipeHitung` dibaca sebagai HARIAN.
 *  - PRORATA : nominal per BULAN x faktor kehadiran, yaitu bagian gaji pokok
 *              yang tetap dibayar setelah potongan alpa ("ikut gaji pokok").
 * Tunjangan bersatuan BULAN selalu penuh pada kedua tipe.
 */
export type TipeHitungGaji = "HARIAN" | "PRORATA";

/**
 * Cara menghitung SATU tunjangan untuk SATU orang (permintaan Firda lewat
 * Bang Syam, 10 Des 2026: tidak bisa disamaratakan per orang, tiap tunjangan
 * bisa beda):
 *  - BULAN   : nominal per bulan, dibayar penuh
 *  - HARI    : nominal per hari x hari masuk kerja (hadir + dinas luar)
 *  - PRORATA : nominal per bulan x faktor kehadiran (ikut gaji pokok)
 *  - HARI_DINAS  : nominal per hari x hari izin Dinas luar yang DISETUJUI
 *                  (uang luar kota; jawaban Firda 10 Des 2026)
 *  - HARI_LEMBUR : nominal per hari x hari yang punya lembur disetujui
 *                  (uang makan lembur)
 *  - HARI_MINGGU : nominal per hari x hari masuk Minggu/libur yang disetujui
 *                  (uang Minggu yang dipisah dari gaji pokok, mis. Ichsan)
 *  - RAJIN       : nominal per bulan, dibayar hanya bila layak uang rajin
 *                  (tanpa alpa, izin, sakit) - uang rajin otomatis
 */
export type CaraTunjangan = "BULAN" | "HARI" | "PRORATA" | "HARI_DINAS" | "HARI_LEMBUR" | "HARI_MINGGU" | "RAJIN";

export interface JenisTunjangan {
  id: string;
  nama: string;
  satuan: SatuanTunjangan;
  /** Urutan tampil di slip. */
  urutan: number;
  aktif: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/** Satu baris tunjangan yang sudah dihitung di payroll. */
export interface BarisTunjangan {
  jenisId: string;
  nama: string;
  /** PRORATA: tarif bulanan x faktor kehadiran; `jumlahSatuan` berisi faktornya (mis. 0.88). */
  satuan: CaraTunjangan;
  tarif: number;
  jumlahSatuan: number;
  total: number;
}

export interface GajiBulanan {
  id: string;
  employeeId: string;
  gajiPokok: number;
  /** Nominal tunjangan per jenis (id jenis -> rupiah per satuan). */
  tunjangan?: Record<string, number>;
  /** Kosong pada catatan lama = HARIAN. Sudah digantikan `caraTunjangan`; hanya dibaca untuk catatan lama. */
  tipeHitung?: TipeHitungGaji;
  /**
   * Cara hitung per jenis tunjangan untuk orang ini (id jenis -> cara).
   * Jenis yang tidak tercantum memakai bawaan: satuan jenisnya, atau PRORATA
   * bila catatan lama ber-`tipeHitung` PRORATA dan jenisnya per hari.
   */
  caraTunjangan?: Record<string, CaraTunjangan>;
  /**
   * Tarif lembur per jam yang sudah disepakati untuk orang ini (jawaban
   * Firda, 10 Des 2026). Kosong / 0 = dihitung dari gaji (upah sehari / 6).
   */
  tarifLemburTetap?: number;
  /**
   * Orang tertentu (jawaban Firda, 10 Des 2026): gaji pokok dikali pengali
   *   total masuk kerja / hari kerja sebulan + (jam lembur / 8) / 26
   * sehingga masuk Minggu/libur menambah gaji. Kosong = tidak dipakai.
   */
  pakaiPengali?: boolean;
  /** Lembur ikut masuk pengali (tidak dibayar per jam). false = lembur dibayar terpisah per jam. */
  lemburMasukPengali?: boolean;
  /** Batas atas pengali, mis. 1.3 (kelebihannya hangus) atau 1. Kosong / 0 = tanpa batas. */
  batasPengali?: number;
  /** Bulan mulai berlaku, "YYYY-MM". */
  berlakuMulai: string;
  /** Bulan terakhir berlaku. Kosong berarti masih berlaku. */
  berlakuSampai: string | null;
  catatan: string;
  dibuatOleh: string;
  createdAt?: unknown;
}

/** ID dokumen = bulan "YYYY-MM", jadi satu bulan tidak bisa dihitung dua kali. */
export interface PayrollBulanan {
  id: string;
  bulan: string;
  /**
   * Rentang absensi yang dipakai saat payroll terakhir dihitung (cut-off
   * tanggal 26, sejak 30 Nov 2026). Kosong pada payroll yang dihitung
   * sebelum itu.
   */
  periodeMulai?: string;
  periodeSelesai?: string;
  status: StatusPayroll;
  totalKaryawan: number;
  totalKotor: number;
  totalPotongan: number;
  totalBersih: number;
  totalDendaTelat: number;
  totalPotonganBon: number;
  bonDiproses: boolean;
  dibuatOleh: string;
  disetujuiOleh?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/** ID dokumen = "<bulan>__<kodeKaryawan>". */
export interface ItemPayrollBulanan {
  id: string;
  payrollId: string;
  employeeId: string;
  employeeName: string;
  divisi: string;

  /* --- salinan, tidak bisa diubah setelah tersimpan --- */
  gajiPokok: number;
  hariKerja: number;
  hadir: number;
  cuti: number;
  sakit: number;
  izin: number;
  dinas: number;
  alpa: number;
  tidakAbsenPulang: number;
  terlambatKali: number;
  terlambatMenit: number;
  skorTelat: number;
  dendaTelat: number;
  capaiSp: boolean;
  /** Sisa bon saat payroll disusun, sebagai batas potongan. */
  sisaBon: number;
  /** Tunjangan tetap, dihitung dari data gaji karyawan. Salinan. */
  tunjangan?: BarisTunjangan[];
  totalTunjangan?: number;
  /**
   * Dasar hitung lembur dan potongan alpa (client, 10 Okt 2026). Salinan.
   * Kosong pada payroll lama. upahSehari = gajiPokok / hariKerjaBulan,
   * tarifLembur = upahSehari / JAM_LEMBUR_SETARA_SEHARI.
   */
  hariKerjaBulan?: number;
  upahSehari?: number;
  tarifLembur?: number;
  /** true bila `tarifLembur` berasal dari tarif yang disepakati per orang, bukan dari rumus. */
  tarifLemburTetap?: boolean;
  /** Jam lembur (jenis LEMBUR) yang disetujui bulan itu. */
  lemburJam?: number;
  /**
   * Angka yang dihitung sistem. Isian `lembur`/`potonganAlpa` yang masih
   * sama dengan ini berarti belum dikoreksi, jadi hitung ulang boleh
   * memperbaruinya; yang berbeda adalah koreksi HR dan dipertahankan.
   */
  lemburOtomatis?: number;
  potonganAlpaOtomatis?: number;
  /**
   * Sejak 10 Des 2026 (jawaban Firda) "potongan alpa" = potongan tidak masuk:
   * alpa + izin + sakit yang sudah lewat jatah 6 hari setahun. Kosong pada
   * payroll yang dihitung sebelum itu (hanya alpa).
   */
  hariTidakDibayar?: number;
  /** Hari sakit BERSURAT di payroll bulan-bulan sebelumnya pada tahun yang sama. */
  sakitSebelumnya?: number;
  /** Hari sakit bulan ini yang dipotong: tanpa surat + bersurat yang melewati jatah. */
  sakitDipotong?: number;
  /** Hari sakit bulan ini tanpa lampiran surat sakit (langsung dipotong, tidak memakai jatah). */
  sakitTanpaSurat?: number;
  /** Hari sakit bulan ini dengan surat (memakai jatah 6 hari setahun). */
  sakitBersurat?: number;
  /** Hari izin Dinas luar yang disetujui dalam periode (pengali uang luar kota). */
  hariDinasLuar?: number;
  /** Hari yang punya lembur disetujui dalam periode (pengali uang makan lembur). */
  hariLembur?: number;
  /**
   * Jumlah izin setengah hari yang DIPOTONG bulan ini, diisi Finance (Firda,
   * 10 Des 2026): tiap kejadian memotong 1/2 hari dan menggugurkan uang
   * rajin. Baru memengaruhi angka setelah Hitung ulang.
   */
  izinSetengahHari?: number;
  /** Jumlah izin setengah hari yang sudah masuk hitungan terakhir. Beda dari `izinSetengahHari` = perlu Hitung ulang. */
  izinSetengahDihitung?: number;
  /** Hari masuk Minggu/libur yang disetujui dalam periode. */
  hariMasukLibur?: number;
  /** Masuk Minggu/libur dalam satuan hari untuk pengali (jam kerja / 8, paling banyak 1 sehari). */
  hariMasukLiburPengali?: number;
  /** Hari kerja tanpa absen pulang yang dihitung alpa (mulai gaji Desember 2026). */
  tanpaPulangAlpa?: number;
  /** Hari kerja periode ini di luar masa kerja (sebelum masuk / sesudah keluar): tidak dibayar. */
  hariLuarMasaKerja?: number;
  /** Hari telat / pulang cepat lebih dari 2 jam: calon izin setengah hari, dipilih Finance. */
  kandidatSetengahHari?: { tanggal: string; jenis: "TELAT" | "PULANG_CEPAT"; menit: number }[];
  /** Pengali gaji pokok orang yang memakai rumus pengali (sesudah batas). Kosong = tidak memakai. */
  pengaliGaji?: number;
  /** Pengali sebelum dibatasi; lebih besar dari `pengaliGaji` berarti ada yang hangus. */
  pengaliSebelumBatas?: number;
  /**
   * Uang rajin tetap diisi Owner (client A3, 10 Okt 2026); sistem hanya
   * menandai layak atau tidak: gugur bila ada telat, alpa, izin, sakit,
   * atau cuti bulan itu. `penggugurUangRajin` menyebut sebabnya.
   */
  layakUangRajin?: boolean;
  penggugurUangRajin?: string[];

  /* --- terisi otomatis, masih bisa dikoreksi --- */
  /** Bonus bulanan: berbeda tiap bulan, jadi diisi manual. */
  bonus?: number;
  lembur: number;
  lemburKet: string;
  potonganAlpa: number;
  /** Hanya Owner yang boleh mengisi. */
  uangKerajinan: number;
  tambahanLain: number;
  tambahanLainKet: string;
  /**
   * Isian manual Firda tiap bulan (21 Des 2026). Insentif proyek =
   * (proyek ditangani - pengurang asisten) x tarif per proyek; hasilnya
   * disimpan di `insentifProyek` dan diperiksa rules. Kosong = 0.
   */
  insentifProyekJumlah?: number;
  insentifProyekPengurang?: number;
  insentifProyekTarif?: number;
  insentifProyek?: number;
  bonusAdmin?: number;
  bonusPengerjaanGaji?: number;
  potonganLain: number;
  potonganLainKet: string;
  potonganBon: number;
  /**
   * Terisi otomatis dari iuran BPJS karyawan saat payroll disusun, masih
   * bisa dikoreksi selama DRAFT/REVIEW. Kosong pada payroll lama = 0.
   * Sejak 10 Okt 2026 dipisah: `potonganBpjs` = Kesehatan + Ketenagakerjaan
   * (dijaga rules). Baris lama hanya punya totalnya.
   */
  potonganBpjs?: number;
  potonganBpjsKesehatan?: number;
  potonganBpjsKetenagakerjaan?: number;
  /**
   * Rekening perusahaan yang membayar, disalin dari data karyawan saat
   * disusun dan boleh diubah per periode (client A9, 10 Okt 2026).
   */
  rekeningPembayar?: string;
  /**
   * Gaji yang dibayar dari beberapa rekening/proyek (Reinaldo, 10 Des 2026).
   * Diisi Finance per bulan; sisanya (bersih - jumlah pembagian) dibayar dari
   * `rekeningPembayar`. Kosong = seluruhnya dari `rekeningPembayar`.
   */
  pembagianBayar?: PembagianBayar[];
  catatan: string;

  /* --- hasil hitung --- */
  kotor: number;
  totalPotongan: number;
  bersih: number;

  createdAt?: unknown;
  updatedAt?: unknown;
}

/** Satu bagian gaji yang dibayar dari rekening tertentu atas beban proyek tertentu. */
export interface PembagianBayar {
  /** Kode proyek; kosong = tanpa proyek (kantor). */
  proyekId: string;
  proyekNama: string;
  rekening: string;
  nominal: number;
}

/**
 * Slip gaji yang sudah diterbitkan ke karyawan. Dibuat sekali saat payroll
 * bulanan ditandai Dibayar, dan tidak pernah diubah - karyawan membaca
 * salinan ini, bukan data payroll yang masih bisa dikelola HR.
 * ID dokumen = "<bulan>__<kodeKaryawan>".
 */
export type SlipGaji = Omit<ItemPayrollBulanan, "id" | "payrollId" | "createdAt" | "updatedAt"> & {
  id: string;
  bulan: string;
  bankName: string;
  /** Hanya empat digit terakhir. Nomor lengkap tidak pernah disalin ke slip. */
  rekeningSamar: string;
  diterbitkanOleh: string;
  /** Posisi dan status kepegawaian saat slip dibuat. */
  jabatan?: string;
  statusKepegawaian?: string;
  /** Lampiran absensi harian seperti FORM 1 (1-2). */
  lampiran?: import("@/lib/slip-harian").LampiranSlip | null;
  sisaCuti?: number | null;
  sisaSakit?: number | null;
  /** Riwayat kasbon: pinjaman (debet) dan cicilan (kredit). */
  kasbon?: { tanggal: string; uraian: string; debet: number; kredit: number }[];
  /** SP yang berlaku pada bulan itu, per tingkat. */
  sp?: { tingkat: number; tanggal: string }[];
  createdAt?: unknown;
};

/* ---------------- Izin meninggalkan kantor ---------------- */

export type KeperluanIzinKeluar = "DINAS" | "PRIBADI";
export type StatusIzinKeluar = "MENUNGGU" | "DISETUJUI" | "DITOLAK" | "DIBATALKAN";

/** Sesi keluar/kembali, dicatat karyawan sendiri dengan swafoto dan GPS. */
export interface SesiIzinKeluar {
  /** Jam ISO dari server (sejak 9 Okt 2026); catatan sebelumnya dari jam perangkat. */
  waktu: string;
  recordedAt?: unknown;
  /** Selisih jam perangkat terhadap jam server saat mencatat, detik. */
  selisihJamPerangkatDetik?: number;
  photoUrl: string;
  latitude: number;
  longitude: number;
  akurasi: number;
  kantorNama: string;
  jarakMeter: number;
  diDalamRadius: boolean;
}

/**
 * Pengganti "Form Izin Meninggalkan Kantor Saat Jam Kerja".
 * Dibuat oleh karyawan, DIKETAHUI oleh HR, DISETUJUI oleh Owner - semuanya
 * di aplikasi. Jam keluar dan kembali dicatat karyawan dengan swafoto + GPS.
 */
export interface IzinKeluar {
  id: string;
  employeeId: string;
  employeeName: string;
  divisi: string;
  atasanId: string;
  tanggal: string;
  keperluan: KeperluanIzinKeluar;
  alasan: string;
  /** Rencana jam keluar "HH:MM" yang ditulis saat mengajukan. */
  rencanaKeluar: string;

  keluar: SesiIzinKeluar | null;
  kembali: SesiIzinKeluar | null;
  /** Lama di luar kantor, menit. Terisi saat kembali. */
  durasiMenit: number | null;
  /** Izin pribadi lebih dari 2 jam - hanya dicatat, tanpa sanksi. */
  lebihDuaJam: boolean;

  status: StatusIzinKeluar;
  diketahuiOleh: string | null;
  diketahuiPada?: unknown;
  diputuskanOleh: string | null;
  diputuskanPada?: unknown;
  catatanKeputusan: string;

  createdAt?: unknown;
  updatedAt?: unknown;
}
