import { hitungRekap, pesertaRekap, tanggalDalamBulan } from "@/lib/rekap-kantor";
import { golonganTelat } from "@/lib/denda-telat";
import type { AbsenKantor, Employee, HariLibur, PengajuanCuti } from "@/types";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

function kar(id: string, lain: Partial<Employee> = {}): Employee {
  return { id, employeeCode: id, nik: "", name: id, position: "STAF", status: "ACTIVE", kantorId: "BDG", ...lain };
}

function absen(employeeId: string, date: string, lain: Partial<AbsenKantor> = {}): AbsenKantor {
  return {
    id: `${employeeId}_${date}`, employeeId, employeeName: employeeId, divisi: "", date,
    masuk: { waktu: `${date}T01:00:00.000Z` } as AbsenKantor["masuk"],
    pulang: { waktu: `${date}T10:00:00.000Z` } as AbsenKantor["pulang"],
    jadwalMasuk: "08:00", jadwalPulang: "17:00", atasanId: "",
    workHours: 8, terlambatMenit: 0, pulangCepatMenit: 0, status: "SELESAI",
    perluValidasi: false, isOverridden: false, ...lain,
  };
}

function cuti(employeeId: string, jenis: string, dari: string, sampai: string, status: PengajuanCuti["status"] = "DISETUJUI"): PengajuanCuti {
  return {
    id: `${employeeId}-${dari}`, employeeId, employeeName: employeeId, divisi: "", atasanId: "", jenis,
    tanggalMulai: dari, tanggalSelesai: sampai, jumlahHari: 1, alasan: "", mendesak: false,
    status, diajukanOleh: "",
  } as PengajuanCuti;
}

const libur: HariLibur[] = [
  { id: "2026-09-16", tanggal: "2026-09-16", nama: "Libur contoh", jenis: "NASIONAL", dibuatOleh: "" } as HariLibur,
];

console.log("\n== Tanggal ==");
cek("September punya 30 hari", tanggalDalamBulan("2026-09").length, 30);
cek("Februari 2028 kabisat", tanggalDalamBulan("2028-02").length, 29);
cek("tanggal pertama tidak mundur (zona waktu)", tanggalDalamBulan("2026-09")[0], "2026-09-01");

console.log("\n== Peserta ==");
const p = pesertaRekap(
  [kar("A"), kar("TKG", { position: "TUKANG", kantorId: undefined }), kar("B", { kantorId: undefined }), kar("X", { status: "INACTIVE" })],
  [absen("X", "2026-09-01")]
);
cek("staf kantor ikut, tukang tidak", p.map((e) => e.id).sort(), ["A", "B", "X"]);
const pd = pesertaRekap([kar("A"), kar("DIR", { tidakWajibAbsen: true })], [absen("DIR", "2026-09-01")]);
cek("direksi tidak wajib absen tidak masuk rekap, walau sempat absen", pd.map((e) => e.id), ["A"]);

