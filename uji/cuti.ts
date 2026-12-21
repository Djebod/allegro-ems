import { JATAH_TAHUNAN, hariSisaCutiDiuangkan, adaSuratSakit, kartuSaldoBaru, periksaPengajuan, sisaTahunan, tahunSaldo, batasSuratSakit, bolehBatalDireksi, bolehSusulSurat, jatahTahunanUntuk, tahapCuti } from "@/lib/cuti";
import { cutiDalamRentang, cutiPadaTanggal, mingguBulan, tampilDiKalender } from "@/lib/kalender-cuti";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

/*
 * Jatah cuti tahunan (jawaban client G3, 10 Okt 2026):
 *  - tahun masuk          : 0, hak belum terbit
 *  - tahun kedua          : prorata, 1 hari per bulan penuh bekerja di tahun masuk
 *                           (masuk Agustus → tahun depan dapat 4: Sep, Okt, Nov, Des)
 *  - tahun ketiga dst.    : jatah penuh 12
 */
console.log("\n== Jatah cuti tahunan ==");
cek("tanpa tanggal masuk = 0", jatahTahunanUntuk(undefined, 2026), 0);
cek("tahun masuk = 0", jatahTahunanUntuk("2025-08-10", 2025), 0);
cek("masuk Agustus, tahun kedua = 4", jatahTahunanUntuk("2025-08-10", 2026), 4);
cek("masuk 1 Agustus tetap 4 (bulan masuk tidak dihitung)", jatahTahunanUntuk("2025-08-01", 2026), 4);
cek("masuk Januari, tahun kedua = 11", jatahTahunanUntuk("2025-01-05", 2026), 11);
cek("masuk Desember, tahun kedua = 0", jatahTahunanUntuk("2025-12-20", 2026), 0);
cek("masuk Desember, tahun ketiga penuh", jatahTahunanUntuk("2025-12-20", 2027), JATAH_TAHUNAN);
cek("tahun ketiga penuh", jatahTahunanUntuk("2025-08-10", 2027), JATAH_TAHUNAN);
cek("karyawan lama penuh", jatahTahunanUntuk("2019-03-01", 2026), JATAH_TAHUNAN);
cek("tahun sebelum masuk = 0", jatahTahunanUntuk("2025-08-10", 2024), 0);
cek("tanggal rusak = 0", jatahTahunanUntuk("abc", 2026), 0);

console.log("\n== Surat sakit menyusul (Firda, 10 Des 2026) ==");
cek("sakit 10-11, masuk 12, batas 15", batasSuratSakit("2026-12-11"), "2026-12-15");
cek("melewati akhir bulan", batasSuratSakit("2026-12-30"), "2027-01-03");
const sakit = { jenis: "SAKIT", status: "DISETUJUI", lampiranUrl: null, tanggalSelesai: "2026-12-11" } as any;
cek("masih boleh pada hari batas", bolehSusulSurat(sakit, "2026-12-15"), true);
cek("lewat batas tidak boleh", bolehSusulSurat(sakit, "2026-12-16"), false);
cek("sudah ada lampiran tidak perlu", bolehSusulSurat({ ...sakit, lampiranUrl: "x" }, "2026-12-12"), false);
cek("bukan sakit tidak bisa", bolehSusulSurat({ ...sakit, jenis: "TAHUNAN" }, "2026-12-12"), false);
cek("ditolak tidak bisa", bolehSusulSurat({ ...sakit, status: "DITOLAK" }, "2026-12-12"), false);
cek("ditandai diterima Finance = bersurat", [adaSuratSakit({ suratDiterimaOleh: "firda" } as any), adaSuratSakit({} as any)], [true, false]);

console.log("\n== Alur atasan -> Finance -> Ko Freddy (10 Des 2026) ==");
cek("baru diajukan: menunggu atasan", tahapCuti({ status: "DIAJUKAN" } as any), "ATASAN");
cek("sudah diketahui: menunggu Finance", tahapCuti({ status: "DIAJUKAN", diketahuiOleh: "rei" } as any), "PERIKSA");
cek("sudah diperiksa: menunggu Ko Freddy", tahapCuti({ status: "DIAJUKAN", diketahuiOleh: "rei", diperiksaOleh: "firda" } as any), "OWNER");
cek("ditolak selesai (ajukan ulang)", tahapCuti({ status: "DITOLAK", diketahuiOleh: "rei", diperiksaOleh: "firda" } as any), "SELESAI");

const jam = 3600_000;
const disetujui = { status: "DISETUJUI", diputuskanPada: { toMillis: () => 1_000_000_000_000 } } as any;
cek("batal 47 jam sesudah disetujui boleh", bolehBatalDireksi(disetujui, 1_000_000_000_000 + 47 * jam), true);
cek("batal tepat 48 jam tidak boleh", bolehBatalDireksi(disetujui, 1_000_000_000_000 + 48 * jam), false);
cek("belum disetujui tidak bisa dibatalkan direksi", bolehBatalDireksi({ ...disetujui, status: "DIAJUKAN" }, 1_000_000_000_000), false);
cek("disetujui sebelum jam keputusan dicatat tidak bisa", bolehBatalDireksi({ status: "DISETUJUI" } as any, 0), false);

