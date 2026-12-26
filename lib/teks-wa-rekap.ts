import { JENIS_CUTI } from "@/lib/cuti";
import { jenisPengajuan } from "@/lib/lembur";
import { namaBulan, type BarisRekap, type HasilRekap } from "@/lib/rekap-kantor";
import type { PengajuanCuti, PengajuanLembur } from "@/types";

/**
 * TEKS REKAP UNTUK GRUP WHATSAPP (permintaan Kak Firda, 24 Des 2026)
 *
 * Dulu Kak Firda menyusun rangkuman bulanan dengan tangan dari daftar
 * pengajuan, lalu menempelkannya di grup STAFF ALLEGRO. Berkas ini
 * menyusunnya otomatis dari bahan rekap yang sama, supaya angkanya tidak
 * pernah berbeda dengan Rekap Bulanan dan payroll.
 *
 * Hanya menghitung, tanpa Firestore, supaya bisa diuji `npm run uji`.
 *
 * Yang masuk (urutan Kak Firda): izin, sakit (bersurat / tanpa surat),
 * WFH, izin terlambat, lembur, cuti, tidak absen masuk (alpa), tidak absen
 * pulang. Pengajuan yang ditolak/dibatalkan tidak ditulis; yang masih
 * diajukan ditandai "(menunggu persetujuan)".
 */

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function tglPendek(t: string): string {
  return `${Number(t.slice(8, 10))} ${BULAN_PENDEK[Number(t.slice(5, 7)) - 1]}`;
}

/** "16 Nov", "16–18 Nov", atau "30 Nov – 2 Des" */
function rentang(dari: string, sampai: string): string {
  if (dari === sampai) return tglPendek(dari);
  if (dari.slice(0, 7) === sampai.slice(0, 7)) return `${Number(dari.slice(8, 10))}–${tglPendek(sampai)}`;
  return `${tglPendek(dari)} – ${tglPendek(sampai)}`;
}

/** Alasan dirapikan: huruf kecil di depan supaya enak disambung "Izin …, <alasan>". */
function alasanRapi(s?: string): string {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : "";
}

function jamTeks(j?: string): string {
  return String(j || "").replace(".", ":");
}

interface Kejadian {
  tanggal: string;
  teks: string;
}

function teksCuti(c: PengajuanCuti): string {
  const aturan = JENIS_CUTI[c.jenis];
  const label = aturan?.label || c.jenis;
  const alasan = alasanRapi(c.alasan);
  let isi: string;
  switch (c.jenis) {
    case "SAKIT":
      isi = c.lampiranUrl || c.suratDiterimaOleh ? "Sakit dengan surat dokter" : "Sakit tanpa surat dokter";
      break;
    case "DATANG_TERLAMBAT":
      isi = `Izin terlambat${alasan ? `, ${alasan}` : ""}`;
      break;
    case "PULANG_AWAL":
      isi = `Izin pulang lebih awal${c.jamKeluar ? ` pukul ${jamTeks(c.jamKeluar)}` : ""}${alasan ? `, ${alasan}` : ""}`;
      break;
    case "MENINGGALKAN_KANTOR":
      isi = `Izin keluar kantor${c.jamKeluar ? ` ${jamTeks(c.jamKeluar)}${c.jamKembali ? `–${jamTeks(c.jamKembali)}` : ""}` : ""}${alasan ? `, ${alasan}` : ""}`;
      break;
    case "LUPA_ABSEN": {
      const apa = c.lupaAbsen === "MASUK" ? " masuk" : c.lupaAbsen === "PULANG" ? " pulang" : c.lupaAbsen === "KEDUANYA" ? " masuk & pulang" : "";
      isi = `Lupa absen${apa}${alasan ? `, ${alasan}` : ""}`;
      break;
    }
    case "TIDAK_MASUK_KERJA":
    case "TANPA_GAJI":
      isi = `${c.jenis === "TANPA_GAJI" ? "Izin tanpa gaji" : "Izin tidak masuk"}${alasan ? `, ${alasan}` : ""}`;
      break;
    case "WFH":
      isi = `WFH${alasan ? `, ${alasan}` : ""}`;
      break;
    case "DINAS_LUAR":
    case "LANGSUNG_KE_LAPANGAN":
    case "MEETING":
      isi = `${label}${alasan ? `, ${alasan}` : ""}`;
      break;
    default:
      // Seluruh jenis cuti (tahunan, menikah, keluarga meninggal, dst.)
      isi = c.jenis === "TAHUNAN" ? "Cuti" : label.toLowerCase().startsWith("cuti") ? label : `Cuti ${label.toLowerCase()}`;
  }
  return isi + (c.status === "DIAJUKAN" ? " (menunggu persetujuan)" : "");
}