console.log("\n== Kode per hari (hari ini 2026-09-18, Jumat) ==");
// Sep 2026: 1 = Selasa, 6 = Minggu, 13 = Minggu, 16 = libur contoh
const hasil = hitungRekap({
  bulan: "2026-09",
  hariIni: "2026-09-18",
  karyawan: [kar("A")],
  absen: [
    absen("A", "2026-09-01"),
    absen("A", "2026-09-02", { terlambatMenit: 15 }),
    absen("A", "2026-09-03", { pulang: null, workHours: 0 }),
    absen("A", "2026-09-06"), // Minggu, tetap datang
    absen("A", "2026-09-18", { pulang: null, workHours: 0 }), // hari ini, belum pulang
  ],
  cuti: [
    cuti("A", "TAHUNAN", "2026-09-04", "2026-09-05"),
    cuti("A", "SAKIT", "2026-09-07", "2026-09-07"),
    cuti("A", "DINAS_LUAR", "2026-09-08", "2026-09-08"),
    cuti("A", "TIDAK_MASUK_KERJA", "2026-09-09", "2026-09-09"),
    cuti("A", "TAHUNAN", "2026-09-10", "2026-09-10", "DIAJUKAN"),
    cuti("A", "TAHUNAN", "2026-09-11", "2026-09-11", "DITOLAK"),
    cuti("A", "DATANG_TERLAMBAT", "2026-09-12", "2026-09-12"),
    cuti("A", "TAHUNAN", "2026-09-14", "2026-09-14"), // disetujui tapi ternyata datang? tidak ada absen
  ],
  libur,
});
const h = hasil.baris[0].harian;
cek("hadir tepat waktu", h["2026-09-01"], "H");
cek("terlambat", h["2026-09-02"], "T");
cek("tidak absen pulang", h["2026-09-03"], "P");
cek("cuti tahunan", h["2026-09-04"], "C");
cek("Minggu tetap datang -> libur", h["2026-09-06"], "L");
cek("sakit", h["2026-09-07"], "S");
cek("dinas luar", h["2026-09-08"], "D");
cek("izin tidak masuk", h["2026-09-09"], "I");
cek("pengajuan menunggu bukan alpa", h["2026-09-10"], "M");
cek("pengajuan ditolak = alpa", h["2026-09-11"], "A");
cek("izin per jam tidak menutup hari", h["2026-09-12"], "A");
cek("Minggu", h["2026-09-13"], "L");
cek("hari libur resmi", h["2026-09-16"], "L");
cek("hari tanpa apa pun = alpa", h["2026-09-15"], "A");
cek("hari ini belum pulang bukan P", h["2026-09-18"], "H");
cek("besok belum dinilai", h["2026-09-19"], "");

const r = hasil.baris[0];
cek("hitungan hadir", r.hadir, 4);
cek("masuk hari libur terpisah", r.masukHariLibur, 1);
cek("telat", [r.terlambatKali, r.terlambatMenit], [1, 15]);
cek("cuti 3 hari (4, 5, 14 Sep)", r.cuti, 3);
cek("alpa", r.alpa, 4);

console.log("\n== Masa kerja ==");
const baru = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30",
  karyawan: [kar("N", { joinDate: "2026-09-28" })], absen: [], cuti: [], libur: [],
});
cek("sebelum tanggal masuk tidak alpa", baru.baris[0].harian["2026-09-25"], "");
cek("hanya 2 hari kerja dinilai (28, 29)", baru.baris[0].hariKerja, 2);

console.log("\n== Golongan denda telat (pengumuman 1 April 2025) ==");
const g = (m: number) => { const x = golonganTelat(m); return x ? [x.skor, x.denda] : null; };
cek("tidak telat", g(0), null);
cek("1 menit", g(1), [10, 15000]);
cek("tepat 15 menit masuk golongan pertama", g(15), [10, 15000]);
cek("16 menit", g(16), [10, 30000]);
cek("30 menit", g(30), [10, 30000]);
cek("31 menit", g(31), [30, 60000]);
cek("60 menit", g(60), [30, 60000]);
cek("61 menit", g(61), [50, 75000]);
cek("432 menit (kasus 15.12)", g(432), [50, 75000]);

