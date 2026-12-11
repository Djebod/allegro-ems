import type { Role, RoleOrPending } from "@/types";

/**
 * Menu samping. Daftar peran di sini HARUS sama dengan <Guard izinkan>
 * di halaman tujuannya. Kalau di sini lebih longgar, orang menekan menu
 * lalu terlempar balik ke beranda tanpa penjelasan.
 *
 * Menyembunyikan menu hanya soal kerapian. Yang menjaga data tetap
 * Firestore Security Rules.
 */
export interface ItemMenu {
  label: string;
  href: string;
  peran: Role[];
  /** Tampil menjorok di bawah menu sebelumnya (sub-halaman). */
  sub?: boolean;
}

export interface GrupMenu {
  judul: string;
  item: ItemMenu[];
}

const SEMUA: Role[] = ["ADMIN", "FINANCE", "MANDOR", "HR", "OWNER", "KARYAWAN"];
const KEPEGAWAIAN: Role[] = ["ADMIN", "HR", "OWNER"];
/**
 * Mandor adalah pihak ketiga (keputusan client 10 Okt 2026): tidak punya
 * cuti, izin, slip gaji bulanan, maupun surat peringatan. Menu-menu itu
 * disembunyikan darinya, dan rules menolak pengajuannya.
 */
const BUKAN_MANDOR: Role[] = ["ADMIN", "FINANCE", "HR", "OWNER", "KARYAWAN"];