console.log("\n== Kalender cuti ==");
const des = mingguBulan(2026, 12);
cek("Des 2026 mulai Minggu 29 Nov", des[0][0], "2026-11-29");
cek("Des 2026 berakhir Sabtu 2 Jan", des[des.length - 1][6], "2027-01-02");
cek("tiap baris 7 hari", des.every((m) => m.length === 7), true);
cek("Feb 2026 (mulai Minggu) 4 baris", mingguBulan(2026, 2).length, 4);
const daftar = [
  { employeeName: "Budi", tanggalMulai: "2026-12-01", tanggalSelesai: "2026-12-03", status: "DISETUJUI" },
  { employeeName: "Ani", tanggalMulai: "2026-12-03", tanggalSelesai: "2026-12-03", status: "DIAJUKAN" },
  { employeeName: "Cici", tanggalMulai: "2026-11-30", tanggalSelesai: "2026-11-30", status: "DITOLAK" },
] as any[];
cek("cuti pada 3 Des urut nama", cutiPadaTanggal(daftar, "2026-12-03").map((p) => p.employeeName), ["Ani", "Budi"]);
cek("rentang bulan Des", cutiDalamRentang(daftar, "2026-12-01", "2026-12-31").length, 2);
cek("ditolak tidak tampil", daftar.map(tampilDiKalender), [true, true, false]);

/*
 * Cuti tahun depan (19 Des 2026): diperiksa terhadap saldo tahun tanggal
 * mulainya, bukan tahun berjalan; lintas tahun wajib dipisah.
 */
console.log("\n== Saldo per tahun cuti ==");
const kartu2027 = { id: "", ...kartuSaldoBaru({ id: "K1", name: "Ani", joinDate: "2019-03-01" }, 2027) };
cek("kartu baru karyawan lama: jatah penuh", sisaTahunan(kartu2027), JATAH_TAHUNAN);
cek("kartu baru tahun kedua prorata", kartuSaldoBaru({ id: "K2", joinDate: "2026-08-10" }, 2027).jatahTahunan, 4);
cek("tahun saldo = tahun tanggal mulai", tahunSaldo("2027-01-04"), 2027);
const dasar = { jenis: "TAHUNAN", jumlahHari: 1, mendesak: true, adaLampiran: false, beririsanSatuDivisi: [] };
cek(
  "cuti 4 Jan 2027 dengan kartu 2027 boleh",
  periksaPengajuan({ ...dasar, tanggalMulai: "2027-01-04", tanggalSelesai: "2027-01-04", saldo: kartu2027 }).boleh,
  true
);
cek(
  "saldo habis tetap ditolak",
  periksaPengajuan({ ...dasar, tanggalMulai: "2027-01-04", tanggalSelesai: "2027-01-04", saldo: { ...kartu2027, tahunanTerpakai: 12 } }).boleh,
  false
);
cek(
  "lintas tahun ditolak",
  periksaPengajuan({ ...dasar, jumlahHari: 3, tanggalMulai: "2026-12-30", tanggalSelesai: "2027-01-02", saldo: kartu2027 }).boleh,
  false
);

console.log("\n== Sisa cuti diuangkan (gaji Desember 2026) ==");
const kartu26 = { id: "", ...kartuSaldoBaru({ id: "K1", name: "Ani", joinDate: "2019-03-01" }, 2026), tahunanTerpakai: 4 };
cek("sisa 8, menunggu 2 = diuangkan 6", hariSisaCutiDiuangkan(kartu26, 2), 6);
cek("tidak pernah minus", hariSisaCutiDiuangkan({ ...kartu26, tahunanTerpakai: 12 }, 3), 0);
cek("tanpa kartu = 0", hariSisaCutiDiuangkan(null, 0), 0);
const sesudahUang = { ...kartu26, diuangkan: 8, diuangkanBulan: "2026-12" };
cek("sesudah diuangkan sisa 0", sisaTahunan(sesudahUang), 0);
const ajuDes = periksaPengajuan({ ...dasar, tanggalMulai: "2026-12-30", tanggalSelesai: "2026-12-30", saldo: sesudahUang });
cek("cuti 30 Des sesudah diuangkan: masuk dengan peringatan Ko Freddy", [ajuDes.boleh, ajuDes.peringatan.some((x) => x.includes("Ko Freddy"))], [true, true]);
cek(
  "melebihi yang diuangkan tetap ditolak",
  periksaPengajuan({ ...dasar, jumlahHari: 9, tanggalMulai: "2026-12-21", tanggalSelesai: "2026-12-31", saldo: sesudahUang }).boleh,
  false
);

console.log(`\n${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