console.log("\n== Denda dalam rekap ==");
const d = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30", karyawan: [kar("A")], libur: [],
  absen: [
    absen("A", "2026-09-01", { terlambatMenit: 10 }),  // 10 / 15rb
    absen("A", "2026-09-02", { terlambatMenit: 45 }),  // 30 / 60rb
    absen("A", "2026-09-03", { terlambatMenit: 90 }),  // 50 / 75rb
    absen("A", "2026-09-04", { terlambatMenit: 20 }),  // izin disetujui -> bebas
    absen("A", "2026-09-05", { terlambatMenit: 20 }),  // izin diajukan -> ditahan
    absen("A", "2026-09-07", { terlambatMenit: 5 }),   // izin ditolak -> kena 10 / 15rb
  ],
  cuti: [
    cuti("A", "DATANG_TERLAMBAT", "2026-09-04", "2026-09-04"),
    cuti("A", "DATANG_TERLAMBAT", "2026-09-05", "2026-09-05", "DIAJUKAN"),
    cuti("A", "DATANG_TERLAMBAT", "2026-09-07", "2026-09-07", "DITOLAK"),
  ],
}).baris[0];
cek("skor", d.skorTelat, 100);
cek("denda", d.dendaTelat, 165000);
cek("skor 100 = SP 1", d.capaiSp, true);
cek("telat berizin", d.terlambatBerizin, 1);
cek("telat menunggu izin", d.terlambatMenungguIzin, 1);
cek("tetap tercatat 6 kali telat", d.terlambatKali, 6);

console.log("\n== Masuk hari libur yang disetujui = hari kerja biasa ==");
const masukLibur = (employeeId: string, tanggal: string, status = "DISETUJUI", jenis: "LEMBUR" | "MASUK_LIBUR" = "MASUK_LIBUR") =>
  ({ id: `${employeeId}-${tanggal}`, employeeId, employeeName: employeeId, divisi: "", atasanId: "", mandorId: "",
     jenis, tanggal, jamMulai: "08:00", jamSelesai: "16:00", jamLembur: 8, alasan: "cor", terlambat: false,
     sumber: "SENDIRI", status, diajukanOleh: "" }) as import("@/types").PengajuanLembur;
// Sep 2026: 6, 13, 20, 27 = Minggu; 16 = libur contoh
const ml = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30", karyawan: [kar("A")], libur,
  cuti: [cuti("A", "TAHUNAN", "2026-09-01", "2026-09-30")], // cuti sebulan supaya hari kerja lain tidak alpa
  absen: [
    absen("A", "2026-09-06"),                              // Minggu, disetujui
    absen("A", "2026-09-13", { terlambatMenit: 10 }),      // Minggu, disetujui, telat
    absen("A", "2026-09-16"),                              // libur nasional, tidak ada pengajuan
    absen("A", "2026-09-20"),                              // Minggu, pengajuan masih DIAJUKAN
  ],
  masukLibur: [
    masukLibur("A", "2026-09-06"),
    masukLibur("A", "2026-09-13"),
    masukLibur("A", "2026-09-20", "DIAJUKAN"),
    masukLibur("A", "2026-09-27"),                         // disetujui tapi tidak datang
    masukLibur("A", "2026-09-16", "DISETUJUI", "LEMBUR"),  // lembur biasa, bukan masuk libur
  ],
}).baris[0];
cek("Minggu disetujui -> hadir", ml.harian["2026-09-06"], "H");
cek("Minggu disetujui, telat -> T", ml.harian["2026-09-13"], "T");
cek("libur tanpa pengajuan -> tetap L", ml.harian["2026-09-16"], "L");
cek("pengajuan masih menunggu -> tetap L", ml.harian["2026-09-20"], "L");
cek("disetujui tapi tidak datang -> L, bukan alpa", ml.harian["2026-09-27"], "L");
// 30 hari - 4 Minggu - 1 libur - hari ini (30 Sep belum dinilai) = 24 hari kerja, + 2 Minggu yang disetujui.
cek("dua hari libur dihitung hari kerja", [ml.hariKerja, ml.hadir], [26, 2]);
cek("masuk libur tanpa persetujuan tetap dicatat terpisah", ml.masukHariLibur, 2);
cek("masuk libur disetujui dihitung", ml.masukLiburDisetujui, 2);
cek("telat di hari libur disetujui ikut dihitung", ml.terlambatKali, 1);
cek("tanpa daftar pengajuan: perilaku lama", hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30", karyawan: [kar("A")], libur, cuti: [], absen: [absen("A", "2026-09-06")],
}).baris[0].harian["2026-09-06"], "L");

