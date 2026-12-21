import { tanggalPembagiUpah } from "@/lib/periode-gaji";
import { BULAN_MULAI_TANPA_PULANG_ALPA, BULAN_UANG_SISA_CUTI, HARI_PEMBAGI_TARIF_LEMBUR_STAF, JAM_PEMBAGI_TARIF_LEMBUR_STAF, PEMBAGI_UANG_SISA_CUTI, TARIF_INSENTIF_PROYEK } from "@/lib/constants";
import type { BarisRekap } from "@/lib/rekap-kantor";
import { hariLibur } from "@/lib/lembur";
import type { BarisTunjangan, Employee, EmployeeLoan, GajiBulanan, HariLibur, ItemPayrollBulanan, CaraTunjangan, JenisTunjangan, PembagianBayar, StatusPayroll, TipeHitungGaji } from "@/types";

/**
 * PAYROLL BULANAN STAF KANTOR - perhitungan murni.
 *
 * Tidak membaca Firestore dan tidak menyentuh layar, supaya bisa diuji
 * dengan `npm run uji`.
 *
 *   Kotor     = gaji pokok + tunjangan + bonus + lembur + uang kerajinan
 *               + tambahan lain + insentif proyek + bonus admin
 *               + bonus pengerjaan gajian
 *   Potongan  = denda telat + potongan alpa + potongan BPJS + potongan bon
 *               + potongan lain
 *   Diterima  = kotor - potongan
 *
 * Otomatis  : gaji pokok (dari Gaji Pokok), angka kehadiran dan denda
 *             telat (dari rekap bulanan), usulan potongan bon (cicilan),
 *             potongan BPJS (dari iuran di data karyawan), dan sejak
 *             10 Okt 2026 (jawaban client A1, A2) lembur serta potongan alpa:
 *               upah sehari    = gaji pokok / hari kerja bulan itu
 *               potongan alpa  = hari tidak dibayar x upah sehari (alpa + izin +
 *                                sakit lewat jatah, Firda 10 Des 2026)
 *               lembur         = jam disetujui x (gaji pokok / 26 / 8), Firda 10 Des 2026
 *             Keduanya masih bisa dikoreksi HR; hitung ulang hanya menimpa
 *             yang belum dikoreksi (lihat `pakaiKoreksi`).
 * Manual    : bonus, uang kerajinan (khusus Owner), tambahan lain,
 *             potongan lain, insentif proyek ((proyek - pengurang asisten)
 *             x tarif), bonus admin, bonus pengerjaan gajian (21 Des 2026).
 *
 * Potongan bon tidak pernah membuat gaji minus: dibatasi sisa bon dan
 * sisa gaji setelah potongan lain. Aturan yang sama dengan payroll mingguan.
 */

/**
 * Hari kerja dalam satu periode gaji penuh: hari kalender dikurangi Minggu
 * dan hari libur terdaftar. Sabtu hari kerja biasa (client, 10 Okt 2026).
 * Dipakai sebagai pembagi upah sehari, jadi dihitung seperiode penuh - bukan
 * hanya hari yang sudah lewat seperti `BarisRekap.hariKerja`. Sejak cut-off
 * tanggal 26 (30 Nov 2026) periodenya 27 s.d. 26; bulan peralihan tetap
 * sebulan kalender (lihat `tanggalPembagiUpah`).
 */
export function hariKerjaBulan(bulan: string, libur: Pick<HariLibur, "tanggal">[]): number {
  return tanggalPembagiUpah(bulan).filter((t) => !hariLibur(t, libur)).length;
}

/** Tarif lembur per jam staf bulanan bila tidak ditetapkan per orang: gaji pokok / 26 / 8 (Firda, 10 Des 2026). */
export function tarifLemburStaf(gajiPokok: number): number {
  if (!(gajiPokok > 0)) return 0;
  return Math.round(gajiPokok / HARI_PEMBAGI_TARIF_LEMBUR_STAF / JAM_PEMBAGI_TARIF_LEMBUR_STAF);
}

/**
 * Hari kerja periode gaji yang jatuh sebelum tanggal masuk atau sesudah
 * tanggal keluar: tidak dibayar, sehingga gaji pokok proporsional dengan
 * hari kerja yang dijalani (Firda, 10 Des 2026).
 */
export function hariLuarMasaKerja(
  tanggalPeriode: string[],
  libur: Pick<HariLibur, "tanggal">[],
  masa: { joinDate?: string; tanggalKeluar?: string }
): number {
  return tanggalPeriode.filter(
    (t) =>
      !hariLibur(t, libur) &&
      ((!!masa.joinDate && t < masa.joinDate) || (!!masa.tanggalKeluar && t > masa.tanggalKeluar))
  ).length;
}

/** Upah sehari staf kantor, dibulatkan ke rupiah supaya angka di slip sama dengan yang dikalikan. */
export function upahSehariStaf(gajiPokok: number, hariKerja: number): number {
  if (!(gajiPokok > 0) || !(hariKerja > 0)) return 0;
  return Math.round(gajiPokok / hariKerja);
}

/**
 * Uang rajin tetap diisi Owner secara manual (client A3, 10 Okt 2026); sistem
 * hanya menandai layak atau tidak. Gugur bila ada telat (termasuk yang
 * berizin - "tidak ada telat" dibaca apa adanya), alpa, izin, sakit, atau
 * cuti. Dinas luar tidak menggugurkan karena tetap bekerja.
 */
