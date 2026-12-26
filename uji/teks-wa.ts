import { hitungRekap } from "@/lib/rekap-kantor";
import { susunTeksWaRekap } from "@/lib/teks-wa-rekap";
import type { AbsenKantor, Employee, PengajuanCuti, PengajuanLembur } from "@/types";

let lolos = 0, gagal = 0;
function cek(nama: string, benar: boolean, info = "") {
  console.log(`${benar ? "  OK  " : " GAGAL"} ${nama}${benar ? "" : " " + info}`);
  benar ? lolos++ : gagal++;
}

const kar = (id: string): Employee => ({ id, employeeCode: id, nik: "", name: id, position: "STAF", status: "ACTIVE", kantorId: "BDG" });
const absen = (employeeId: string, date: string, pulang = true): AbsenKantor => ({
  id: `${employeeId}_${date}`, employeeId, employeeName: employeeId, divisi: "", date,
  masuk: { waktu: `${date}T01:00:00.000Z` } as AbsenKantor["masuk"],
  pulang: pulang ? ({ waktu: `${date}T10:00:00.000Z` } as AbsenKantor["pulang"]) : null,
  jadwalMasuk: "08:00", jadwalPulang: "17:00", atasanId: "",
  workHours: 8, terlambatMenit: 0, pulangCepatMenit: 0, status: "SELESAI",
  perluValidasi: false, isOverridden: false,
});
const cuti = (employeeId: string, jenis: string, dari: string, sampai: string, lain: Partial<PengajuanCuti> = {}): PengajuanCuti => ({
  id: `${employeeId}-${jenis}-${dari}`, employeeId, employeeName: employeeId, divisi: "", atasanId: "", jenis,
  tanggalMulai: dari, tanggalSelesai: sampai, jumlahHari: 1, alasan: "", status: "DISETUJUI", ...lain,
} as PengajuanCuti);
const lembur = (employeeId: string, tanggal: string, jamSelesai: string, status: PengajuanLembur["status"] = "DISETUJUI"): PengajuanLembur => ({
  id: `${employeeId}-${tanggal}`, employeeId, employeeName: employeeId, divisi: "", atasanId: "", mandorId: "",
  jenis: "LEMBUR", tanggal, jamMulai: "17:00", jamSelesai, jamLembur: 2, alasan: "", status,
} as PengajuanLembur);

// Periode gaji Desember 2026: 27 Nov – 26 Des. Semua hari kerja diisi absen kecuali yang diuji.
const bulan = "2026-12";
const hariIni = "2026-12-27";
const tanggal: string[] = [];
for (let d = new Date(2026, 10, 27); d <= new Date(2026, 11, 26); d.setDate(d.getDate() + 1)) {
  const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (d.getDay() !== 0) tanggal.push(t);
}
const kosongAndri = new Set(["2026-12-10", "2026-12-11", "2026-12-12"]); // 10 sakit tanpa surat, 11 alpa, 12 WFH
const absenSemua: AbsenKantor[] = [];
tanggal.forEach((t) => {
  absenSemua.push(absen("AGUS", t, t !== "2026-12-18"));
  if (!kosongAndri.has(t)) absenSemua.push(absen("ANDRI", t));
  if (!["2026-12-15", "2026-12-16"].includes(t)) absenSemua.push(absen("ATIKA", t));
  absenSemua.push(absen("BUDI", t));
});
const daftarCuti = [
  cuti("AGUS", "DATANG_TERLAMBAT", "2026-12-02", "2026-12-02", { alasan: "Mengantar istri ke Puskesmas" }),
  cuti("ANDRI", "SAKIT", "2026-12-10", "2026-12-10"),
  cuti("ATIKA", "TAHUNAN", "2026-12-15", "2026-12-16"),
  cuti("ATIKA", "SAKIT", "2026-12-05", "2026-12-05", { lampiranUrl: "x", status: "DITOLAK" }),
  cuti("BUDI", "TIDAK_MASUK_KERJA", "2026-12-20", "2026-12-20", { status: "DIAJUKAN", alasan: "Urusan keluarga" }),
  cuti("ANDRI", "WFH", "2026-12-12", "2026-12-12", { alasan: "Menyusun laporan pajak" }),
];
const daftarLembur = [lembur("AGUS", "2026-12-06", "19:00"), lembur("ATIKA", "2026-12-07", "20:00", "DITOLAK")];

const hasil = hitungRekap({ bulan, hariIni, karyawan: ["AGUS", "ANDRI", "ATIKA", "BUDI"].map(kar), absen: absenSemua, cuti: daftarCuti, libur: [], masukLibur: daftarLembur });
const r = susunTeksWaRekap({ hasil, baris: hasil.baris, cuti: daftarCuti, lembur: daftarLembur });
console.log("\n== Teks WA rekap ==\n" + r.teks + "\n");

cek("judul bulan", r.teks.includes("*BULAN DESEMBER 2026*"));
cek("periode cut-off", r.teks.includes("Periode 27 Nov 2026 – 26 Des 2026"));
cek("izin terlambat + alasan", r.teks.includes("• 2 Des – Izin terlambat, mengantar istri ke Puskesmas"));
cek("lembur disetujui", r.teks.includes("• 6 Des – Lembur sampai pukul 19:00"));
cek("tidak absen pulang", r.teks.includes("• 18 Des – Tidak ada absen pulang"));
cek("sakit tanpa surat", r.teks.includes("• 10 Des – Sakit tanpa surat dokter"));
cek("alpa = tidak absen masuk", r.teks.includes("• 11 Des – Tidak ada absen masuk"));
cek("WFH + alasan", r.teks.includes("• 12 Des – WFH, menyusun laporan pajak"));
cek("WFH tidak dianggap alpa", !r.teks.includes("12 Des – Tidak ada absen masuk"));
cek("WFH dihitung bekerja (kode D)", hasil.baris.find((b) => b.employeeId === "ANDRI")!.harian["2026-12-12"] === "D");
cek("cuti rentang", r.teks.includes("• 15–16 Des – Cuti"));
cek("ditolak tidak ditulis", !r.teks.includes("Sakit dengan surat") && !r.teks.includes("20:00"));
cek("masih diajukan ditandai", r.teks.includes("Izin tidak masuk, urusan keluarga (menunggu persetujuan)"));
cek("urut per tanggal (AGUS: 2 Des sebelum 6 Des)", r.teks.indexOf("2 Des – Izin terlambat") < r.teks.indexOf("6 Des – Lembur"));
cek("4 orang bernomor", r.jumlahOrang === 4 && r.teks.includes("4. BUDI"));

console.log(`\nTeks WA: ${lolos} lolos, ${gagal} gagal`);
if (gagal) process.exit(1);
