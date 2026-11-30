import { BULAN_MULAI_CUT_OFF_GAJI, TANGGAL_CUT_OFF_GAJI } from "@/lib/constants";
import { bulanGajiUntuk, periodeGaji, tanggalPembagiUpah, tanggalPeriodeGaji, teksPeriodeGaji } from "@/lib/periode-gaji";
import { hariKerjaBulan } from "@/lib/payroll-bulanan";
import { hitungRekap } from "@/lib/rekap-kantor";
import { lokasiAbsenHari, susunKartuAbsen } from "@/lib/kartu-absen";
import type { AbsenKantor, Employee, PengajuanLembur } from "@/types";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

console.log("\n== Angka yang dikunci ==");
cek("cut-off tanggal 26", TANGGAL_CUT_OFF_GAJI, 26);
cek("mulai berlaku November 2026", BULAN_MULAI_CUT_OFF_GAJI, "2026-11");

console.log("\n== Periode gaji ==");
cek("sebelum cut-off: sebulan kalender", periodeGaji("2026-10"), { mulai: "2026-10-01", selesai: "2026-10-31" });
cek("Februari lama tetap sampai akhir bulan", periodeGaji("2026-02"), { mulai: "2026-02-01", selesai: "2026-02-28" });
// Oktober sudah dihitung sampai tanggal 31, jadi November mulai tanggal 1
// supaya 27-31 Oktober tidak terhitung dua kali.
cek("bulan peralihan: 1 s.d. 26", periodeGaji("2026-11"), { mulai: "2026-11-01", selesai: "2026-11-26" });
cek("Desember: 27 Nov s.d. 26 Des", periodeGaji("2026-12"), { mulai: "2026-11-27", selesai: "2026-12-26" });
cek("Januari melewati pergantian tahun", periodeGaji("2027-01"), { mulai: "2026-12-27", selesai: "2027-01-26" });
cek("Maret: mulai 27 Februari", periodeGaji("2027-03"), { mulai: "2027-02-27", selesai: "2027-03-26" });

console.log("\n== Daftar tanggal ==");
cek("Oktober 31 hari", tanggalPeriodeGaji("2026-10").length, 31);
cek("November peralihan 26 hari", tanggalPeriodeGaji("2026-11").length, 26);
const des = tanggalPeriodeGaji("2026-12");
cek("Desember 30 hari (27 Nov - 26 Des)", des.length, 30);
cek("urut dan tidak mundur sehari (zona waktu)", [des[0], des[3], des[4], des[29]], ["2026-11-27", "2026-11-30", "2026-12-01", "2026-12-26"]);
cek("Maret 2027: 28 hari (Februari pendek)", tanggalPeriodeGaji("2027-03").length, 28);
cek("periode berurutan tidak bolong dan tidak tumpang", [
  periodeGaji("2026-10").selesai, periodeGaji("2026-11").mulai,
  periodeGaji("2026-11").selesai, periodeGaji("2026-12").mulai,
], ["2026-10-31", "2026-11-01", "2026-11-26", "2026-11-27"]);

console.log("\n== Tanggal masuk periode gaji bulan apa ==");
cek("31 Okt masih Oktober", bulanGajiUntuk("2026-10-31"), "2026-10");
cek("26 Nov masih November", bulanGajiUntuk("2026-11-26"), "2026-11");
cek("27 Nov sudah Desember", bulanGajiUntuk("2026-11-27"), "2026-12");
cek("30 Nov Desember", bulanGajiUntuk("2026-11-30"), "2026-12");
cek("27 Des masuk Januari tahun berikut", bulanGajiUntuk("2026-12-27"), "2027-01");
cek("27 Okt (sebelum cut-off berlaku) tetap Oktober", bulanGajiUntuk("2026-10-27"), "2026-10");

console.log("\n== Teks periode ==");
cek("satu tahun", teksPeriodeGaji("2026-12"), "27 Nov s.d. 26 Des 2026");
cek("lintas tahun", teksPeriodeGaji("2027-01"), "27 Des 2026 s.d. 26 Jan 2027");
cek("bulan lama", teksPeriodeGaji("2026-10"), "1 Okt s.d. 31 Okt 2026");