export function periksaUangRajin(
  r: Pick<BarisRekap, "alpa" | "izin" | "sakit"> & Partial<BarisRekap>
): { layak: boolean; penggugur: string[] } {
  const penggugur: string[] = [];
  // Telat TIDAK menggugurkan: uang rajin dipengaruhi kehadiran, bukan
  // keterlambatan (jawaban Firda, 10 Des 2026).
  if (r.alpa > 0) penggugur.push(`alpa ${r.alpa} hari`);
  if (r.izin > 0) penggugur.push(`izin ${r.izin} hari`);
  if (r.sakit > 0) penggugur.push(`sakit ${r.sakit} hari`);
  // Cuti TIDAK menggugurkan (jawaban Firda, 10 Des 2026).
  return { layak: penggugur.length === 0, penggugur };
}

/**
 * Jatah sakit BERSURAT yang tetap dibayar dalam setahun; hari ke-7 dst.
 * dipotong. Sakit tanpa lampiran surat langsung dipotong dan tidak memakai
 * jatah (Firda, 10 Des 2026).
 */
export const JATAH_SAKIT_SETAHUN = 6;

/**
 * Berapa hari sakit BULAN INI yang dipotong: semua yang tanpa surat, ditambah
 * yang bersurat tetapi jatahnya sudah habis (mengingat sakit bersurat di
 * bulan-bulan sebelumnya pada tahun yang sama).
 */
export function sakitDipotong(sakitBulanIni: number, sakitSebelumnya: number, tanpaSurat = 0): number {
  const kini = Math.max(0, sakitBulanIni || 0);
  const tanpa = Math.min(kini, Math.max(0, tanpaSurat || 0));
  const bersurat = kini - tanpa;
  const dulu = Math.max(0, sakitSebelumnya || 0);
  return tanpa + Math.max(0, dulu + bersurat - JATAH_SAKIT_SETAHUN) - Math.max(0, dulu - JATAH_SAKIT_SETAHUN);
}

/**
 * Hari yang tidak dibayar bulan itu: alpa + izin tidak masuk + sakit yang
 * lewat jatah. Cuti tidak memotong. Berlaku untuk semua staf dan kedua tipe
 * hitung (jawaban Firda, 10 Des 2026).
 */
export function hariTidakDibayar(
  r: Pick<BarisRekap, "alpa" | "izin" | "sakit" | "sakitTanpaSurat">,
  sakitSebelumnya = 0
): number {
  return Math.max(0, r.alpa || 0) + Math.max(0, r.izin || 0) + sakitDipotong(r.sakit, sakitSebelumnya, r.sakitTanpaSurat);
}

/**
 * Memilih antara angka otomatis baru dan isian lama saat hitung ulang:
 *  - belum pernah ada isian           -> otomatis baru
 *  - isian masih sama dengan otomatis
 *    yang dulu (belum dikoreksi)      -> otomatis baru
 *  - selain itu (dikoreksi HR, atau payroll lama tanpa penanda otomatis)
 *                                     -> isian lama dipertahankan
 */
function pakaiKoreksi(lama: number | undefined, otomatisLama: number | undefined, otomatisBaru: number): number {
  if (lama === undefined) return otomatisBaru;
  if (otomatisLama !== undefined && lama === otomatisLama) return otomatisBaru;
  return lama;
}

export const KOLOM_MANUAL = [
  "bonus",
  "lembur",
  "lemburKet",
  "potonganAlpa",
  "uangKerajinan",
  "tambahanLain",
  "tambahanLainKet",
  "insentifProyekJumlah",
  "insentifProyekPengurang",
  "insentifProyekTarif",
  "insentifProyek",
  "bonusAdmin",
  "bonusPengerjaanGaji",
  "potonganLain",
  "potonganLainKet",
  "potonganBon",
  "potonganBpjs",
  "potonganBpjsKesehatan",
  "potonganBpjsKetenagakerjaan",
  "rekeningPembayar",
  "pembagianBayar",
  "catatan",
  "izinSetengahHari",
] as const;

/** Paling banyak berapa bagian per orang; dijaga juga di rules. */
export const MAKS_PEMBAGIAN_BAYAR = 10;

/** Bagian pembayaran yang sudah dirapikan: nominal bulat, isian kosong dibuang. */
export function rapikanPembagian(daftar: PembagianBayar[] | undefined): PembagianBayar[] {
  return (daftar || [])
    .map((b) => ({
      proyekId: b.proyekId || "",
      proyekNama: b.proyekNama || "",
      rekening: b.rekening || "",
      nominal: Math.round(Number(b.nominal) || 0),
    }))
    .filter((b) => b.nominal !== 0 || b.rekening || b.proyekId);
}

/** Alasan pembagian belum bisa disimpan; kosong = boleh. */
export function periksaPembagian(daftar: PembagianBayar[], bersih: number): string[] {
  const salah: string[] = [];
  if (daftar.length > MAKS_PEMBAGIAN_BAYAR) salah.push(`Paling banyak ${MAKS_PEMBAGIAN_BAYAR} bagian.`);
  daftar.forEach((b, n) => {
    if (!b.rekening) salah.push(`Bagian ${n + 1}: rekening belum dipilih.`);
    if (!(b.nominal > 0)) salah.push(`Bagian ${n + 1}: nominal harus lebih dari nol.`);
  });
  const total = daftar.reduce((t, b) => t + Math.max(0, b.nominal), 0);
  if (total > Math.max(0, bersih)) salah.push("Jumlah pembagian melebihi gaji yang diterima.");
  return salah;
}

/**
 * Rincian transfer satu baris gaji: bagian-bagian yang diisi, lalu sisanya
 * dari rekening pembayar utama. Bila pembagian melebihi gaji (mis. gaji
 * turun setelah hitung ulang), bagian dipotong dari belakang supaya total
 * transfer tidak pernah melebihi yang diterima.
 */
