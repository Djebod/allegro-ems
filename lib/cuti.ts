"use client";

import { keTanggal } from "@/lib/absensi";
import { BATAS_BATAL_CUTI_JAM, BATAS_SURAT_SAKIT_HARI } from "@/lib/constants";
import type { HariLibur, PengajuanCuti, SaldoCuti } from "@/types";

/** Jatah cuti tahunan menurut aturan perusahaan. */
export const JATAH_TAHUNAN = 12;
/** Jatah sakit berbayar dengan surat dokter, per tahun. */
export const JATAH_SAKIT = 6;
/** Pengajuan cuti tahunan minimal sekian hari sebelum tanggal mulai. */
export const MINIMAL_HARI_PENGAJUAN = 7;

export interface AturanJenis {
  label: string;
  kategori: "CUTI" | "IZIN";
  /** Memotong saldo cuti tahunan. */
  potongSaldo: boolean;
  /** Memotong jatah sakit. */
  potongSakit?: boolean;
  /** Batas hari per kejadian. 0 berarti tidak dibatasi. */
  batasPerKejadian: number;
  wajibLampiran: boolean;
  /** Izin yang dihitung per jam, bukan per hari. */
  berbasisJam?: boolean;
  keterangan?: string;
}

/**
 * Daftar jenis cuti dan izin, disalin dari formulir yang dipakai
 * perusahaan sekarang. Angka jatahnya ikut formulir, bukan tebakan.
 */