function teksLembur(l: PengajuanLembur): string {
  const libur = jenisPengajuan(l) === "MASUK_LIBUR";
  const isi = libur
    ? `Masuk hari libur ${jamTeks(l.jamMulai)}–${jamTeks(l.jamSelesai)}`
    : `Lembur sampai pukul ${jamTeks(l.jamSelesai)}`;
  return isi + (l.status === "DIAJUKAN" ? " (menunggu persetujuan)" : "");
}

export function susunTeksWaRekap(opsi: {
  hasil: HasilRekap;
  baris: BarisRekap[];
  cuti: PengajuanCuti[];
  lembur: PengajuanLembur[];
  judul?: string;
}): { teks: string; jumlahOrang: number; jumlahKejadian: number } {
  const { hasil } = opsi;
  const awal = hasil.tanggal[0];
  const akhir = hasil.tanggal[hasil.tanggal.length - 1];
  const masihBerlaku = (s: string) => s === "DISETUJUI" || s === "DIAJUKAN";

  const blok: string[] = [];
  let jumlahKejadian = 0;

  opsi.baris.forEach((b) => {
    const kejadian: Kejadian[] = [];

    opsi.cuti
      .filter((c) => c.employeeId === b.employeeId && masihBerlaku(c.status))
      .filter((c) => c.tanggalMulai <= akhir && c.tanggalSelesai >= awal)
      .forEach((c) => {
        const dari = c.tanggalMulai < awal ? awal : c.tanggalMulai;
        const sampai = c.tanggalSelesai > akhir ? akhir : c.tanggalSelesai;
        kejadian.push({ tanggal: dari, teks: `${rentang(dari, sampai)} – ${teksCuti(c)}` });
      });

    opsi.lembur
      .filter((l) => l.employeeId === b.employeeId && masihBerlaku(l.status))
      .filter((l) => l.tanggal >= awal && l.tanggal <= akhir)
      .forEach((l) => kejadian.push({ tanggal: l.tanggal, teks: `${tglPendek(l.tanggal)} – ${teksLembur(l)}` }));

    // Dari kode harian rekap, supaya sama persis dengan Rekap Bulanan.
    hasil.tanggal.forEach((t) => {
      const k = b.harian[t];
      if (k === "A") kejadian.push({ tanggal: t, teks: `${tglPendek(t)} – Tidak ada absen masuk` });
      if (k === "P") kejadian.push({ tanggal: t, teks: `${tglPendek(t)} – Tidak ada absen pulang` });
    });

    if (!kejadian.length) return;
    kejadian.sort((x, y) => x.tanggal.localeCompare(y.tanggal));
    jumlahKejadian += kejadian.length;
    blok.push(`${blok.length + 1}. ${b.nama.toUpperCase()}\n${kejadian.map((k) => `• ${k.teks}`).join("\n")}`);
  });

  const kepala = [
    "*REKAP ABSENSI KARYAWAN ALLEGRO*",
    `*BULAN ${namaBulan(hasil.bulan).toUpperCase()}*`,
    `Periode ${tglPendek(awal)} ${awal.slice(0, 4)} – ${tglPendek(akhir)} ${akhir.slice(0, 4)}`,
  ];
  if (opsi.judul) kepala.push(opsi.judul);

  const isi = blok.length ? blok.join("\n\n") : "Tidak ada izin, sakit, cuti, lembur, maupun absen yang terlewat.";
  return {
    teks: `${kepala.join("\n")}\n\n${isi}`,
    jumlahOrang: blok.length,
    jumlahKejadian,
  };
}