export function rincianBayar(
  i: Pick<ItemPayrollBulanan, "bersih" | "rekeningPembayar" | "pembagianBayar">
): PembagianBayar[] {
  let sisa = Math.max(0, i.bersih || 0);
  const hasil: PembagianBayar[] = [];
  for (const b of rapikanPembagian(i.pembagianBayar)) {
    const n = Math.min(sisa, Math.max(0, b.nominal));
    if (n > 0) hasil.push({ ...b, nominal: n });
    sisa -= n;
  }
  if (sisa > 0 || hasil.length === 0) {
    hasil.push({ proyekId: "", proyekNama: "", rekening: i.rekeningPembayar || "", nominal: sisa });
  }
  return hasil;
}

/** Jumlah transfer per kunci (rekening atau proyek) untuk seluruh baris. */
export function jumlahPerBagian(
  items: Pick<ItemPayrollBulanan, "bersih" | "rekeningPembayar" | "pembagianBayar">[],
  kunci: "rekening" | "proyek"
): Record<string, number> {
  const akum: Record<string, number> = {};
  items.forEach((i) =>
    rincianBayar(i).forEach((b) => {
      const k = kunci === "rekening" ? b.rekening || "Belum dipilih" : b.proyekNama || b.proyekId || "Tanpa proyek";
      akum[k] = (akum[k] || 0) + b.nominal;
    })
  );
  return akum;
}

/**
 * Iuran BPJS seorang karyawan, dipisah (client A6, 10 Okt 2026). Kolom lama
 * `iuranBpjs` dibaca sebagai Ketenagakerjaan selama kolom barunya belum
 * diisi, karena saat kolom lama dipakai perusahaan belum punya BPJS Kesehatan.
 */
export function iuranBpjsKaryawan(
  e: Pick<Employee, "iuranBpjs" | "iuranBpjsKesehatan" | "iuranBpjsKetenagakerjaan"> | undefined
): { kesehatan: number; ketenagakerjaan: number } {
  return {
    kesehatan: Math.max(0, Math.round(e?.iuranBpjsKesehatan || 0)),
    ketenagakerjaan: Math.max(0, Math.round(e?.iuranBpjsKetenagakerjaan ?? e?.iuranBpjs ?? 0)),
  };
}

export type IsianManual = Pick<ItemPayrollBulanan, (typeof KOLOM_MANUAL)[number]>;

/** Isian dari hitungan sebelumnya yang dibawa ke hitung ulang, berikut penanda angka otomatisnya. */
export type IsianLama = Partial<IsianManual> & Pick<ItemPayrollBulanan, "lemburOtomatis" | "potonganAlpaOtomatis">;

export type ItemBaru = Omit<ItemPayrollBulanan, "id" | "payrollId" | "createdAt" | "updatedAt">;

/**
 * Tunjangan tetap bulan itu. Semua jenis yang aktif ikut dicantumkan,
 * yang tidak didapat bernilai nol - supaya slip mencetak barisnya lengkap
 * seperti form lama. Tunjangan harian dikali hari masuk kerja (hadir +
 * dinas luar), karena dinas tetap bekerja.
 */
export function hitungTunjangan(
  jenis: JenisTunjangan[],
  gaji: GajiBulanan | null,
  hariMasuk: number,
  /** Faktor kehadiran untuk tipe PRORATA (`faktorKehadiran`). Kosong = 1. */
  faktor = 1,
  /** Pengali khusus: hari dinas luar disetujui dan hari berlembur. Kosong = 0. */
  hari: { dinasLuar?: number; lembur?: number; masukLibur?: number; layakRajin?: boolean } = {}
): BarisTunjangan[] {
  return jenis
    .filter((j) => j.aktif)
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
    .map((j) => {
      const tarif = Math.max(0, Math.round(gaji?.tunjangan?.[j.id] || 0));
      const cara = caraTunjangan(gaji, j);
      // PRORATA: nominal BULANAN dikali faktor yang sama dengan gaji pokok.
      if (cara === "PRORATA") {
        const jumlahSatuan = tarif ? faktor : 0;
        return { jenisId: j.id, nama: j.nama, satuan: "PRORATA" as const, tarif, jumlahSatuan, total: Math.round(tarif * jumlahSatuan) };
      }
      const pengali =
        cara === "HARI" ? hariMasuk
        : cara === "HARI_DINAS" ? Math.max(0, hari.dinasLuar || 0)
        : cara === "HARI_LEMBUR" ? Math.max(0, hari.lembur || 0)
        : cara === "HARI_MINGGU" ? Math.max(0, hari.masukLibur || 0)
        : cara === "RAJIN" ? (hari.layakRajin ? 1 : 0)
        : 1;
      const jumlahSatuan = tarif ? pengali : 0;
      return { jenisId: j.id, nama: j.nama, satuan: cara, tarif, jumlahSatuan, total: tarif * jumlahSatuan };
    });
}

/**
 * Cara hitung satu jenis tunjangan untuk satu catatan gaji. Urutan:
 * pilihan per orang (`caraTunjangan`) -> catatan lama ber-tipe PRORATA untuk
 * jenis per hari -> satuan bawaan jenisnya.
 */
export function caraTunjangan(
  gaji: Pick<GajiBulanan, "tipeHitung" | "caraTunjangan"> | null | undefined,
  jenis: Pick<JenisTunjangan, "id" | "satuan">
): CaraTunjangan {
  const pilih = gaji?.caraTunjangan?.[jenis.id];
  if (pilih && pilih in NAMA_CARA_TUNJANGAN) return pilih;
  if (jenis.satuan === "HARI") return tipeHitungGaji(gaji) === "PRORATA" ? "PRORATA" : "HARI";
  return "BULAN";
}