console.log("\n== Istirahat dalam rekap ==");
const ist = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-10", karyawan: [kar("A")], libur: [], cuti: [],
  absen: [
    absen("A", "2026-09-01", { istirahatLebihMenit: 20 }),
    absen("A", "2026-09-02", { istirahatLebihMenit: 15 }),
    absen("A", "2026-09-03", { istirahatTerbuka: true }),              // hari sudah lewat
    absen("A", "2026-09-10", { istirahatTerbuka: true, pulang: null }), // hari ini, sedang istirahat
  ],
}).baris[0];
cek("istirahat lebih dicatat", [ist.istirahatLebihKali, ist.istirahatLebihMenit], [2, 35]);
cek("istirahat terbuka hanya yang harinya lewat", ist.istirahatTerbuka, 1);
cek("istirahat lebih tidak menambah denda", ist.dendaTelat, 0);

console.log("\n== Jawaban susulan Firda (10 Des 2026) ==");
cek("masuk Minggu: 8 jam + 8 jam = 2 hari untuk pengali", ml.masukLiburHari, 2);
const ml2 = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30", karyawan: [kar("A")], libur: [],
  cuti: [cuti("A", "TAHUNAN", "2026-09-01", "2026-09-30")],
  absen: [absen("A", "2026-09-06", { workHours: 2 }), absen("A", "2026-09-13", { workHours: 10 })],
  masukLibur: [masukLibur("A", "2026-09-06"), masukLibur("A", "2026-09-13")],
}).baris[0];
cek("masuk Minggu 2 jam = 0,25 hari, 10 jam tetap 1 hari", ml2.masukLiburHari, 1.25);
const tp = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-30", karyawan: [kar("A")], libur: [],
  cuti: [cuti("A", "TAHUNAN", "2026-09-01", "2026-09-30")],
  absen: [absen("A", "2026-09-06", { pulang: null })], masukLibur: [masukLibur("A", "2026-09-06")],
}).baris[0];
cek("tanpa pulang di hari libur dicatat terpisah", [tp.tidakAbsenPulang, tp.tidakAbsenPulangLibur], [1, 1]);
const ks = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-10", karyawan: [kar("A")], libur: [], cuti: [],
  absen: [
    absen("A", "2026-09-01", { terlambatMenit: 121 }),
    absen("A", "2026-09-02", { terlambatMenit: 120 }),
    absen("A", "2026-09-03", { pulangCepatMenit: 150 }),
  ],
}).baris[0];
cek("calon izin setengah hari: lebih dari 2 jam saja", ks.kandidatSetengahHari, [
  { tanggal: "2026-09-01", jenis: "TELAT", menit: 121 },
  { tanggal: "2026-09-03", jenis: "PULANG_CEPAT", menit: 150 },
]);
const kel = hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-10", karyawan: [kar("A", { tanggalKeluar: "2026-09-04" })], libur: [], cuti: [],
  absen: [absen("A", "2026-09-01"), absen("A", "2026-09-02"), absen("A", "2026-09-03"), absen("A", "2026-09-04")],
}).baris[0];
cek("sesudah tanggal keluar bukan alpa", [kel.alpa, kel.harian["2026-09-07"]], [0, ""]);
const sr = (lain: Partial<PengajuanCuti>) => hitungRekap({
  bulan: "2026-09", hariIni: "2026-09-10", karyawan: [kar("A")], libur: [], absen: [],
  cuti: [{ ...cuti("A", "SAKIT", "2026-09-01", "2026-09-09"), ...lain }],
}).baris[0].sakitTanpaSurat || 0;
cek("sakit tanpa surat / bersurat / surat diterima Finance", [sr({}), sr({ lampiranUrl: "x" }), sr({ suratDiterimaOleh: "firda" })], [8, 0, 0]);

console.log(`\n==== ${lolos} lolos, ${gagal} gagal ====`);
process.exit(gagal ? 1 : 0);