console.log("\n== Pembagi upah sehari ==");
// November 2026: Minggu = 1, 8, 15, 22, 29. Sebulan kalender 30 - 5 = 25 hari kerja.
cek("bulan peralihan dibagi sebulan kalender penuh", tanggalPembagiUpah("2026-11").length, 30);
cek("hari kerja November tetap 25 (bukan 22)", hariKerjaBulan("2026-11", []), 25);
// 27 Nov - 26 Des 2026: 30 hari, Minggu = 29 Nov, 6, 13, 20 Des -> 26; Natal 25 Des -> 25.
cek("Desember dihitung dari periodenya", hariKerjaBulan("2026-12", []), 26);
cek("libur dalam periode dikurangi", hariKerjaBulan("2026-12", [{ tanggal: "2026-12-25" }]), 25);
cek("libur sesudah cut-off tidak ikut", hariKerjaBulan("2026-12", [{ tanggal: "2026-12-28" }]), 26);
cek("bulan lama tidak berubah (September 2026 = 26)", hariKerjaBulan("2026-09", []), 26);

console.log("\n== Rekap mengikuti periode ==");
const kar: Employee = { id: "A", employeeCode: "A", nik: "", name: "Andi", position: "STAF", status: "ACTIVE", kantorId: "BDG", divisi: "Admin" };
function absen(date: string, lain: Partial<AbsenKantor> = {}): AbsenKantor {
  return {
    id: `A_${date}`, employeeId: "A", employeeName: "Andi", divisi: "Admin", date,
    masuk: { waktu: `${date}T01:00:00.000Z` } as AbsenKantor["masuk"],
    pulang: { waktu: `${date}T10:00:00.000Z` } as AbsenKantor["pulang"],
    jadwalMasuk: "08:00", jadwalPulang: "17:00", atasanId: "",
    workHours: 8, terlambatMenit: 0, pulangCepatMenit: 0, status: "SELESAI",
    perluValidasi: false, isOverridden: false, ...lain,
  };
}
const nov = hitungRekap({
  bulan: "2026-11", hariIni: "2026-11-30", karyawan: [kar], cuti: [], libur: [],
  absen: [absen("2026-11-02"), absen("2026-11-26", { terlambatMenit: 20 }), absen("2026-11-27", { terlambatMenit: 90 })],
});
cek("rekap November berhenti di tanggal 26", [nov.tanggal[0], nov.tanggal[nov.tanggal.length - 1]], ["2026-11-01", "2026-11-26"]);
cek("27-30 Nov tidak ada di rekap November", "2026-11-27" in nov.baris[0].harian, false);
// 1-26 Nov: 26 hari - 4 Minggu (1, 8, 15, 22) = 22 hari kerja; hadir 2 -> alpa 20.
cek("hari kerja, hadir, alpa", [nov.baris[0].hariKerja, nov.baris[0].hadir, nov.baris[0].alpa], [22, 2, 20]);
cek("telat sesudah cut-off tidak ikut didenda bulan ini", [nov.baris[0].terlambatKali, nov.baris[0].dendaTelat], [1, 30000]);

const desRekap = hitungRekap({
  bulan: "2026-12", hariIni: "2026-12-30", karyawan: [kar], cuti: [], libur: [],
  absen: [absen("2026-11-26"), absen("2026-11-27", { terlambatMenit: 90 }), absen("2026-12-26"), absen("2026-12-28")],
});
cek("rekap Desember mulai 27 Nov", desRekap.tanggal[0], "2026-11-27");
cek("absen 27 Nov masuk Desember", desRekap.baris[0].harian["2026-11-27"], "T");
cek("absen 26 Nov dan 28 Des tidak ikut", [desRekap.baris[0].hadir, desRekap.baris[0].dendaTelat], [2, 75000]);

console.log("\n== Kartu absen per karyawan ==");
const lembur = { id: "l1", employeeId: "A", employeeName: "Andi", divisi: "", atasanId: "", mandorId: "", jenis: "LEMBUR",
  tanggal: "2026-11-03", jamMulai: "17:00", jamSelesai: "19:30", jamLembur: 2.5, jamDisetujui: 2, alasan: "", terlambat: false,
  sumber: "SENDIRI", status: "DISETUJUI", diajukanOleh: "" } as PengajuanLembur;