export const NAMA_CARA_TUNJANGAN: Record<CaraTunjangan, string> = {
  BULAN: "Per bulan (penuh)",
  HARI: "Per hari masuk",
  PRORATA: "Per bulan, ikut gaji pokok",
  HARI_DINAS: "Per hari dinas luar (disetujui)",
  HARI_LEMBUR: "Per hari lembur lewat 22.00 (disetujui)",
  HARI_MINGGU: "Per hari masuk Minggu/libur (disetujui)",
  RAJIN: "Uang rajin: hanya bila tanpa alpa, izin, sakit",
};

/** Pembagi lembur dalam rumus pengali: selalu 26 hari, 8 jam sehari (Firda, 10 Des 2026). */
export const HARI_PEMBAGI_LEMBUR_PENGALI = 26;
export const JAM_SEHARI_PENGALI = 8;

/**
 * Pengali gaji pokok untuk orang tertentu (Firda, 10 Des 2026):
 *   total masuk kerja / hari kerja sebulan + (jam lembur / 8) / 26
 * "Total masuk kerja" = hari kerja sebulan - hari tidak dibayar + hari masuk
 * Minggu/libur yang disetujui (cuti, dinas luar, dan sakit yang tidak
 * dipotong dihitung masuk). Dibatasi `batas` bila diisi; kelebihannya hangus.
 * Dibulatkan 4 angka supaya yang tercetak sama dengan yang dikalikan.
 */
export function pengaliGajiPokok(opsi: {
  hariKerjaSebulan: number;
  tidakDibayar: number;
  masukLibur: number;
  /** 0 bila lembur orang ini dibayar terpisah per jam. */
  jamLembur: number;
  batas?: number;
}): { pengali: number; sebelumBatas: number } {
  if (!(opsi.hariKerjaSebulan > 0)) return { pengali: 1, sebelumBatas: 1 };
  const masuk = Math.max(0, opsi.hariKerjaSebulan - Math.max(0, opsi.tidakDibayar || 0)) + Math.max(0, opsi.masukLibur || 0);
  const mentah =
    masuk / opsi.hariKerjaSebulan +
    Math.max(0, opsi.jamLembur || 0) / JAM_SEHARI_PENGALI / HARI_PEMBAGI_LEMBUR_PENGALI;
  const bulat4 = (n: number) => Math.round(n * 10000) / 10000;
  const sebelumBatas = bulat4(mentah);
  const batas = opsi.batas && opsi.batas > 0 ? opsi.batas : Infinity;
  return { pengali: bulat4(Math.min(mentah, batas)), sebelumBatas };
}

/** Id baris tambahan gaji pokok dari pengali (bukan jenis tunjangan sungguhan). */
export const ID_BARIS_PENGALI = "__pengali";

/** Id baris uang sisa cuti (gaji Desember 2026), juga bukan jenis tunjangan sungguhan. */
export const ID_BARIS_SISA_CUTI = "__sisaCuti";

/** Nilai satu hari sisa cuti yang diuangkan: gaji pokok / 26, tanpa tunjangan (Firda). */
export function tarifUangSisaCuti(gajiPokok: number): number {
  return gajiPokok > 0 ? Math.round(gajiPokok / PEMBAGI_UANG_SISA_CUTI) : 0;
}

/** Baris "Uang Sisa Cuti" untuk payroll bulan BULAN_UANG_SISA_CUTI; null bila tidak ada. */
export function barisUangSisaCuti(bulan: string, gajiPokok: number, hari: number): BarisTunjangan | null {
  const n = Math.max(0, Math.floor(Number(hari) || 0));
  const tarif = tarifUangSisaCuti(gajiPokok);
  if (bulan !== BULAN_UANG_SISA_CUTI || n <= 0 || tarif <= 0) return null;
  return {
    jenisId: ID_BARIS_SISA_CUTI,
    nama: `Uang Sisa Cuti ${bulan.slice(0, 4)}`,
    satuan: "HARI",
    tarif,
    jumlahSatuan: n,
    total: tarif * n,
  };
}

/** Akhiran satuan di slip dan rincian: "/hari" atau "/bln". */
export function satuanTunjangan(cara: CaraTunjangan): "hari" | "bln" {
  return cara === "HARI" || cara === "HARI_DINAS" || cara === "HARI_LEMBUR" || cara === "HARI_MINGGU" ? "hari" : "bln";
}

/**
 * Jumlah hari dalam periode gaji yang tertutup izin Dinas luar yang
 * DISETUJUI (jawaban Firda, 10 Des 2026). Dihitung dari pengajuannya, bukan
 * dari rekap: orang yang dinas luar tetapi tetap absen tercatat "hadir" di
 * rekap. Semua hari kalender dihitung, termasuk Minggu, karena ia tetap di luar.
 */
export function hariDinasLuar(
  cuti: { employeeId: string; jenis: string; status: string; tanggalMulai: string; tanggalSelesai: string }[],
  employeeId: string,
  tanggalPeriode: string[]
): number {
  const milik = cuti.filter((c) => c.employeeId === employeeId && c.jenis === "DINAS_LUAR" && c.status === "DISETUJUI");
  if (milik.length === 0) return 0;
  return tanggalPeriode.filter((t) => milik.some((c) => c.tanggalMulai <= t && c.tanggalSelesai >= t)).length;
}

