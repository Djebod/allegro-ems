import {
  BAWAAN_BOLEH_AJUKAN,
  KANDIDAT_AJUAN,
  KELOMPOK_KOLOM_KARYAWAN,
  SEMUA_KOLOM,
  aturKelompok,
  cocokLog,
  rincianPerubahan,
  aturKolom,
  bacaPilihan,
  idKolomTambahan,
  kolomBoleh,
  normalPengaturanKaryawan,
  periksaNilaiTambahan,
  ringkasPerubahan,
  type KolomTambahan,
} from "@/lib/pengaturan-fitur";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

const kolom = (k: string) => SEMUA_KOLOM.find((x) => x.kunci === k)!;

console.log("\n== Bawaan sama dengan aturan 5 Des 2026 ==");
// Harus sama dengan fieldDataPribadi() di firestore.rules.
cek(
  "bawaan = data pribadi lama",
  BAWAAN_BOLEH_AJUKAN,
  ["nickname", "phone", "address", "bankName", "bankAccountNumber", "bankAccountName", "profilePhotoUrl", "profilePublicId", "rekeningDiubahSendiriPada"]
);
cek("bawaan seluruhnya kandidat", BAWAAN_BOLEH_AJUKAN.every((f) => KANDIDAT_AJUAN.includes(f)), true);
// Harus sama dengan kandidatAjuan() di firestore.rules.
cek("kandidat", [...KANDIDAT_AJUAN].sort(), [
  ...BAWAAN_BOLEH_AJUKAN, "tanggalLahir", "jenisKelamin", "npwp", "bpjsKesehatan", "bpjsKetenagakerjaan", "statusPtkp",
].sort());
cek("kandidat tidak memuat NIK/nama/gaji", KANDIDAT_AJUAN.some((f) => ["nik", "name", "employeeCode", "position", "iuranBpjs", "iuranBpjsKesehatan", "gajiBulanan"].includes(f)), false);

const bawaan = normalPengaturanKaryawan(null);
cek("dokumen belum ada = bawaan", bawaan.bolehAjukan, BAWAAN_BOLEH_AJUKAN);
cek("bawaan: rekening terbuka", kolomBoleh(bawaan.bolehAjukan, kolom("rekening")), true);
cek("bawaan: NPWP terkunci", kolomBoleh(bawaan.bolehAjukan, kolom("npwp")), false);
cek("bawaan: tanpa kolom tambahan", Object.keys(bawaan.kolomTambahan).length, 0);

console.log("\n== Buka / kunci ==");
const tanpaFoto = aturKolom(bawaan.bolehAjukan, kolom("foto"), false);
cek("kunci foto melepas url dan id", tanpaFoto.includes("profilePhotoUrl") || tanpaFoto.includes("profilePublicId"), false);
const tanpaRek = aturKolom(bawaan.bolehAjukan, kolom("rekening"), false);
cek("kunci rekening melepas keempatnya", ["bankName", "bankAccountNumber", "bankAccountName", "rekeningDiubahSendiriPada"].some((f) => tanpaRek.includes(f)), false);
const admin = KELOMPOK_KOLOM_KARYAWAN.find((k) => k.id === "administrasi")!;
const semuaAdmin = aturKelompok(bawaan.bolehAjukan, admin, true);
cek("izinkan semua administrasi", admin.kolom.every((k) => kolomBoleh(semuaAdmin, k)), true);
cek("larang semua kembali ke bawaan", aturKelompok(semuaAdmin, admin, false).sort(), [...BAWAAN_BOLEH_AJUKAN].sort());
cek("urutan tetap urutan kandidat", aturKolom(["phone", "nickname"], kolom("address"), true), ["nickname", "phone", "address"]);

console.log("\n== Dokumen dari Firestore ==");
const dariDb = normalPengaturanKaryawan({
  bolehAjukan: ["phone", "nik", "gajiBulanan"],
  kolomTambahan: {
    k_darah: { label: "Golongan darah", jenis: "PILIHAN", pilihan: ["A", "B", "AB", "O"], aktif: true, terlihat: true, urutan: 0 },
    k_sepatu: { label: "Ukuran sepatu", jenis: "ANGKA", aktif: false, terlihat: true, urutan: 1 },
    k_rahasia: { label: "Catatan HR", jenis: "TEKS", aktif: true, terlihat: false, urutan: 2 },
  },
  tambahanBolehAjukan: ["k_darah", "k_sepatu", "k_rahasia", "k_hilang"],
});
cek("kolom di luar kandidat dibuang", dariDb.bolehAjukan, ["phone"]);
cek("hanya tambahan aktif & terlihat yang boleh diajukan", dariDb.tambahanBolehAjukan, ["k_darah"]);
cek("daftar kosong tetap kosong (bukan bawaan)", normalPengaturanKaryawan({ bolehAjukan: [] }).bolehAjukan, []);

