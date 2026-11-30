import { keTanggal } from "@/lib/absensi";
import { BULAN_MULAI_CUT_OFF_GAJI, TANGGAL_CUT_OFF_GAJI } from "@/lib/constants";

/**
 * PERIODE GAJI STAF KANTOR
 *
 * Gaji bulan X dihitung dari absensi tanggal 27 bulan sebelumnya sampai
 * tanggal 26 bulan X (cut-off, 30 Nov 2026). "Bulan" di payroll, rekap, dan
 * slip tetap ditulis "YYYY-MM"; berkas ini yang menerjemahkannya ke rentang
 * tanggal, supaya tidak ada dua tempat yang menghitung rentangnya sendiri.
 *
 * Bulan sebelum cut-off berlaku tetap sebulan kalender penuh. Bulan pertama
 * adalah peralihan: mulai tanggal 1, karena bulan sebelumnya sudah dihitung
 * sampai akhir bulan - kalau mulai tanggal 27, lima hari terakhirnya
 * terhitung (dan terpotong dendanya) dua kali.
 *
 * Murni menghitung, tanpa Firestore, supaya bisa diuji.
 */

function pecah(bulan: string): [number, number] {
  const [t, b] = bulan.split("-").map(Number);
  return [t, b];
}

export function periodeGaji(bulan: string): { mulai: string; selesai: string } {
  const [t, b] = pecah(bulan);
  if (bulan < BULAN_MULAI_CUT_OFF_GAJI) {
    return { mulai: keTanggal(new Date(t, b - 1, 1)), selesai: keTanggal(new Date(t, b, 0)) };
  }
  const mulai =
    bulan === BULAN_MULAI_CUT_OFF_GAJI
      ? new Date(t, b - 1, 1)
      : new Date(t, b - 2, TANGGAL_CUT_OFF_GAJI + 1);
  return { mulai: keTanggal(mulai), selesai: keTanggal(new Date(t, b - 1, TANGGAL_CUT_OFF_GAJI)) };
}

/** Semua tanggal dari `mulai` sampai `selesai`, keduanya ikut. */
function rentangTanggal(mulai: string, selesai: string): string[] {
  const [t, b, h] = mulai.split("-").map(Number);
  const hasil: string[] = [];
  for (let i = 0; i < 400; i++) {
    const tanggal = keTanggal(new Date(t, b - 1, h + i));
    if (tanggal > selesai) break;
    hasil.push(tanggal);
  }
  return hasil;
}

/** Tanggal-tanggal yang dinilai untuk gaji bulan itu. */
export function tanggalPeriodeGaji(bulan: string): string[] {
  const p = periodeGaji(bulan);
  return rentangTanggal(p.mulai, p.selesai);
}

/**
 * Tanggal yang dipakai menghitung pembagi upah sehari (gaji pokok / hari
 * kerja). Sama dengan periode gaji, kecuali bulan peralihan: periodenya
 * hanya 26 hari, dan kalau itu yang dipakai upah seharinya membengkak
 * (potongan alpa per hari jadi lebih besar dari bulan biasa). Jadi bulan
 * peralihan tetap dibagi hari kerja sebulan kalender penuh.
 */
export function tanggalPembagiUpah(bulan: string): string[] {
  if (bulan !== BULAN_MULAI_CUT_OFF_GAJI) return tanggalPeriodeGaji(bulan);
  const [t, b] = pecah(bulan);
  return rentangTanggal(keTanggal(new Date(t, b - 1, 1)), keTanggal(new Date(t, b, 0)));
}

/** Satu tanggal masuk periode gaji bulan apa: 27 Nov sudah gaji Desember. */
export function bulanGajiUntuk(tanggal: string): string {
  const bulan = tanggal.slice(0, 7);
  if (bulan < BULAN_MULAI_CUT_OFF_GAJI || Number(tanggal.slice(8, 10)) <= TANGGAL_CUT_OFF_GAJI) return bulan;
  const [t, b] = pecah(bulan);
  const berikut = new Date(t, b, 1);
  return `${berikut.getFullYear()}-${String(berikut.getMonth() + 1).padStart(2, "0")}`;
}

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "27 Nov s.d. 26 Des 2026". Tanpa tanda pisah khusus supaya aman dicetak di PDF. */
export function teksRentangTanggal(mulai: string, selesai: string): string {
  const [ta, ba, ha] = mulai.split("-").map(Number);
  const [tb, bb, hb] = selesai.split("-").map(Number);
  return `${ha} ${BLN[ba - 1]}${ta === tb ? "" : ` ${ta}`} s.d. ${hb} ${BLN[bb - 1]} ${tb}`;
}

export function teksPeriodeGaji(bulan: string): string {
  const p = periodeGaji(bulan);
  return teksRentangTanggal(p.mulai, p.selesai);
}