/** Tipe hitung sebuah catatan gaji; catatan lama tanpa tipe = HARIAN (cara lama). */
export function tipeHitungGaji(gaji: Pick<GajiBulanan, "tipeHitung"> | null | undefined): TipeHitungGaji {
  return gaji?.tipeHitung === "PRORATA" ? "PRORATA" : "HARIAN";
}

/**
 * Bagian gaji pokok yang tetap dibayar setelah potongan tidak masuk:
 * (hari kerja sebulan - hari tidak dibayar) / hari kerja sebulan, dibulatkan
 * 4 angka supaya yang tercetak di slip sama dengan yang dikalikan. Rumus
 * dikonfirmasi Firda (10 Des 2026); "hari tidak dibayar" = `hariTidakDibayar`
 * (alpa + izin + sakit lewat jatah), sama dengan yang memotong gaji pokok.
 */
export function faktorKehadiran(alpa: number, hariKerjaSebulan: number): number {
  if (!(hariKerjaSebulan > 0)) return 1;
  const f = (hariKerjaSebulan - Math.max(0, alpa || 0)) / hariKerjaSebulan;
  return Math.round(Math.min(1, Math.max(0, f)) * 10000) / 10000;
}

/** "0,88" untuk faktor prorata; bilangan bulat apa adanya. */
export function teksJumlahSatuan(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
}

const bulat = (n: unknown) => {
  const x = Math.round(Number(n) || 0);
  return x > 0 ? x : 0;
};

/** Gaji pokok yang berlaku pada bulan itu. */
export function gajiUntukBulan(daftar: GajiBulanan[], employeeId: string, bulan: string): GajiBulanan | null {
  return (
    daftar
      .filter(
        (g) =>
          g.employeeId === employeeId &&
          g.berlakuMulai <= bulan &&
          (g.berlakuSampai === null || g.berlakuSampai >= bulan)
      )
      .sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai))[0] || null
  );
}

/** Usulan potongan bon bulan itu: cicilannya, tidak lebih dari sisa. */
export function usulanPotonganBon(bon: EmployeeLoan | undefined, bulan: string): number {
  if (!bon || bon.remainingAmount <= 0) return 0;
  if (bon.mulaiPotong && bulan < bon.mulaiPotong) return 0;
  const cicilan = bon.cicilanPerBulan > 0 ? bon.cicilanPerBulan : bon.remainingAmount;
  return Math.min(cicilan, bon.remainingAmount);
}

/**
 * Insentif proyek = (proyek ditangani - pengurang asisten) x tarif. Pengurang
 * tidak bisa melebihi jumlah proyek (dijaga juga di rules).
 */
export function hitungInsentifProyek(jumlah: unknown, pengurang: unknown, tarif: unknown) {
  const a = bulat(jumlah);
  const b = Math.min(bulat(pengurang), a);
  const t = bulat(tarif);
  return { jumlah: a, pengurang: b, tarif: t, total: (a - b) * t };
}

/** Menghitung ulang kotor, potongan, dan diterima dari isian yang ada. */
export function hitungAngka<T extends ItemBaru>(item: T): T {
  const bonus = bulat(item.bonus);
  const totalTunjangan = item.totalTunjangan || 0;
  const lembur = bulat(item.lembur);
  const uangKerajinan = bulat(item.uangKerajinan);
  const tambahanLain = bulat(item.tambahanLain);
  const ins = hitungInsentifProyek(item.insentifProyekJumlah, item.insentifProyekPengurang, item.insentifProyekTarif ?? TARIF_INSENTIF_PROYEK);
  const bonusAdmin = bulat(item.bonusAdmin);
  const bonusPengerjaanGaji = bulat(item.bonusPengerjaanGaji);
  const potonganAlpa = bulat(item.potonganAlpa);
  const potonganLain = bulat(item.potonganLain);
  const izinSetengahHari = bulat(item.izinSetengahHari);
  // BPJS dipisah (client A6, 10 Okt 2026): totalnya selalu jumlah keduanya.
  // Baris lama yang belum punya pemisahan memakai totalnya apa adanya,
  // dibaca sebagai Ketenagakerjaan.
  const sudahDipisah = item.potonganBpjsKesehatan !== undefined || item.potonganBpjsKetenagakerjaan !== undefined;
  const potonganBpjsKesehatan = sudahDipisah ? bulat(item.potonganBpjsKesehatan) : 0;
  const potonganBpjsKetenagakerjaan = sudahDipisah ? bulat(item.potonganBpjsKetenagakerjaan) : bulat(item.potonganBpjs);
  const potonganBpjs = potonganBpjsKesehatan + potonganBpjsKetenagakerjaan;

  const kotor =
    item.gajiPokok + totalTunjangan + bonus + lembur + uangKerajinan + tambahanLain + ins.total + bonusAdmin + bonusPengerjaanGaji;
  // BPJS ikut dipotong sebelum bon: iuran harus tetap dibayar, bon bisa
  // menunggu bulan berikutnya.
  const potonganNonBon = item.dendaTelat + potonganAlpa + potonganLain + potonganBpjs;
  const ruangBon = Math.max(0, kotor - potonganNonBon);
  const potonganBon = Math.min(bulat(item.potonganBon), item.sisaBon, ruangBon);
  const totalPotongan = potonganNonBon + potonganBon;

  return {
    ...item,
    bonus,
    lembur,
    uangKerajinan,
    tambahanLain,
    insentifProyekJumlah: ins.jumlah,
    insentifProyekPengurang: ins.pengurang,
    insentifProyekTarif: ins.tarif,
    insentifProyek: ins.total,
    bonusAdmin,
    bonusPengerjaanGaji,
    potonganAlpa,
    potonganLain,
    izinSetengahHari,
    potonganBpjs,
    potonganBpjsKesehatan,
    potonganBpjsKetenagakerjaan,
    potonganBon,
    kotor,
    totalPotongan,
    bersih: kotor - totalPotongan,
  };
}