console.log("\n== Kolom tambahan ==");
cek("id dari label", idKolomTambahan("Golongan Darah", []), "k_golongan_darah");
cek("id tidak dobel", idKolomTambahan("Golongan Darah", ["k_golongan_darah"]), "k_golongan_darah_2");
cek("id label aneh", idKolomTambahan("  !!! ", []), "k_kolom");
cek("pilihan per baris, dobel dibuang", bacaPilihan("A\nB\n\nA, O"), ["A", "B", "O"]);
const darah = dariDb.kolomTambahan.k_darah;
const angka: KolomTambahan = { label: "Sepatu", jenis: "ANGKA", aktif: true, terlihat: true, urutan: 0 };
cek("pilihan sah", periksaNilaiTambahan(darah, "AB"), null);
cek("pilihan di luar daftar", periksaNilaiTambahan(darah, "Z") !== null, true);
cek("kosong selalu sah", periksaNilaiTambahan(darah, ""), null);
cek("angka sah", periksaNilaiTambahan(angka, "42"), null);
cek("angka tidak sah", periksaNilaiTambahan(angka, "empat") !== null, true);

console.log("\n== Ringkasan log ==");
cek("tanpa perubahan", ringkasPerubahan(bawaan, normalPengaturanKaryawan(null)), "Tidak ada perubahan");
cek(
  "buka NPWP, kunci foto",
  ringkasPerubahan(bawaan, { ...bawaan, bolehAjukan: aturKolom(aturKolom(bawaan.bolehAjukan, kolom("npwp"), true), kolom("foto"), false) }),
  "Dibuka: NPWP · Dikunci: Foto profil"
);

console.log("\n== Rincian log ==");
cek(
  "satu baris per kolom",
  rincianPerubahan(bawaan, { ...bawaan, bolehAjukan: aturKolom(aturKolom(bawaan.bolehAjukan, kolom("npwp"), true), kolom("foto"), false) }),
  ["Dikunci dari karyawan: Foto profil", "Dibuka untuk diajukan karyawan: NPWP"]
);
cek("tanpa perubahan = kosong", rincianPerubahan(bawaan, bawaan), []);
cek(
  "kolom tambahan baru ikut rincian",
  rincianPerubahan(bawaan, { ...bawaan, kolomTambahan: { k_darah: darah } }),
  ["Kolom tambahan baru: Golongan darah"]
);

console.log("\n== Pencarian log ==");
const barisLog = {
  pengaturanId: "proyek",
  ringkasan: "Dimatikan: Lihat PO (Koordinator)",
  rincian: ["Dimatikan: Lihat PO — peran Koordinator"],
  olehNama: "Firda Destriani",
  olehEmail: "firda@contoh.id",
  tanggal: "2026-12-11",
  waktuTeks: "11 Des 2026 13.05",
};
const kosongS = { kata: "", tab: "", dari: "", sampai: "" };
cek("tanpa saringan cocok", cocokLog(barisLog, kosongS), true);
cek("cari nama pengubah", cocokLog(barisLog, { ...kosongS, kata: "firda" }), true);
cek("cari banyak kata (semua harus ada)", cocokLog(barisLog, { ...kosongS, kata: "po koordinator" }), true);
cek("kata tidak ada", cocokLog(barisLog, { ...kosongS, kata: "po kasbon" }), false);
cek("cari nama tab", cocokLog(barisLog, { ...kosongS, kata: "allegro project" }), true);
cek("saring tab lain", cocokLog(barisLog, { ...kosongS, tab: "karyawan" }), false);
cek("dalam rentang tanggal", cocokLog(barisLog, { ...kosongS, dari: "2026-12-11", sampai: "2026-12-11" }), true);
cek("sebelum rentang", cocokLog(barisLog, { ...kosongS, dari: "2026-12-12" }), false);
cek("sesudah rentang", cocokLog(barisLog, { ...kosongS, sampai: "2026-12-10" }), false);

console.log(`\n${lolos} lolos, ${gagal} gagal`);
if (gagal) process.exit(1);