export const MENU: GrupMenu[] = [
  {
    judul: "Saya",
    item: [
      { label: "Beranda", href: "/beranda", peran: SEMUA },
      // Mandor absen sendiri di sini dengan alur yang sama dengan staf kantor:
      // swafoto + GPS di titik proyek (perubahan alur 15 Okt 2026). Dulu ia
      // mencatat dirinya di halaman tim dengan kamera belakang.
      { label: "Absen saya", href: "/absen", peran: SEMUA },
      // Mandor mencatat timnya; staf kantor yang ditugaskan ke proyek mencatat
      // pekerja lapangan proyeknya dengan cara yang sama (10 Okt 2026).
      { label: "Absen tim", href: "/mandor", peran: SEMUA },
      { label: "Cuti dan izin", href: "/cuti", peran: BUKAN_MANDOR },
      // Kalender cuti (10 Des 2026): pengelola melihat semua, atasan bawahannya, lainnya miliknya sendiri.
      { label: "Kalender cuti", href: "/cuti/kalender", peran: BUKAN_MANDOR },
      // Pengakuan lembur: diajukan sendiri (mandor juga untuk anak buahnya),
      // disetujui HR/Owner. Lembur tanpa ini tidak dibayar.
      { label: "Lembur", href: "/lembur", peran: SEMUA },
      // Semula "izin keluar kantor"; client menjelaskan (10 Okt 2026) bahwa
      // form ini untuk izin PULANG di luar jam kantor. Alamatnya tetap.
      { label: "Izin pulang", href: "/izin-keluar", peran: BUKAN_MANDOR },
      { label: "Slip gaji", href: "/slip-gaji", peran: BUKAN_MANDOR },
      { label: "Surat peringatan", href: "/sp", peran: BUKAN_MANDOR },
    ],
  },
  {
    judul: "Kehadiran",
    item: [
      // Tabel jam pekerja lapangan: mandor melihat timnya, staf yang
      // ditugaskan ke proyek melihat proyeknya, pengelola bisa memilih proyek.
      { label: "Tim lapangan", href: "/tim-lapangan", peran: SEMUA },
      { label: "Absensi kantor", href: "/absensi-kantor", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      // Finance ikut karena merangkap mengurus payroll bulanan.
      { label: "Rekap bulanan", href: "/absensi-kantor/rekap", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      // HR/Owner ikut (15 Okt 2026): rincian, pembanding wajah, dan koreksi
      // absen lapangan disamakan dengan laporan absen kantor.
      { label: "Absensi lapangan", href: "/admin/absensi", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      { label: "Kantor", href: "/admin/kantor", peran: KEPEGAWAIAN },
    ],
  },
  {
    judul: "Kepegawaian",
    item: [
      // Finance (Firda) mengelola data karyawan sama seperti Admin (27 Okt 2026).
      { label: "Data karyawan", href: "/admin/karyawan", peran: ["ADMIN", "FINANCE"] },
      // Perubahan data pribadi dari karyawan wajib disetujui Finance (Firda);
      // Owner cadangan untuk ajuan milik Finance (5 Des 2026).
      { label: "Ajuan data karyawan", href: "/admin/karyawan/ajuan", peran: ["FINANCE", "OWNER"] },
      { label: "Impor karyawan", href: "/admin/karyawan/impor", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      // Finance (Firda) ikut menyetujui cuti, izin, dan sakit (27 Okt 2026).
      { label: "Kelola cuti", href: "/cuti/kelola", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      // Finance ikut membaca karena lembur yang disetujui masuk payroll.
      { label: "Kelola lembur", href: "/lembur/kelola", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      { label: "Kelola izin pulang", href: "/izin-keluar/kelola", peran: ["ADMIN", "HR", "OWNER", "FINANCE"] },
      { label: "Hari libur", href: "/hari-libur", peran: KEPEGAWAIAN },
    ],
  },
  {
    judul: "Keuangan",
    item: [
      { label: "Kasbon", href: "/bon", peran: ["ADMIN", "FINANCE"] },
      { label: "Payroll mingguan", href: "/payroll", peran: ["ADMIN", "FINANCE"] },
      // Gaji staf kantor: HANYA Finance (Firda) dan Owner (rapat 27 Okt 2026).
      // Admin (termasuk Reinaldo) dan HR tidak boleh membuka.
      { label: "Payroll bulanan", href: "/payroll-bulanan", peran: ["OWNER", "FINANCE"] },
    ],
  },
  {
    judul: "Sistem",
    item: [
      { label: "Proyek dan section", href: "/admin/proyek", peran: ["ADMIN"] },
      { label: "Pengguna dan peran", href: "/admin/users", peran: ["ADMIN"] },
      // Hak akses per orang (5 Des 2026): mematikan menu tertentu dari bawaan perannya.
      { label: "Hak akses", href: "/admin/hak-akses", peran: ["ADMIN"] },
      // Kolom data yang boleh diajukan karyawan + kolom tambahan (11 Des 2026).
      { label: "Pengaturan fitur", href: "/admin/pengaturan-fitur", peran: ["ADMIN", "FINANCE"] },
      // Riwayat Pengaturan fitur dipisah per aplikasi (permintaan Bang Syam, 11 Des 2026).
      { label: "Log EMS", href: "/admin/pengaturan-fitur/log-ems", peran: ["ADMIN", "FINANCE"], sub: true },
      { label: "Log Allegro Project", href: "/admin/pengaturan-fitur/log-allegro", peran: ["ADMIN", "FINANCE"], sub: true },
    ],
  },
  {
    // Paling bawah (permintaan Bang Syam, 2 Nov 2026). Isinya di
    // lib/catatan-update.ts; poinnya disaring per peran.
    judul: "Info",
    item: [{ label: "Catatan update", href: "/catatan-update", peran: SEMUA }],
  },
];

/* =========================================================
   HAK AKSES PER ORANG
   ---------------------------------------------------------
   Tahap 1 (5 Des 2026, pola Fortress): users.aksesMati = href menu yang
   DIMATIKAN dari bawaan peran.
   Hak per modul penuh (pilihan B Reinaldo, 5 Des 2026): tiap akun bisa
   punya JABATAN (jabatanAkses/{id}, modulnya disalin ke users.modulJabatan)
   dan tambahan pribadi (users.aksesTambah). Akses akhir:
       bawaan peran ∪ modul jabatan ∪ tambahan − yang dimatikan
   Modul di luar peran baru berlaku bila sudah masuk MODUL_SIAP_TAMBAH,
   yaitu setelah rules data modul itu ditulis ulang untuk membaca modul
   (bukan hanya peran). Sebelum itu menunya tidak dimunculkan, supaya
   tidak ada menu yang terbuka tapi datanya ditolak.
   Menyembunyikan menu tetap soal tampilan; penjagaan data di rules.
========================================================= */

/** Menu yang selalu mengikuti peran (tidak bisa dimatikan), supaya tidak ada yang terkunci di luar. */
export const AKSES_TERKUNCI = ["/beranda", "/catatan-update", "/admin/users", "/admin/hak-akses"];

/**
 * Modul yang TIDAK BISA ditambahkan di luar peran. Pengguna/Hak akses/Proyek:
 * pemegangnya bisa menaikkan akses sendiri. Payroll bulanan: hanya Finance &
 * Owner (rapat 27 Okt 2026). Sama dengan daftar di rules (modulTerkunciTambah).
 */
export const MODUL_TERKUNCI_TAMBAH = ["/admin/users", "/admin/hak-akses", "/admin/proyek", "/payroll-bulanan"];

/**
 * Modul yang rules datanya sudah membaca hak per modul, sehingga aman
 * ditambahkan ke orang di luar perannya. Diisi bertahap (tahap 2).
 */
export const MODUL_SIAP_TAMBAH: string[] = [];

/** Sama dengan batas di rules (size() <= 60). */
export const BATAS_AKSES_MATI = 60;

/** Data akses yang dibaca dari profil users/{uid}. */
export interface ProfilAkses {
  role?: RoleOrPending | null;
  aksesMati?: string[];
  aksesTambah?: string[];
  modulJabatan?: string[];
}

const SEMUA_HREF = (): Set<string> => new Set(MENU.flatMap((g) => g.item.map((i) => i.href)));

function bersihkan(x: unknown, buang: string[]): string[] {
  if (!Array.isArray(x)) return [];
  const dikenal = SEMUA_HREF();
  const hasil = new Set<string>();
  x.forEach((k) => {
    const h = String(k || "").trim();
    if (dikenal.has(h) && !buang.includes(h)) hasil.add(h);
  });
  return Array.from(hasil).sort().slice(0, BATAS_AKSES_MATI);
}

/** Bersihkan isian aksesMati: hanya href menu yang dikenal, tanpa yang terkunci, urut, unik. */
export function normalAksesMati(x: unknown): string[] {
  return bersihkan(x, AKSES_TERKUNCI);
}

/** Bersihkan daftar modul tambahan / modul jabatan: tanpa modul yang terkunci untuk ditambahkan. */
export function normalModul(x: unknown): string[] {
  return bersihkan(x, MODUL_TERKUNCI_TAMBAH);
}

function menuMati(href: string, aksesMati?: string[] | null): boolean {
  return !AKSES_TERKUNCI.includes(href) && !!aksesMati && aksesMati.includes(href);
}

/** Apakah href termasuk bawaan peran. */
export function bawaanPeran(role: RoleOrPending | null | undefined, href: string): boolean {
  if (!role || role === "PENDING") return false;
  return MENU.some((g) => g.item.some((i) => i.href === href && i.peran.includes(role)));
}

/** Modul di luar peran yang SEDANG berlaku untuk orang ini (jabatan + tambahan, yang sudah siap). */
export function modulTambahanBerlaku(p: ProfilAkses | null | undefined): Set<string> {
  const hasil = new Set<string>();
  if (!p || !p.role || p.role === "PENDING") return hasil;
  normalModul([...(p.modulJabatan || []), ...(p.aksesTambah || [])]).forEach((h) => {
    if (MODUL_SIAP_TAMBAH.includes(h) && !menuMati(h, p.aksesMati) && !bawaanPeran(p.role, h)) hasil.add(h);
  });
  return hasil;
}

/** Apakah orang ini boleh membuka modul (href menu) tersebut. */
export function punyaModul(p: ProfilAkses | null | undefined, href: string): boolean {
  if (!p || !p.role || p.role === "PENDING") return false;
  if (bawaanPeran(p.role, href)) return !menuMati(href, p.aksesMati);
  return modulTambahanBerlaku(p).has(href);
}

/** Menu bawaan sebuah peran (sebelum hak akses per orang). */
export function menuBawaanPeran(role: RoleOrPending | null | undefined): GrupMenu[] {
  if (!role || role === "PENDING") return [];
  return MENU.map((g) => ({ ...g, item: g.item.filter((i) => i.peran.includes(role)) })).filter(
    (g) => g.item.length > 0
  );
}

/** Menu yang boleh dilihat satu orang. Grup kosong dibuang. */
export function menuUntuk(p: ProfilAkses | null | undefined): GrupMenu[] {
  return MENU.map((g) => ({ ...g, item: g.item.filter((i) => punyaModul(p, i.href)) })).filter(
    (g) => g.item.length > 0
  );
}

/** Dipakai kotak "Perlu tindakan": tautan hanya dipasang kalau halamannya boleh dibuka. */
export function bolehBuka(p: ProfilAkses | null | undefined, href: string): boolean {
  return punyaModul(p, href);
}

/** Menu pemilik sebuah alamat halaman (yang paling spesifik), atau null. */
export function menuDariAlamat(pathname: string): string | null {
  let terbaik: string | null = null;
  MENU.forEach((g) =>
    g.item.forEach((i) => {
      if (menuAktif(pathname, i.href) && (!terbaik || i.href.length > terbaik.length)) terbaik = i.href;
    })
  );
  return terbaik;
}

/** Apakah halaman di alamat ini dimatikan untuk orang tersebut. */
export function alamatDimatikan(pathname: string, aksesMati?: string[] | null): boolean {
  const h = menuDariAlamat(pathname);
  return !!h && menuMati(h, aksesMati);
}

/** Apakah halaman di alamat ini dibuka untuk orang tersebut lewat jabatan / tambahan. */
export function alamatTambahan(pathname: string, p: ProfilAkses | null | undefined): boolean {
  const h = menuDariAlamat(pathname);
  return !!h && modulTambahanBerlaku(p).has(h);
}

/** Label menu untuk log dan tampilan, mis. "Keuangan › Kasbon". */
export function labelMenu(href: string): string {
  for (const g of MENU) for (const i of g.item) if (i.href === href) return `${g.judul} › ${i.label}`;
  return href;
}

/** Menu yang sedang aktif: cocok persis, atau halaman turunannya. */
export function menuAktif(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  // /admin/karyawan/impor punya menu sendiri, jadi jangan ikut menyalakan Data karyawan.
  if (href === "/admin/karyawan" && pathname.startsWith("/admin/karyawan/impor")) return false;
  if (href === "/admin/karyawan" && pathname.startsWith("/admin/karyawan/ajuan")) return false;
  if (href === "/cuti" && pathname.startsWith("/cuti/kelola")) return false;
  if (href === "/cuti" && pathname.startsWith("/cuti/kalender")) return false;
  if (href === "/lembur" && pathname.startsWith("/lembur/kelola")) return false;
  if (href === "/izin-keluar" && pathname.startsWith("/izin-keluar/kelola")) return false;
  if (href === "/absensi-kantor" && pathname.startsWith("/absensi-kantor/rekap")) return false;
  if (href === "/admin/pengaturan-fitur" && pathname.startsWith("/admin/pengaturan-fitur/log-")) return false;
  return pathname.startsWith(`${href}/`);
}