export function susunItemBulanan(opsi: {
  bulan: string;
  rekap: BarisRekap;
  gaji: GajiBulanan | null;
  bon: EmployeeLoan | undefined;
  /** Jenis tunjangan yang diatur di aplikasi. Kosong = tanpa tunjangan. */
  jenisTunjangan?: JenisTunjangan[];
  /** Iuran BPJS lama (belum dipisah) dari data karyawan; dibaca sebagai Ketenagakerjaan. */
  iuranBpjs?: number;
  iuranBpjsKesehatan?: number;
  iuranBpjsKetenagakerjaan?: number;
  /** Rekening pembayar dari data karyawan; bawaan untuk periode ini. */
  rekeningPembayar?: string;
  /**
   * Hari kerja sebulan penuh (`hariKerjaBulan`), pembagi upah sehari.
   * Kosong = pakai hari kerja rekap (sama untuk bulan yang sudah lewat).
   */
  hariKerjaBulan?: number;
  /** Jam lembur (jenis LEMBUR) yang disetujui bulan itu. Kosong = 0. */
  jamLembur?: number;
  /** Hari izin Dinas luar disetujui dalam periode (`hariDinasLuar`). Kosong = 0. */
  hariDinasLuar?: number;
  /** Hari yang punya lembur disetujui dalam periode. Kosong = 0. */
  hariLembur?: number;
  /** Hari sakit BERSURAT di payroll bulan-bulan sebelumnya tahun yang sama (untuk jatah 6 hari). Kosong = 0. */
  sakitSebelumnya?: number;
  /** Karyawan yang tidak dihitung lembur (employees.tanpaLembur): lembur dikunci nol. */
  tanpaLembur?: boolean;
  /**
   * Hari kerja periode ini di luar masa kerja (sebelum tanggal masuk atau
   * sesudah tanggal keluar): gaji pokok proporsional (Firda, 10 Des 2026). Kosong = 0.
   */
  hariLuarMasaKerja?: number;
  /** Hari sisa cuti tahunan yang diuangkan (hanya bulan BULAN_UANG_SISA_CUTI). Kosong = 0. */
  hariSisaCuti?: number;
  /** Isian dari hitungan sebelumnya, supaya hitung ulang tidak menghapus koreksi. */
  lama?: IsianLama;
}): ItemBaru {
  const r = opsi.rekap;
  const lama = opsi.lama || {};
  const hariKerjaSebulan = opsi.hariKerjaBulan ?? r.hariKerja;
  const sakitSebelumnya = Math.max(0, opsi.sakitSebelumnya || 0);
  const hariDinas = Math.max(0, opsi.hariDinasLuar || 0);
  const hariBerlembur = opsi.tanpaLembur ? 0 : Math.max(0, opsi.hariLembur || 0);
  const masukLibur = Math.max(0, r.masukLiburDisetujui || 0);
  // Untuk pengali: masuk libur dihitung per jam (2 jam = 2/8 hari). Rekap lama tanpa jam = hari penuh.
  const masukLiburPengali = Math.max(0, r.masukLiburHari ?? masukLibur);
  // Lupa absen pulang di hari kerja = alpa mulai gaji Desember 2026 (Firda).
  const tanpaPulangAlpa =
    opsi.bulan >= BULAN_MULAI_TANPA_PULANG_ALPA
      ? Math.max(0, (r.tidakAbsenPulang || 0) - (r.tidakAbsenPulangLibur || 0))
      : 0;
  const luarMasaKerja = Math.max(0, opsi.hariLuarMasaKerja || 0);
  // Izin setengah hari yang diputuskan dipotong (diisi Finance): 1/2 hari per kejadian.
  const izinSetengah = Math.max(0, Math.round(Number(lama.izinSetengahHari) || 0));
  const uangRajin = periksaUangRajin(r);
  if (tanpaPulangAlpa > 0) {
    uangRajin.layak = false;
    uangRajin.penggugur.push(`tidak absen pulang ${tanpaPulangAlpa} hari (alpa)`);
  }
  if (izinSetengah > 0) {
    uangRajin.layak = false;
    uangRajin.penggugur.push(`izin setengah hari ${izinSetengah} kali`);
  }
  const tidakDibayar = hariTidakDibayar(r, sakitSebelumnya) + izinSetengah * 0.5 + tanpaPulangAlpa + luarMasaKerja;
  const tunjangan = hitungTunjangan(opsi.jenisTunjangan || [], opsi.gaji, Math.max(0, r.hadir + r.dinas - tanpaPulangAlpa), faktorKehadiran(tidakDibayar, hariKerjaSebulan), {
    dinasLuar: hariDinas,
    lembur: hariBerlembur,
    masukLibur,
    layakRajin: uangRajin.layak,
  });
  const upahSehari = upahSehariStaf(opsi.gaji?.gajiPokok || 0, hariKerjaSebulan);
  // Tarif yang sudah disepakati per orang mengalahkan rumus (jawaban Firda, 10 Des 2026).
  const tarifTetap = Math.max(0, Math.round(opsi.gaji?.tarifLemburTetap || 0));
  const tarifLembur = tarifTetap || tarifLemburStaf(opsi.gaji?.gajiPokok || 0);
  const lemburJam = opsi.tanpaLembur ? 0 : Math.max(0, opsi.jamLembur || 0);

  // Orang tertentu memakai pengali gaji pokok (Firda, 10 Des 2026). Lemburnya
  // bisa ikut masuk pengali (tidak dibayar per jam) atau tetap terpisah.
  const gajiPokok = opsi.gaji?.gajiPokok || 0;
  const pakaiPengali = !!opsi.gaji?.pakaiPengali && gajiPokok > 0;
  const lemburKePengali = pakaiPengali && !!opsi.gaji?.lemburMasukPengali;
  const hasilPengali = pakaiPengali
    ? pengaliGajiPokok({
        hariKerjaSebulan,
        tidakDibayar,
        masukLibur: masukLiburPengali,
        jamLembur: lemburKePengali ? lemburJam : 0,
        batas: opsi.gaji?.batasPengali,
      })
    : null;
  if (hasilPengali && hasilPengali.pengali > 1) {
    // Kelebihan di atas 1 x gaji pokok dicatat sebagai baris penerimaan
    // sendiri, supaya gaji pokok di slip tetap angka kontraknya.
    const lebih = Math.round((hasilPengali.pengali - 1) * 10000) / 10000;
    tunjangan.push({
      jenisId: ID_BARIS_PENGALI,
      nama: lemburKePengali ? "Tambahan Minggu/Libur & Lembur" : "Tambahan Masuk Minggu/Libur",
      satuan: "PRORATA",
      tarif: gajiPokok,
      jumlahSatuan: lebih,
      total: Math.round(gajiPokok * lebih),
    });
  }

  const sisaCuti = barisUangSisaCuti(opsi.bulan, gajiPokok, opsi.hariSisaCuti || 0);
  if (sisaCuti) tunjangan.push(sisaCuti);

  const lemburOtomatis = lemburKePengali ? 0 : Math.round(lemburJam * tarifLembur);
  const potonganAlpaOtomatis = hasilPengali
    ? Math.round(Math.max(0, 1 - hasilPengali.pengali) * gajiPokok)
    : Math.round(tidakDibayar * upahSehari);
  const lembur = opsi.tanpaLembur ? 0 : pakaiKoreksi(lama.lembur, lama.lemburOtomatis, lemburOtomatis);

  // BPJS: isian lama yang belum dipisah dibawa ke Ketenagakerjaan supaya
  // koreksi totalnya tidak hilang saat hitung ulang.
  const iuran = iuranBpjsKaryawan({
    iuranBpjs: opsi.iuranBpjs,
    iuranBpjsKesehatan: opsi.iuranBpjsKesehatan,
    iuranBpjsKetenagakerjaan: opsi.iuranBpjsKetenagakerjaan,
  });
  const lamaDipisah = lama.potonganBpjsKesehatan !== undefined || lama.potonganBpjsKetenagakerjaan !== undefined;
  const potonganBpjsKesehatan = lamaDipisah ? lama.potonganBpjsKesehatan ?? 0 : lama.potonganBpjs !== undefined ? 0 : iuran.kesehatan;
  const potonganBpjsKetenagakerjaan = lamaDipisah
    ? lama.potonganBpjsKetenagakerjaan ?? 0
    : lama.potonganBpjs ?? iuran.ketenagakerjaan;

  return hitungAngka({
    employeeId: r.employeeId,
    employeeName: r.nama,
    divisi: r.divisi,

    gajiPokok: opsi.gaji?.gajiPokok || 0,
    hariKerja: r.hariKerja,
    hadir: r.hadir,
    cuti: r.cuti,
    sakit: r.sakit,
    izin: r.izin,
    dinas: r.dinas,
    alpa: r.alpa,
    tidakAbsenPulang: r.tidakAbsenPulang,
    terlambatKali: r.terlambatKali,
    terlambatMenit: r.terlambatMenit,
    skorTelat: r.skorTelat,
    dendaTelat: r.dendaTelat,
    capaiSp: r.capaiSp,
    sisaBon: opsi.bon?.remainingAmount || 0,
    tunjangan,
    totalTunjangan: tunjangan.reduce((t, x) => t + x.total, 0),
    hariKerjaBulan: hariKerjaSebulan,
    upahSehari,
    tarifLembur,
    tarifLemburTetap: tarifTetap > 0,
    lemburJam,
    lemburOtomatis,
    potonganAlpaOtomatis,
    hariTidakDibayar: tidakDibayar,
    sakitSebelumnya,
    sakitDipotong: sakitDipotong(r.sakit, sakitSebelumnya, r.sakitTanpaSurat),
    sakitTanpaSurat: Math.min(r.sakit, Math.max(0, r.sakitTanpaSurat || 0)),
    sakitBersurat: r.sakit - Math.min(r.sakit, Math.max(0, r.sakitTanpaSurat || 0)),
    hariDinasLuar: hariDinas,
    hariLembur: hariBerlembur,
    hariMasukLibur: masukLibur,
    hariMasukLiburPengali: masukLiburPengali,
    tanpaPulangAlpa,
    hariLuarMasaKerja: luarMasaKerja,
    kandidatSetengahHari: r.kandidatSetengahHari || [],
    izinSetengahHari: izinSetengah,
    izinSetengahDihitung: izinSetengah,
    ...(hasilPengali ? { pengaliGaji: hasilPengali.pengali, pengaliSebelumBatas: hasilPengali.sebelumBatas } : {}),
    layakUangRajin: uangRajin.layak,
    penggugurUangRajin: uangRajin.penggugur,

    bonus: lama.bonus ?? 0,
    lembur,
    // Keterangan ikut otomatis selama belum ditulis sendiri.
    lemburKet: lama.lemburKet || (lemburJam > 0 ? `${lemburJam} jam${lemburKePengali ? " (masuk pengali gaji pokok)" : ""}` : ""),
    potonganAlpa: pakaiKoreksi(lama.potonganAlpa, lama.potonganAlpaOtomatis, potonganAlpaOtomatis),
    uangKerajinan: lama.uangKerajinan ?? 0,
    tambahanLain: lama.tambahanLain ?? 0,
    tambahanLainKet: lama.tambahanLainKet ?? "",
    insentifProyekJumlah: lama.insentifProyekJumlah ?? 0,
    insentifProyekPengurang: lama.insentifProyekPengurang ?? 0,
    insentifProyekTarif: lama.insentifProyekTarif ?? TARIF_INSENTIF_PROYEK,
    insentifProyek: lama.insentifProyek ?? 0,
    bonusAdmin: lama.bonusAdmin ?? 0,
    bonusPengerjaanGaji: lama.bonusPengerjaanGaji ?? 0,
    potonganLain: lama.potonganLain ?? 0,
    potonganLainKet: lama.potonganLainKet ?? "",
    potonganBon: lama.potonganBon ?? usulanPotonganBon(opsi.bon, opsi.bulan),
    // Seperti potongan bon: koreksi manual (termasuk dikosongkan) tidak
    // ditimpa saat hitung ulang. Totalnya dihitung hitungAngka.
    potonganBpjs: 0,
    potonganBpjsKesehatan,
    potonganBpjsKetenagakerjaan,
    rekeningPembayar: lama.rekeningPembayar ?? opsi.rekeningPembayar ?? "",
    pembagianBayar: rapikanPembagian(lama.pembagianBayar),
    catatan: lama.catatan ?? "",

    kotor: 0,
    totalPotongan: 0,
    bersih: 0,
  });
}

