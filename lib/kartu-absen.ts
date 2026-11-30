import { jamEfektifKantor } from "@/lib/kantor";
import { jenisPengajuan } from "@/lib/lembur";
import { teksRentangTanggal } from "@/lib/periode-gaji";
import { susunLampiranSlip } from "@/lib/slip-harian";
import type { BarisRekap, HasilRekap } from "@/lib/rekap-kantor";
import type { AbsenKantor, PengajuanCuti, PengajuanLembur } from "@/types";

/*
 * Kartu absen per karyawan - meniru lembar "Attendance Info" keluaran mesin
 * fingerprint lama yang biasa dipakai client mengecek absen sebelum gajian
 * (contoh dari Bang Syam, 30 Nov 2026): identitas, ringkasan satu baris,
 * lalu satu baris per tanggal dengan jam tiap sesi.
 *
 * Angkanya diambil dari rekap yang sama dengan payroll, jadi kartu ini tidak
 * mungkin berbeda dengan slip. Murni menghitung supaya bisa diuji.
 */

export interface HariKartu {
  tanggal: string;
  hari: string;
  masuk: string;
  istirahat: string;
  selesaiIstirahat: string;
  pulang: string;
  /** Jam lembur yang DISETUJUI (bukan sesi absen), kosong bila tidak ada. */
  lemburMulai: string;
  lemburSelesai: string;
  telatMenit: number;
  pulangCepatMenit: number;
  jamKerja: number;
  /** Tempat absen hari itu; lihat lokasiAbsenHari(). */
  lokasi: string;
  keterangan: string;
  /** Baris merah: libur atau alpa. */
  merah: boolean;
}

/**
 * Tempat absen satu hari, urut sesi. Tiap sesi mencari titik terdekatnya
 * sendiri (masuk di kantor, pulang di proyek itu sah), jadi yang ditulis
 * adalah perpindahannya: titik yang sama berturut-turut cukup sekali.
 */
export function lokasiAbsenHari(a: AbsenKantor): string {
  const urut: string[] = [];
  for (const ev of [a.masuk, a.istirahat, a.selesaiIstirahat, a.pulang]) {
    if (!ev?.kantorNama) continue;
    const nama = `${ev.jenisTitik === "PROYEK" ? "Proyek " : ""}${ev.kantorNama}`;
    const jarak = ev.location?.distanceFromProjectMeter;
    const teks = ev.diLuarRadius
      ? `Luar jangkauan (${typeof jarak === "number" ? `${jarak} m dari ` : "terdekat "}${nama})`
      : nama;
    if (urut[urut.length - 1] !== teks) urut.push(teks);
  }
  return urut.join(" → ");
}

export interface KartuAbsen {
  employeeId: string;
  nama: string;
  divisi: string;
  bulan: string;
  periode: string;
  harian: HariKartu[];
  ringkas: {
    hariKerja: number;
    hadir: number;
    alpa: number;
    cuti: number;
    sakit: number;
    izin: number;
    dinas: number;
    telatKali: number;
    telatMenit: number;
    pulangCepatKali: number;
    pulangCepatMenit: number;
    lemburJam: number;
    jamKerja: number;
  };
}

export function susunKartuAbsen(opsi: {
  hasil: HasilRekap;
  baris: BarisRekap;
  absen: AbsenKantor[];
  cuti: PengajuanCuti[];
  /** Semua pengajuan lembur periode itu; yang dipakai hanya jenis LEMBUR berstatus DISETUJUI. */
  lembur?: PengajuanLembur[];
}): KartuAbsen {
  const { hasil, baris } = opsi;
  const lampiran = susunLampiranSlip(opsi);
  const absenPer = new Map(opsi.absen.filter((a) => a.employeeId === baris.employeeId).map((a) => [a.date, a]));

  const lemburPer = new Map<string, PengajuanLembur[]>();
  (opsi.lembur || [])
    .filter((p) => p.employeeId === baris.employeeId && p.status === "DISETUJUI" && jenisPengajuan(p) === "LEMBUR")
    .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai))
    .forEach((p) => lemburPer.set(p.tanggal, [...(lemburPer.get(p.tanggal) || []), p]));

  let pulangCepatKali = 0;
  let lemburJam = 0;

  const harian = lampiran.harian.map((h): HariKartu => {
    const a = absenPer.get(h.tanggal);
    const jam = a ? jamEfektifKantor(a) : null;
    // Masuk di hari libur tanpa persetujuan tidak dinilai (kode L), jadi
    // telat dan pulang cepatnya tidak ditampilkan - sama dengan rekap.
    const dinilai = !!a && baris.harian[h.tanggal] !== "L";
    const pulangCepat = dinilai ? a!.pulangCepatMenit || 0 : 0;
    if (pulangCepat > 0) pulangCepatKali++;

    const lembur = lemburPer.get(h.tanggal) || [];
    lembur.forEach((p) => (lemburJam += p.jamDisetujui ?? p.jamLembur));

    return {
      tanggal: h.tanggal,
      hari: h.hari,
      masuk: jam?.masuk || "",
      istirahat: jam?.istirahat || "",
      selesaiIstirahat: jam?.selesaiIstirahat || "",
      pulang: jam?.pulang || "",
      lemburMulai: lembur[0]?.jamMulai || "",
      lemburSelesai: lembur[lembur.length - 1]?.jamSelesai || "",
      telatMenit: dinilai ? a!.terlambatMenit || 0 : 0,
      pulangCepatMenit: pulangCepat,
      jamKerja: a?.workHours || 0,
      lokasi: a ? lokasiAbsenHari(a) : "",
      keterangan: h.keterangan,
      merah: h.merah,
    };
  });

  return {
    employeeId: baris.employeeId,
    nama: baris.nama,
    divisi: baris.divisi,
    bulan: hasil.bulan,
    periode: teksRentangTanggal(hasil.tanggal[0], hasil.tanggal[hasil.tanggal.length - 1]),
    harian,
    ringkas: {
      hariKerja: baris.hariKerja,
      hadir: baris.hadir,
      alpa: baris.alpa,
      cuti: baris.cuti,
      sakit: baris.sakit,
      izin: baris.izin,
      dinas: baris.dinas,
      telatKali: baris.terlambatKali,
      telatMenit: baris.terlambatMenit,
      pulangCepatKali,
      pulangCepatMenit: baris.pulangCepatMenit,
      lemburJam: Math.round(lemburJam * 100) / 100,
      jamKerja: baris.jamKerja,
    },
  };
}