export const JENIS_CUTI: Record<string, AturanJenis> = {
  TAHUNAN: {
    label: "Cuti tahunan",
    kategori: "CUTI",
    potongSaldo: true,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },
  SAKIT: {
    label: "Sakit",
    kategori: "CUTI",
    potongSaldo: false,
    potongSakit: true,
    batasPerKejadian: 0,
    // Surat boleh menyusul (Firda, 10 Des 2026); tanpa surat, harinya memotong gaji.
    wajibLampiran: false,
    keterangan: "Wajib surat dokter; boleh menyusul paling lambat 3 hari setelah masuk kembali. Tanpa surat, hari sakit memotong gaji. Tidak memotong cuti tahunan.",
  },
  MELAHIRKAN: {
    label: "Melahirkan",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: true,
    keterangan: "2 bulan, tidak memotong cuti tahunan.",
  },
  PERNIKAHAN_KARYAWAN: {
    label: "Pernikahan karyawan",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  MENIKAHKAN_ANAK: {
    label: "Menikahkan anak",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  KHITAN_ANAK: {
    label: "Mengkhitankan anak",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  BAPTIS_ANAK: {
    label: "Membaptis anak",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  KELUARGA_MENINGGAL: {
    label: "Keluarga inti meninggal",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  ISTRI_MELAHIRKAN: {
    label: "Istri melahirkan",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  ISTRI_KEGUGURAN: {
    label: "Istri keguguran",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 1,
    wajibLampiran: false,
  },
  CUTI_BERSAMA: {
    label: "Cuti bersama",
    kategori: "CUTI",
    potongSaldo: true,
    batasPerKejadian: 0,
    wajibLampiran: false,
    keterangan: "Ditetapkan HR, memotong jatah cuti tahunan.",
  },
  TANPA_GAJI: {
    label: "Izin tanpa gaji",
    kategori: "CUTI",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },

  DATANG_TERLAMBAT: {
    label: "Datang terlambat",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
    berbasisJam: true,
  },
  PULANG_AWAL: {
    label: "Pulang lebih awal",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
    berbasisJam: true,
  },
  MENINGGALKAN_KANTOR: {
    label: "Meninggalkan kantor saat jam kerja",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
    berbasisJam: true,
  },
  DINAS_LUAR: {
    label: "Dinas luar",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },
  LANGSUNG_KE_LAPANGAN: {
    label: "Langsung ke lapangan",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },
  MEETING: {
    label: "Meeting di luar",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },
  WFH: {
    label: "WFH (kerja dari rumah)",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
    // Bang Syam & Firda, 26 Des 2026: dihitung bekerja seperti di kantor,
    // termasuk tunjangan harian.
    keterangan: "Dihitung bekerja seperti di kantor (gaji & tunjangan harian tidak dipotong). Tulis pekerjaan yang dikerjakan dari rumah.",
  },
  LUPA_ABSEN: {
    label: "Lupa absen",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: true,
    keterangan: "Wajib melampirkan foto sedang bekerja.",
  },
  TIDAK_MASUK_KERJA: {
    label: "Tidak masuk kerja",
    kategori: "IZIN",
    potongSaldo: false,
    batasPerKejadian: 0,
    wajibLampiran: false,
  },
};

/**
 * Batas izin meninggalkan kantor. Lebih dari ini dihitung setengah hari
 * kerja, sesuai aturan perusahaan.
 */
export const BATAS_IZIN_JAM = 2;

export function selisihJamIzin(jamKeluar?: string, jamKembali?: string): number {
  if (!jamKeluar || !jamKembali) return 0;
  const [h1, m1] = jamKeluar.split(":").map(Number);
  const [h2, m2] = jamKembali.split(":").map(Number);
  const menit = h2 * 60 + m2 - (h1 * 60 + m1);
  return menit > 0 ? Math.round((menit / 60) * 100) / 100 : 0;
}

/**
 * Tulisan isian form per jenis (Bang Syam, 17 Des 2026). Datanya tetap
 * disimpan di kolom yang sama (jamKeluar/jamKembali, tanggalMulai/
 * tanggalSelesai) supaya rekap absensi dan denda telat tidak berubah:
 * - Datang terlambat: jamKeluar = jam masuk seharusnya, jamKembali = perkiraan datang
 * - Pulang lebih awal: jamKeluar = jam pulang, jamKembali = jam pulang seharusnya
 */
export interface TeksForm {
  jam1?: string;
  jam2?: string;
  /** Cukup satu tanggal (tanggalSelesai = tanggalMulai). */
  satuHari?: boolean;
  tglMulai: string;
  tglSelesai: string;
  alasan: string;
  lampiran: string;
}

export function teksForm(jenis: string): TeksForm {
  const dasar: TeksForm = {
    tglMulai: "Tanggal mulai",
    tglSelesai: "Tanggal selesai",
    alasan: "Alasan / keperluan",
    lampiran: "Lampiran",
  };
  switch (jenis) {
    case "DATANG_TERLAMBAT":
      return { ...dasar, jam1: "Jam masuk kerja seharusnya", jam2: "Perkiraan jam datang" };
    case "PULANG_AWAL":
      return { ...dasar, jam1: "Jam pulang", jam2: "Jam pulang seharusnya" };
    case "MENINGGALKAN_KANTOR":
      return { ...dasar, jam1: "Jam keluar", jam2: "Perkiraan jam kembali" };
    case "DINAS_LUAR":
      return { ...dasar, tglMulai: "Tanggal berangkat", tglSelesai: "Tanggal kembali", alasan: "Tujuan & keperluan dinas" };
    case "LANGSUNG_KE_LAPANGAN":
      return { ...dasar, satuHari: true, alasan: "Nama proyek / lokasi lapangan" };
    case "MEETING":
      return { ...dasar, satuHari: true, alasan: "Meeting dengan siapa & di mana" };
    case "LUPA_ABSEN":
      return { ...dasar, satuHari: true, alasan: "Kronologi", lampiran: "Foto sedang bekerja" };
    case "WFH":
      return { ...dasar, tglMulai: "Tanggal WFH", tglSelesai: "Sampai tanggal", alasan: "Pekerjaan yang dikerjakan dari rumah" };
    case "TIDAK_MASUK_KERJA":
      return { ...dasar, tglMulai: "Tanggal", tglSelesai: "Sampai tanggal" };
    case "SAKIT":
      return { ...dasar, tglMulai: "Mulai sakit", tglSelesai: "Sampai tanggal", lampiran: "Surat dokter" };
    default:
      return dasar;
  }
}

function angkaJam(jam: number): string {
  return String(jam).replace(".", ",");
}

/** Keterangan lama izin per jam di bawah isian jam. */
export function teksLamaIzin(jenis: string, jam: number): string {
  if (jenis === "DATANG_TERLAMBAT") return `Terlambat ± ${angkaJam(jam)} jam.`;
  if (jenis === "PULANG_AWAL") return `Pulang ± ${angkaJam(jam)} jam lebih awal.`;
  return `Lama izin ${angkaJam(jam)} jam.`;
}

const TEKS_LUPA: Record<string, string> = { MASUK: "absen masuk", PULANG: "absen pulang", KEDUANYA: "absen masuk & pulang" };

/** Ringkasan jam untuk riwayat dan layar persetujuan; "" bila tidak ada. */
export function teksJamPengajuan(
  p: Pick<PengajuanCuti, "jenis" | "jamKeluar" | "jamKembali" | "lupaAbsen" | "jamMasukSebenarnya" | "jamPulangSebenarnya">
): string {
  if (p.jenis === "LUPA_ABSEN" && p.lupaAbsen) {
    const jam = [
      p.jamMasukSebenarnya ? `datang ${p.jamMasukSebenarnya}` : "",
      p.jamPulangSebenarnya ? `pulang ${p.jamPulangSebenarnya}` : "",
    ].filter(Boolean).join(", ");
    return `lupa ${TEKS_LUPA[p.lupaAbsen] || "absen"}${jam ? ` (${jam})` : ""}`;
  }
  if (!p.jamKeluar) return "";
  if (p.jenis === "DATANG_TERLAMBAT") return `seharusnya masuk ${p.jamKeluar}, datang ± ${p.jamKembali}`;
  if (p.jenis === "PULANG_AWAL") return `pulang ${p.jamKeluar}, seharusnya ${p.jamKembali}`;
  if (p.jenis === "MENINGGALKAN_KANTOR") return `keluar ${p.jamKeluar}, kembali ± ${p.jamKembali}`;
  return `${p.jamKeluar}–${p.jamKembali}`;
}

/**
 * Menghitung hari kerja antara dua tanggal.
 * Perusahaan bekerja enam hari; Minggu dan seluruh hari libur yang
 * terdaftar tidak dihitung sebagai pemakaian cuti.
 */
export function hitungHariKerja(
  mulai: string,
  selesai: string,
  libur: HariLibur[]
): number {
  if (!mulai || !selesai || selesai < mulai) return 0;
  const tanggalLibur = new Set(libur.map((l) => l.tanggal));

  let jumlah = 0;
  const d = new Date(`${mulai}T00:00:00`);
  const akhir = new Date(`${selesai}T00:00:00`);

  while (d <= akhir) {
    const iso = keTanggal(d);
    const minggu = d.getDay() === 0;
    if (!minggu && !tanggalLibur.has(iso)) jumlah += 1;
    d.setDate(d.getDate() + 1);
  }
  return jumlah;
}

/**
 * Jatah cuti tahunan menurut lama bekerja (jawaban client G3, 10 Okt 2026):
 *  - tahun masuk: 0, hak belum terbit (belum genap setahun)
 *  - tahun kedua: prorata 1 hari per bulan penuh bekerja di tahun masuk.
 *    Bulan masuknya sendiri tidak dihitung, mengikuti contoh client:
 *    masuk Agustus → tahun berikutnya dapat 4 (Sep, Okt, Nov, Des)
 *  - tahun ketiga dan seterusnya: jatah penuh
 * Tanggal masuk dibaca dari teksnya langsung, bukan lewat Date, supaya
 * tidak bergeser oleh zona waktu.
 */
export function jatahTahunanUntuk(joinDate: string | undefined, tahun: number): number {
  if (!joinDate) return 0;
  const cocok = /^(\d{4})-(\d{2})-\d{2}$/.exec(joinDate);
  if (!cocok) return 0;
  const tahunMasuk = Number(cocok[1]);
  const bulanMasuk = Number(cocok[2]);
  if (tahun <= tahunMasuk) return 0;
  if (tahun === tahunMasuk + 1) return Math.max(0, Math.min(JATAH_TAHUNAN, 12 - bulanMasuk));
  return JATAH_TAHUNAN;
}

/**
 * Isi kartu saldo yang baru, dihitung dari tanggal masuk. Dipakai saat HR
 * menyiapkan kartu, saat persetujuan menemukan kartu tahun itu belum ada,
 * dan sebagai perkiraan di form pengajuan (19 Des 2026: cuti Januari 2027
 * ditolak karena form mengecek saldo 2026 yang sudah habis).
 */
export function kartuSaldoBaru(
  karyawan: { id: string; name?: string; joinDate?: string },
  tahun: number
): Omit<SaldoCuti, "id" | "catatan" | "updatedAt"> {
  return {
    employeeId: karyawan.id,
    employeeName: karyawan.name || "",
    tahun,
    jatahTahunan: jatahTahunanUntuk(karyawan.joinDate, tahun),
    penyesuaian: 0,
    tahunanTerpakai: 0,
    jatahSakit: JATAH_SAKIT,
    sakitTerpakai: 0,
  };
}

/** Saldo yang dipotong sebuah pengajuan adalah saldo tahun tanggal mulainya. */
export function tahunSaldo(tanggalMulai: string): number {
  return Number(tanggalMulai.slice(0, 4));
}

export function sisaTahunan(saldo: SaldoCuti | null): number {
  if (!saldo) return 0;
  return saldo.jatahTahunan + saldo.penyesuaian - saldo.tahunanTerpakai - (saldo.diuangkan || 0);
}

/**
 * Sisa cuti yang akan diuangkan: sisa kartu dikurangi cuti tahunan yang
 * masih menunggu persetujuan (dianggap sudah terpakai), tidak pernah minus.
 */
export function hariSisaCutiDiuangkan(saldo: SaldoCuti | null, hariMenunggu: number): number {
  if (!saldo) return 0;
  return Math.max(0, sisaTahunan(saldo) - Math.max(0, hariMenunggu || 0));
}

export function sisaSakit(saldo: SaldoCuti | null): number {
  if (!saldo) return 0;
  return saldo.jatahSakit - saldo.sakitTerpakai;
}

export function selisihHariDariSekarang(tanggal: string): number {
  const target = new Date(`${tanggal}T00:00:00`).getTime();
  const kini = new Date();
  kini.setHours(0, 0, 0, 0);
  return Math.round((target - kini.getTime()) / 86400000);
}

export interface HasilPeriksa {
  boleh: boolean;
  alasan?: string;
  peringatan: string[];
}

/**
 * Pemeriksaan sebelum pengajuan disimpan.
 *
 * Yang MENOLAK hanya hal yang sudah pasti melanggar aturan tertulis.
 * Sisanya jadi peringatan, supaya orang tetap bisa mengajukan dengan
 * alasan — persis seperti formulir kertas yang dipakai sekarang.
 */
export function periksaPengajuan(opsi: {
  jenis: string;
  jumlahHari: number;
  tanggalMulai: string;
  /** Untuk menghitung batas surat sakit menyusul. */
  tanggalSelesai?: string;
  saldo: SaldoCuti | null;
  mendesak: boolean;
  adaLampiran: boolean;
  beririsanSatuDivisi: PengajuanCuti[];
}): HasilPeriksa {
  const aturan = JENIS_CUTI[opsi.jenis];
  const peringatan: string[] = [];

  if (!aturan) return { boleh: false, alasan: "Jenis cuti tidak dikenal.", peringatan };

  // Saldo dipotong per tahun tanggal mulai, jadi cuti yang melewati
  // pergantian tahun dipisah supaya potongannya jelas (Bang Syam, 19 Des 2026).
  const tahunMulai = opsi.tanggalMulai.slice(0, 4);
  const tahunSelesai = opsi.tanggalSelesai?.slice(0, 4);
  if (tahunSelesai && tahunSelesai !== tahunMulai) {
    return {
      boleh: false,
      alasan: `Pengajuan melewati pergantian tahun. Pisahkan jadi dua: sampai 31 Des ${tahunMulai}, lalu mulai 1 Jan ${tahunSelesai}.`,
      peringatan,
    };
  }

  if (aturan.wajibLampiran && !opsi.adaLampiran) {
    return {
      boleh: false,
      alasan: `${aturan.label} wajib melampirkan bukti.`,
      peringatan,
    };
  }

  if (aturan.batasPerKejadian > 0 && opsi.jumlahHari > aturan.batasPerKejadian) {
    return {
      boleh: false,
      alasan: `${aturan.label} paling banyak ${aturan.batasPerKejadian} hari per kejadian.`,
      peringatan,
    };
  }

  if (aturan.potongSaldo) {
    const sisa = sisaTahunan(opsi.saldo);
    const diuangkan = opsi.saldo?.diuangkan || 0;
    // Sisa cuti yang sudah diuangkan di gaji Desember (21 Des 2026): pengajuan
    // tetap bisa masuk, tetapi otomatis ditolak kecuali Ko Freddy memberi
    // keringanan. Kalau disetujui, upahnya dipotong manual di Januari sebagai kasbon.
    if (opsi.jumlahHari > sisa && diuangkan > 0 && opsi.jumlahHari <= sisa + diuangkan) {
      peringatan.push(
        `Sisa cuti tahunan ${opsi.saldo?.tahun ?? ""} sudah diuangkan di gaji ${opsi.saldo?.diuangkanBulan || "Desember"}. Pengajuan ini hanya bisa disetujui Ko Freddy (keringanan); kalau disetujui, upahnya dipotong di gaji berikutnya sebagai kasbon.`
      );
    } else if (opsi.jumlahHari > sisa) {
      return {
        boleh: false,
        alasan: `Sisa cuti tahunan tinggal ${sisa} hari, sedangkan yang diajukan ${opsi.jumlahHari} hari.`,
        peringatan,
      };
    }
  }

  if (opsi.jenis === "SAKIT" && !opsi.adaLampiran && opsi.tanggalSelesai) {
    peringatan.push(
      `Surat dokter belum dilampirkan. Unggah dari riwayat pengajuan paling lambat ${batasSuratSakit(opsi.tanggalSelesai)}; tanpa surat, hari sakit memotong gaji.`
    );
  }

  if (aturan.potongSakit) {
    const sisa = sisaSakit(opsi.saldo);
    if (opsi.jumlahHari > sisa) {
      peringatan.push(
        `Jatah sakit berbayar tinggal ${sisa} hari. Kelebihannya perlu diputuskan pemberi persetujuan.`
      );
    }
  }

  if (opsi.jenis === "TAHUNAN") {
    const jarak = selisihHariDariSekarang(opsi.tanggalMulai);
    if (jarak < MINIMAL_HARI_PENGAJUAN && !opsi.mendesak) {
      return {
        boleh: false,
        alasan: `Cuti tahunan diajukan paling lambat ${MINIMAL_HARI_PENGAJUAN} hari sebelumnya. Centang "mendesak" bila ada keadaan khusus, dan sebutkan alasannya.`,
        peringatan,
      };
    }
    if (jarak < MINIMAL_HARI_PENGAJUAN) {
      peringatan.push(
        `Diajukan ${jarak} hari sebelum tanggal cuti, kurang dari ${MINIMAL_HARI_PENGAJUAN} hari.`
      );
    }
  }

  if (opsi.beririsanSatuDivisi.length > 0) {
    const nama = opsi.beririsanSatuDivisi.map((p) => p.employeeName).join(", ");
    peringatan.push(
      `Pada tanggal itu sudah ada yang cuti di divisi yang sama: ${nama}. Aturannya satu divisi satu orang, kecuali PIC proyek.`
    );
  }

  return { boleh: true, peringatan };
}

/**
 * Batas terakhir surat sakit menyusul: hari masuk kembali (sehari sesudah
 * sakit selesai) + BATAS_SURAT_SAKIT_HARI. Sakit 10-11 -> masuk 12 -> batas 15.
 * Rules memakai hitungan yang sama (`suratSakitMasihBoleh`).
 */
export function batasSuratSakit(tanggalSelesai: string): string {
  const [t, b, h] = tanggalSelesai.split("-").map(Number);
  return keTanggal(new Date(t, b - 1, h + 1 + BATAS_SURAT_SAKIT_HARI));
}

/** Pengajuan sakit yang suratnya masih boleh diunggah pemiliknya. */
export function bolehSusulSurat(
  p: Pick<PengajuanCuti, "jenis" | "status" | "lampiranUrl" | "tanggalSelesai">,
  hariIni: string
): boolean {
  return (
    p.jenis === "SAKIT" &&
    (p.status === "DIAJUKAN" || p.status === "DISETUJUI") &&
    !p.lampiranUrl &&
    hariIni <= batasSuratSakit(p.tanggalSelesai)
  );
}

/** Sakit dianggap bersurat bila ada lampiran atau ditandai diterima Finance/HR. */
export function adaSuratSakit(p: Pick<PengajuanCuti, "lampiranUrl" | "suratDiterimaOleh">): boolean {
  return Boolean(p.lampiranUrl || p.suratDiterimaOleh);
}

/**
 * Tahap pengajuan cuti/izin (10 Des 2026): atasan menandai diketahui ->
 * Finance (Firda) memeriksa dan meneruskan -> Owner (Ko Freddy) memutuskan.
 */
export type TahapCuti = "ATASAN" | "PERIKSA" | "OWNER" | "FINANCE" | "SELESAI";

/**
 * Alur pendek (Bang Syam, 10 Des 2026): semua jenis IZIN dan SAKIT selesai
 * di Finance (Firda) — diketahui atasan -> disetujui Firda (final). Izin
 * milik Firda sendiri boleh langsung ia setujui. Ko Freddy bisa mencabut
 * kapan saja bila datanya tidak sesuai. Cuti lainnya tetap sampai Ko Freddy.
 * Daftar yang sama ada di firestore.rules (jenisAlurFinance).
 */
export function alurFinance(jenis: string): boolean {
  return jenis === "SAKIT" || JENIS_CUTI[jenis]?.kategori === "IZIN";
}

export function tahapCuti(p: Pick<PengajuanCuti, "status" | "diketahuiOleh" | "diperiksaOleh" | "jenis">): TahapCuti {
  if (p.status !== "DIAJUKAN") return "SELESAI";
  if (!p.diketahuiOleh) return "ATASAN";
  if (alurFinance(p.jenis)) return "FINANCE";
  if (!p.diperiksaOleh) return "PERIKSA";
  return "OWNER";
}

export const TEKS_TAHAP_CUTI: Record<TahapCuti, string> = {
  ATASAN: "menunggu diketahui atasan",
  PERIKSA: "menunggu diperiksa Finance",
  OWNER: "menunggu keputusan Ko Freddy",
  FINANCE: "menunggu persetujuan Finance",
  SELESAI: "",
};

/** Ko Freddy mencabut izin/sakit yang sudah disetujui Finance, kapan saja. */
export function bolehCabutOwner(p: Pick<PengajuanCuti, "status" | "jenis">): boolean {
  return p.status === "DISETUJUI" && alurFinance(p.jenis);
}

/** Waktu (ms) dari nilai Timestamp Firestore; null bila belum ada. */
function waktuMs(x: unknown): number | null {
  const t = (x as { toMillis?: () => number })?.toMillis?.();
  return typeof t === "number" ? t : null;
}

/**
 * Batas akhir (ms) Owner/direksi boleh membatalkan cuti yang sudah
 * disetujui; null bila tidak bisa (belum disetujui, atau disetujui sebelum
 * jam keputusan dicatat).
 */
export function batasBatalDireksi(p: Pick<PengajuanCuti, "status" | "diputuskanPada">): number | null {
  if (p.status !== "DISETUJUI") return null;
  const pada = waktuMs(p.diputuskanPada);
  return pada === null ? null : pada + BATAS_BATAL_CUTI_JAM * 3600_000;
}

export function bolehBatalDireksi(p: Pick<PengajuanCuti, "status" | "diputuskanPada">, sekarangMs: number): boolean {
  const batas = batasBatalDireksi(p);
  return batas !== null && sekarangMs < batas;
}