/** Hal yang perlu diperhatikan sebelum payroll diajukan. */
export function peringatanItem(i: ItemBaru): string[] {
  const p: string[] = [];
  if (i.gajiPokok <= 0) p.push("Gaji pokok belum diisi");
  const tidakDibayar = i.hariTidakDibayar ?? i.alpa;
  if (tidakDibayar > 0 && i.potonganAlpa === 0) {
    p.push(i.hariTidakDibayar === undefined || i.hariTidakDibayar === i.alpa
      ? `${i.alpa} hari alpa, tetapi potongan alpa nol`
      : `${tidakDibayar} hari tidak dibayar (alpa/izin/sakit), tetapi potongannya nol`);
  }
  if (i.uangKerajinan > 0 && i.layakUangRajin === false) {
    p.push(`Uang kerajinan diisi padahal ${(i.penggugurUangRajin || []).join(", ")}`);
  }
  if ((i.izinSetengahHari || 0) !== (i.izinSetengahDihitung || 0)) {
    p.push("Izin setengah hari diubah: tekan Hitung ulang supaya potongan dan uang rajin menyesuaikan");
  }
  if (i.bersih < 0) p.push("Potongan melebihi gaji");
  const dibagi = rapikanPembagian(i.pembagianBayar).reduce((t, b) => t + b.nominal, 0);
  if (dibagi > Math.max(0, i.bersih)) p.push("Pembagian rekening melebihi gaji yang diterima: periksa bagian Dibagi ke");
  if (i.capaiSp) p.push("Skor telat mencapai SP 1");
  if (i.tidakAbsenPulang > 0) {
    p.push(
      (i.tanpaPulangAlpa || 0) > 0
        ? `${i.tanpaPulangAlpa} hari tidak absen pulang, dihitung alpa (kalau lapor: isi jam pulang di Absensi kantor lalu Hitung ulang)`
        : `${i.tidakAbsenPulang} hari tidak absen pulang`
    );
  }
  return p;
}