const absenKartu = [
  absen("2026-11-02", {
    istirahat: { waktu: "2026-11-02T05:00:00.000Z" } as AbsenKantor["istirahat"],
    selesaiIstirahat: { waktu: "2026-11-02T06:00:00.000Z" } as AbsenKantor["selesaiIstirahat"],
  }),
  absen("2026-11-03", { terlambatMenit: 83, koreksiMasuk: "09:23" }),
  absen("2026-11-04", { pulangCepatMenit: 112, pulang: { waktu: "2026-11-04T08:08:00.000Z" } as AbsenKantor["pulang"], workHours: 6.13 }),
  absen("2026-11-08"), // Minggu tanpa persetujuan
];
const hasilKartu = hitungRekap({ bulan: "2026-11", hariIni: "2026-11-30", karyawan: [kar], absen: absenKartu, cuti: [], libur: [] });
const kartu = susunKartuAbsen({ hasil: hasilKartu, baris: hasilKartu.baris[0], absen: absenKartu, cuti: [], lembur: [lembur] });
cek("satu baris per tanggal periode", kartu.harian.length, 26);
cek("identitas", [kartu.nama, kartu.employeeId, kartu.divisi, kartu.periode], ["Andi", "A", "Admin", "1 Nov s.d. 26 Nov 2026"]);
cek("empat sesi dalam jam WIB", kartu.harian[1], {
  tanggal: "2026-11-02", hari: "Senin", masuk: "08:00", istirahat: "12:00", selesaiIstirahat: "13:00", pulang: "17:00",
  lemburMulai: "", lemburSelesai: "", telatMenit: 0, pulangCepatMenit: 0, jamKerja: 8, lokasi: "", keterangan: "", merah: false,
});

const sesi = (nama: string, lain: Record<string, unknown> = {}) =>
  ({ waktu: "2026-11-02T01:00:00.000Z", kantorNama: nama, diLuarRadius: false, location: { distanceFromProjectMeter: 20 }, ...lain }) as unknown as AbsenKantor["masuk"];
cek("lokasi sama sepanjang hari ditulis sekali",
  lokasiAbsenHari(absen("2026-11-02", { masuk: sesi("Kantor Jakarta"), istirahat: sesi("Kantor Jakarta"), pulang: sesi("Kantor Jakarta") })),
  "Kantor Jakarta");
cek("masuk di kantor, pulang di proyek",
  lokasiAbsenHari(absen("2026-11-02", { masuk: sesi("Kantor Jakarta"), pulang: sesi("Ruko Alam Sutera", { jenisTitik: "PROYEK" }) })),
  "Kantor Jakarta → Proyek Ruko Alam Sutera");
cek("di luar jangkauan disebut berikut jaraknya",
  lokasiAbsenHari(absen("2026-11-02", { masuk: sesi("Kantor Jakarta", { diLuarRadius: true, location: { distanceFromProjectMeter: 1250 } }), pulang: sesi("Kantor Jakarta") })),
  "Luar jangkauan (1250 m dari Kantor Jakarta) → Kantor Jakarta");
cek("catatan tanpa nama titik tidak membuat galat", lokasiAbsenHari(absen("2026-11-02")), "");
cek("jam koreksi dipakai, telat dicatat", [kartu.harian[2].masuk, kartu.harian[2].telatMenit], ["09:23", 83]);
cek("jam lembur yang disetujui", [kartu.harian[2].lemburMulai, kartu.harian[2].lemburSelesai], ["17:00", "19:30"]);
cek("pulang cepat", [kartu.harian[3].pulang, kartu.harian[3].pulangCepatMenit], ["15:08", 112]);
cek("Minggu merah", [kartu.harian[0].merah, kartu.harian[0].keterangan], [true, "LIBUR HARI MINGGU"]);
cek("masuk hari libur tanpa izin tidak dihitung telat/pulang cepat", kartu.harian[7].keterangan, "LIBUR HARI MINGGU · masuk di hari libur");
cek("ringkasan", kartu.ringkas, {
  hariKerja: 22, hadir: 3, alpa: 19, cuti: 0, sakit: 0, izin: 0, dinas: 0,
  telatKali: 1, telatMenit: 83, pulangCepatKali: 1, pulangCepatMenit: 112, lemburJam: 2, jamKerja: 30.13,
});

console.log(`\n==== ${lolos} lolos, ${gagal} gagal ====`);
process.exit(gagal ? 1 : 0);
