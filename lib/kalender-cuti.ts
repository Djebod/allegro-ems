/**
 * Bahan halaman Kalender cuti (permintaan Bang Syam, 10 Des 2026). Murni,
 * tanpa Firestore, supaya bisa diuji.
 */
import { keTanggal } from "@/lib/absensi";
import { JENIS_CUTI } from "@/lib/cuti";
import type { PengajuanCuti } from "@/types";

/** Yang tampil: disetujui, dan yang masih menunggu (digambar putus-putus). */
export function tampilDiKalender(p: Pick<PengajuanCuti, "status">): boolean {
  return p.status === "DISETUJUI" || p.status === "DIAJUKAN";
}

/**
 * Minggu-minggu satu bulan, Minggu sampai Sabtu, termasuk tanggal bulan
 * sebelum/sesudah yang mengisi baris pertama dan terakhir. Dibentuk dari jam
 * setempat (keTanggal), bukan toISOString.
 */
export function mingguBulan(tahun: number, bulan1: number): string[][] {
  const awal = new Date(tahun, bulan1 - 1, 1);
  const mulai = new Date(tahun, bulan1 - 1, 1 - awal.getDay());
  const akhir = new Date(tahun, bulan1, 0);
  const minggu: string[][] = [];
  const d = new Date(mulai);
  while (d <= akhir || minggu.length === 0 || minggu[minggu.length - 1].length < 7) {
    if (!minggu.length || minggu[minggu.length - 1].length === 7) minggu.push([]);
    minggu[minggu.length - 1].push(keTanggal(d));
    d.setDate(d.getDate() + 1);
  }
  return minggu;
}

/** Pengajuan yang jatuh pada satu tanggal, urut nama. */
export function cutiPadaTanggal<T extends Pick<PengajuanCuti, "tanggalMulai" | "tanggalSelesai" | "employeeName">>(
  daftar: T[],
  tanggal: string
): T[] {
  return daftar
    .filter((p) => p.tanggalMulai <= tanggal && tanggal <= p.tanggalSelesai)
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

/** Pengajuan yang bersinggungan dengan rentang [dari, sampai]. */
export function cutiDalamRentang<T extends Pick<PengajuanCuti, "tanggalMulai" | "tanggalSelesai">>(
  daftar: T[],
  dari: string,
  sampai: string
): T[] {
  return daftar.filter((p) => p.tanggalMulai <= sampai && p.tanggalSelesai >= dari);
}

/** Warna garis per kelompok jenis, meniru kalender contoh (tahunan merah, khusus ungu, dst). */
export function warnaJenisCuti(jenis: string): string {
  if (jenis === "TAHUNAN") return "#dc2626";
  if (jenis === "SAKIT") return "#ea580c";
  if (jenis === "CUTI_BERSAMA") return "#64748b";
  if (jenis === "TANPA_GAJI") return "#0f172a";
  if (JENIS_CUTI[jenis]?.kategori === "IZIN") return "#ca8a04";
  return "#c026d3";
}