export function jumlahkanBulanan(items: ItemBaru[]) {
  return {
    totalKaryawan: items.length,
    totalKotor: items.reduce((t, i) => t + i.kotor, 0),
    totalPotongan: items.reduce((t, i) => t + i.totalPotongan, 0),
    totalBersih: items.reduce((t, i) => t + i.bersih, 0),
    totalDendaTelat: items.reduce((t, i) => t + i.dendaTelat, 0),
    totalPotonganBon: items.reduce((t, i) => t + i.potonganBon, 0),
  };
}

export const NAMA_STATUS: Record<StatusPayroll, string> = {
  DRAFT: "Draft",
  REVIEW: "Diperiksa",
  APPROVED: "Disetujui",
  PAID: "Dibayar",
  LOCKED: "Dikunci",
};

export function warnaStatus(s: StatusPayroll) {
  if (s === "DRAFT") return "bg-surface text-muted";
  if (s === "REVIEW") return "bg-kuning-400/40 text-allegro-800";
  if (s === "APPROVED") return "bg-allegro-100 text-allegro-700";
  if (s === "PAID") return "bg-green-100 text-green-800";
  return "bg-allegro-700 text-white";
}

/**
 * Siapa yang boleh MELIHAT angka gaji pokok. Bawaannya angka selalu
 * tersamar (*********) dan baru tampil kalau orang yang berhak menekan
 * "Tampilkan" - supaya gaji tidak terbaca orang yang kebetulan melihat
 * layar. Admin sistem bisa membuka halaman payroll, tetapi tidak bisa
 * membuka samaran ini.
 */
export const PERAN_LIHAT_GAJI = ["OWNER", "FINANCE", "HR"] as const;
export const SAMARAN_GAJI = "*********";

export function bolehLihatGaji(role: string | null | undefined): boolean {
  return !!role && (PERAN_LIHAT_GAJI as readonly string[]).includes(role);
}
