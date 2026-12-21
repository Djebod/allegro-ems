import { hitungInsentifProyek, barisUangSisaCuti, tarifUangSisaCuti, hariLuarMasaKerja, tarifLemburStaf, jumlahPerBagian, periksaPembagian, rincianBayar, pengaliGajiPokok, hariDinasLuar, caraTunjangan, hariTidakDibayar, sakitDipotong, faktorKehadiran, teksJumlahSatuan, tipeHitungGaji, gajiUntukBulan, hariKerjaBulan, hitungAngka, hitungTunjangan, periksaUangRajin, peringatanItem, susunItemBulanan, upahSehariStaf, usulanPotonganBon } from "@/lib/payroll-bulanan";
import type { BarisRekap } from "@/lib/rekap-kantor";
import type { EmployeeLoan, GajiBulanan } from "@/types";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

const gaji = (mulai: string, sampai: string | null, n: number): GajiBulanan =>
  ({ id: mulai, employeeId: "A", gajiPokok: n, berlakuMulai: mulai, berlakuSampai: sampai, catatan: "", dibuatOleh: "" });

const bon = (sisa: number, cicilan: number, mulai = "2026-09"): EmployeeLoan =>
  ({ id: "b", employeeId: "A", employeeName: "A", originalAmount: 3_000_000, remainingAmount: sisa, loanDate: "2026-08-01",
     description: "", status: "OPEN", tenorBulan: 3, mulaiPotong: mulai, cicilanPerBulan: cicilan, createdBy: "" });

const rekap: BarisRekap = {
  employeeId: "A", nama: "Andi", divisi: "Admin", hariKerja: 25, hadir: 22, terlambatKali: 3, terlambatMenit: 50,
  terlambatBerizin: 0, terlambatMenungguIzin: 0, skorTelat: 50, dendaTelat: 105_000, capaiSp: false,
  pulangCepatMenit: 0, tidakAbsenPulang: 0, istirahatLebihKali: 0, istirahatLebihMenit: 0, istirahatTerbuka: 0, cuti: 1, sakit: 0, izin: 0, dinas: 0, menunggu: 0, alpa: 2,
  masukHariLibur: 0, masukLiburDisetujui: 0, jamKerja: 176, persenHadir: 88, harian: {},
};

console.log("\n== Gaji pokok per bulan ==");
const riwayat = [gaji("2026-01", "2026-08", 4_000_000), gaji("2026-09", null, 4_500_000)];
cek("Agustus pakai gaji lama", gajiUntukBulan(riwayat, "A", "2026-08")?.gajiPokok, 4_000_000);
cek("September pakai gaji baru", gajiUntukBulan(riwayat, "A", "2026-09")?.gajiPokok, 4_500_000);
cek("sebelum ada gaji", gajiUntukBulan(riwayat, "A", "2025-12"), null);

console.log("\n== Usulan potongan bon ==");
cek("cicilan biasa", usulanPotonganBon(bon(3_000_000, 1_000_000), "2026-09"), 1_000_000);
cek("sisa lebih kecil dari cicilan", usulanPotonganBon(bon(400_000, 1_000_000), "2026-09"), 400_000);
cek("belum masuk bulan mulai potong", usulanPotonganBon(bon(3_000_000, 1_000_000, "2026-10"), "2026-09"), 0);
cek("tanpa bon", usulanPotonganBon(undefined, "2026-09"), 0);

console.log("\n== Susun dan hitung ==");
const item = susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: bon(3_000_000, 1_000_000) });
cek("gaji pokok", item.gajiPokok, 4_500_000);
cek("denda telat dari rekap", item.dendaTelat, 105_000);
cek("potongan bon diusulkan", item.potonganBon, 1_000_000);
cek("kotor", item.kotor, 4_500_000);
// Potongan alpa otomatis: 2 hari x (4.500.000 / 25 hari kerja) = 360.000.
cek("potongan alpa terisi otomatis", item.potonganAlpa, 360_000);
cek("diterima", item.bersih, 4_500_000 - 105_000 - 360_000 - 1_000_000);

const isi = hitungAngka({ ...item, lembur: 300_000, uangKerajinan: 200_000, potonganAlpa: 346_154, tambahanLain: 0, potonganLain: 50_000 });
cek("kotor dengan lembur dan kerajinan", isi.kotor, 5_000_000);
cek("total potongan", isi.totalPotongan, 105_000 + 346_154 + 50_000 + 1_000_000);
cek("diterima = kotor - potongan", isi.bersih, isi.kotor - isi.totalPotongan);

cek("angka minus dan pecahan dibulatkan", hitungAngka({ ...item, lembur: -5000, potonganAlpa: 1234.6 }).potonganAlpa, 1235);
cek("lembur minus jadi nol", hitungAngka({ ...item, lembur: -5000 }).lembur, 0);

console.log("\n== Bon tidak membuat gaji minus ==");
const tipis = hitungAngka({ ...item, gajiPokok: 1_200_000, potonganAlpa: 0, potonganBon: 2_000_000 });
cek("bon dibatasi sisa gaji", tipis.potonganBon, 1_200_000 - 105_000);
cek("diterima nol, bukan minus", tipis.bersih, 0);
cek("bon tidak melebihi sisa bon", hitungAngka({ ...item, sisaBon: 200_000, potonganBon: 1_000_000 }).potonganBon, 200_000);

console.log("\n== Hitung ulang mempertahankan isian manual ==");
const ulang = susunItemBulanan({
  bulan: "2026-09", rekap: { ...rekap, alpa: 3, dendaTelat: 120_000 }, gaji: riwayat[1], bon: bon(3_000_000, 1_000_000),
  lama: { lembur: 300_000, uangKerajinan: 200_000, potonganBon: 500_000, catatan: "ok" },
});
cek("angka rekap diperbarui", [ulang.alpa, ulang.dendaTelat], [3, 120_000]);
cek("isian manual tetap", [ulang.lembur, ulang.uangKerajinan, ulang.potonganBon, ulang.catatan], [300_000, 200_000, 500_000, "ok"]);

console.log("\n== Potongan BPJS ==");
const bpjs = susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjs: 150_000 });
cek("terisi otomatis dari iuran karyawan", bpjs.potonganBpjs, 150_000);
// Dipisah (client A6, 10 Okt 2026): iuran lama yang belum dipisah dibaca sebagai Ketenagakerjaan.
cek("iuran lama = Ketenagakerjaan, Kesehatan nol", [bpjs.potonganBpjsKesehatan, bpjs.potonganBpjsKetenagakerjaan], [0, 150_000]);
const bpjs2 = susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjsKesehatan: 50_000, iuranBpjsKetenagakerjaan: 120_000 });
cek("dua iuran dipotong keduanya, total = jumlahnya", [bpjs2.potonganBpjsKesehatan, bpjs2.potonganBpjsKetenagakerjaan, bpjs2.potonganBpjs], [50_000, 120_000, 170_000]);
cek("iuran terpisah mengalahkan iuran lama", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjs: 150_000, iuranBpjsKetenagakerjaan: 120_000 }).potonganBpjs, 120_000);
cek("koreksi salah satu mengubah total", hitungAngka({ ...bpjs2, potonganBpjsKesehatan: 0 }).potonganBpjs, 120_000);
cek("baris lama tanpa pemisahan: total tetap dipakai", hitungAngka({ ...bpjs2, potonganBpjsKesehatan: undefined, potonganBpjsKetenagakerjaan: undefined, potonganBpjs: 99_000 }).potonganBpjs, 99_000);
cek("hitung ulang baris lama: koreksi total dibawa ke Ketenagakerjaan", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjsKesehatan: 50_000, lama: { potonganBpjs: 100_000 } }).potonganBpjsKetenagakerjaan, 100_000);
cek("hitung ulang mempertahankan koreksi terpisah", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjsKesehatan: 50_000, lama: { potonganBpjsKesehatan: 10_000, potonganBpjsKetenagakerjaan: 0 } }).potonganBpjs, 10_000);
cek("masuk total potongan", bpjs.totalPotongan, 105_000 + 360_000 + 150_000);
cek("mengurangi gaji diterima", bpjs.bersih, 4_500_000 - 105_000 - 360_000 - 150_000);
cek("tanpa iuran berarti nol", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined }).potonganBpjs, 0);
cek("hitung ulang mempertahankan koreksi", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjs: 150_000, lama: { potonganBpjs: 100_000 } }).potonganBpjs, 100_000);
cek("hitung ulang nol tetap nol, bukan diisi ulang", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, iuranBpjs: 150_000, lama: { potonganBpjs: 0 } }).potonganBpjs, 0);
cek("minus jadi nol", hitungAngka({ ...bpjs, potonganBpjsKetenagakerjaan: -1 }).potonganBpjs, 0);

console.log("\n== Rekening pembayar per periode (client A9, 10 Okt 2026) ==");
const rek = susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, rekeningPembayar: "ALLEGRO BANDUNG" });
cek("disalin dari data karyawan saat disusun", rek.rekeningPembayar, "ALLEGRO BANDUNG");
cek("hitung ulang mempertahankan rekening yang diubah di periode ini", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, rekeningPembayar: "ALLEGRO BANDUNG", lama: { rekeningPembayar: "BLU FINANCE" } }).rekeningPembayar, "BLU FINANCE");
cek("tanpa rekening di data karyawan -> kosong", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined }).rekeningPembayar, "");
cek("bon mengalah pada BPJS saat gaji tipis", hitungAngka({ ...bpjs, gajiPokok: 300_000, potonganAlpa: 0, sisaBon: 1_000_000, potonganBon: 1_000_000 }).potonganBon, 300_000 - 105_000 - 150_000);

console.log("\n== Potongan alpa dan lembur otomatis (client, 10 Okt 2026) ==");
// September 2026: 30 hari, 4 Minggu (6, 13, 20, 27), 1 libur = 25 hari kerja. Sabtu hari kerja.
const liburSept = [{ tanggal: "2026-09-17" }];
cek("hari kerja bulan = hari kalender - Minggu - libur", hariKerjaBulan("2026-09", liburSept), 25);
cek("Sabtu ikut dihitung hari kerja", hariKerjaBulan("2026-09", []), 26);
cek("upah sehari = gaji pokok / hari kerja bulan", upahSehariStaf(4_500_000, 25), 180_000);
cek("tanpa hari kerja -> nol, bukan tak hingga", upahSehariStaf(4_500_000, 0), 0);

const dasarOto = { bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined, hariKerjaBulan: 25, jamLembur: 5 };
const oto = susunItemBulanan(dasarOto);
cek("upah sehari tersimpan di baris", [oto.hariKerjaBulan, oto.upahSehari], [25, 180_000]);
cek("potongan alpa = 2 hari x 180.000", oto.potonganAlpa, 360_000);
cek("  dicatat sebagai angka otomatis", oto.potonganAlpaOtomatis, 360_000);
cek("tarif lembur staf = gaji 4.500.000 / 26 / 8 (Firda, 10 Des 2026)", oto.tarifLembur, 21_635);
cek("lembur = 5 jam x 21.635", [oto.lemburJam, oto.lembur, oto.lemburOtomatis], [5, 108_175, 108_175]);
cek("keterangan lembur terisi jamnya", oto.lemburKet, "5 jam");
cek("tanpa jam disetujui -> lembur nol", susunItemBulanan({ ...dasarOto, jamLembur: 0 }).lembur, 0);
cek("tidak dihitung lembur -> nol walau ada jam disetujui", susunItemBulanan({ ...dasarOto, tanpaLembur: true }).lembur, 0);
cek("tanpa hari kerja bulan: pakai hari kerja rekap", susunItemBulanan({ bulan: "2026-09", rekap, gaji: riwayat[1], bon: undefined }).upahSehari, 180_000);
cek("gaji pokok kosong -> potongan alpa nol", susunItemBulanan({ ...dasarOto, gaji: null }).potonganAlpa, 0);

const ulangOto = susunItemBulanan({ ...dasarOto, jamLembur: 8, lama: { lembur: 150_000, lemburOtomatis: 150_000, potonganAlpa: 360_000, potonganAlpaOtomatis: 360_000 } });
cek("hitung ulang: belum dikoreksi -> ikut angka baru", [ulangOto.lembur, ulangOto.lemburJam], [8 * 21_635, 8]);
const koreksi = susunItemBulanan({ ...dasarOto, jamLembur: 8, lama: { lembur: 100_000, lemburOtomatis: 150_000, potonganAlpa: 0, potonganAlpaOtomatis: 360_000 } });
cek("hitung ulang: sudah dikoreksi -> koreksi dipertahankan", [koreksi.lembur, koreksi.potonganAlpa], [100_000, 0]);
cek("  angka otomatis terbaru tetap dicatat", [koreksi.lemburOtomatis, koreksi.potonganAlpaOtomatis], [8 * 21_635, 360_000]);
cek("payroll lama tanpa penanda otomatis: isian dianggap manual", susunItemBulanan({ ...dasarOto, jamLembur: 8, lama: { lembur: 300_000 } }).lembur, 300_000);

console.log("\n== Uang rajin (client A3, 10 Okt 2026): manual, sistem menandai layak/tidak ==");
const rajin: BarisRekap = { ...rekap, terlambatKali: 0, terlambatMenit: 0, alpa: 0, izin: 0, sakit: 0, cuti: 0, dinas: 2 };
cek("tanpa telat/alpa/izin/sakit -> layak, dinas tidak menggugurkan", periksaUangRajin(rajin), { layak: true, penggugur: [] });
cek("telat TIDAK menggugurkan (Firda, 10 Des 2026)", periksaUangRajin({ ...rajin, terlambatKali: 4, terlambatMenit: 50 }), { layak: true, penggugur: [] });
cek("alpa menggugurkan", periksaUangRajin({ ...rajin, alpa: 1 }).penggugur, ["alpa 1 hari"]);
cek("izin menggugurkan", periksaUangRajin({ ...rajin, izin: 1 }).penggugur, ["izin 1 hari"]);
cek("sakit menggugurkan", periksaUangRajin({ ...rajin, sakit: 2 }).penggugur, ["sakit 2 hari"]);
cek("cuti TIDAK menggugurkan (Firda, 10 Des 2026)", periksaUangRajin({ ...rajin, cuti: 3 }), { layak: true, penggugur: [] });
cek("semua penggugur disebut", periksaUangRajin(rekap).penggugur, ["alpa 2 hari"]);
const itemRajin = susunItemBulanan({ bulan: "2026-09", rekap: rajin, gaji: riwayat[1], bon: undefined });
cek("penanda tersimpan di baris payroll", [itemRajin.layakUangRajin, itemRajin.penggugurUangRajin], [true, []]);
cek("penanda tidak layak tersimpan", [item.layakUangRajin, item.penggugurUangRajin], [false, ["alpa 2 hari"]]);
cek("uang rajin tetap nol sampai diisi Owner", itemRajin.uangKerajinan, 0);

console.log("\n== Peringatan ==");
cek("uang rajin diisi padahal tidak layak", peringatanItem({ ...item, uangKerajinan: 100_000 }).includes("Uang kerajinan diisi padahal alpa 2 hari"), true);
cek("uang rajin diisi dan layak -> tidak diperingatkan", peringatanItem({ ...itemRajin, uangKerajinan: 100_000 }).some((p) => p.includes("kerajinan")), false);
cek("alpa tetapi potongan nol", peringatanItem({ ...item, potonganAlpa: 0 }).includes("2 hari alpa, tetapi potongan alpa nol"), true);
cek("alpa dengan potongan otomatis tidak diperingatkan", peringatanItem(item).some((p) => p.includes("alpa")), false);
cek("gaji kosong", peringatanItem({ ...item, gajiPokok: 0 }).includes("Gaji pokok belum diisi"), true);

console.log("\n== Tunjangan diatur di aplikasi ==");
const jenis: any[] = [
  { id: "jab", nama: "Tunjangan Jabatan", satuan: "BULAN", urutan: 1, aktif: true },
  { id: "mkn", nama: "Uang Makan", satuan: "HARI", urutan: 2, aktif: true },
  { id: "trp", nama: "Uang Transport", satuan: "HARI", urutan: 3, aktif: true },
  { id: "pls", nama: "Uang Pulsa", satuan: "BULAN", urutan: 5, aktif: true },
  { id: "lama", nama: "Tunjangan Lama", satuan: "BULAN", urutan: 9, aktif: false },
];
const gajiT: any = { gajiPokok: 4_500_000, tunjangan: { jab: 500_000, mkn: 20_000, pls: 100_000, lama: 999 } };
const t = hitungTunjangan(jenis, gajiT, 22);
cek("jenis nonaktif tidak ikut", t.map((x) => x.jenisId), ["jab", "mkn", "trp", "pls"]);
cek("per bulan dikali 1", t[0].total, 500_000);
cek("per hari dikali hari masuk", [t[1].jumlahSatuan, t[1].total], [22, 440_000]);
cek("tidak dapat = nol, tetap tercantum", [t[2].tarif, t[2].total], [0, 0]);

const it = susunItemBulanan({ bulan: "2026-09", rekap: { ...rekap, hadir: 20, dinas: 2 }, gaji: gajiT, bon: undefined, jenisTunjangan: jenis });
cek("total tunjangan", it.totalTunjangan, 500_000 + 440_000 + 100_000);
cek("kotor termasuk tunjangan", it.kotor, 4_500_000 + 1_040_000);
const denganBonus = hitungAngka({ ...it, bonus: 250_000 });
cek("bonus menambah kotor", denganBonus.kotor, 4_500_000 + 1_040_000 + 250_000);
cek("hitung ulang mempertahankan bonus", susunItemBulanan({ bulan: "2026-09", rekap, gaji: gajiT, bon: undefined, jenisTunjangan: jenis, lama: { bonus: 250_000 } }).bonus, 250_000);
cek("tanpa jenis tunjangan tetap jalan", susunItemBulanan({ bulan: "2026-09", rekap, gaji: gajiT, bon: undefined }).totalTunjangan, 0);

console.log("\n== Tipe hitung gaji per karyawan (10 Des 2026) ==");
cek("catatan gaji lama tanpa tipe = harian", [tipeHitungGaji(gajiT), tipeHitungGaji(null)], ["HARIAN", "HARIAN"]);
cek("faktor: tanpa alpa = 1", faktorKehadiran(0, 25), 1);
cek("faktor: 3 alpa dari 25 hari kerja = 0,88", faktorKehadiran(3, 25), 0.88);
cek("faktor tidak pernah minus atau lebih dari 1", [faktorKehadiran(40, 25), faktorKehadiran(-2, 25), faktorKehadiran(3, 0)], [0, 1, 1]);
cek("teks pengali", [teksJumlahSatuan(22), teksJumlahSatuan(0.88), teksJumlahSatuan(1)], ["22", "0,88", "1"]);
// Contoh slip tipe 1 dari Bang Syam: gaji 4.100.000, makan 600.000/bln, transport 300.000/bln, pengali 0,88.
const jenisP: any[] = [
  { id: "jab", nama: "Tunjangan Jabatan", satuan: "BULAN", urutan: 1, aktif: true },
  { id: "mkn", nama: "Uang Makan", satuan: "HARI", urutan: 2, aktif: true },
  { id: "trp", nama: "Uang Transport", satuan: "HARI", urutan: 3, aktif: true },
];
const gajiP: any = { gajiPokok: 4_100_000, tipeHitung: "PRORATA", tunjangan: { jab: 400_000, mkn: 600_000, trp: 300_000 } };
const tp = hitungTunjangan(jenisP, gajiP, 22, 0.88);
cek("prorata: tunjangan bulanan tetap penuh", [tp[0].satuan, tp[0].jumlahSatuan, tp[0].total], ["BULAN", 1, 400_000]);
cek("prorata: uang makan ikut pengali gaji pokok", [tp[1].satuan, tp[1].jumlahSatuan, tp[1].total], ["PRORATA", 0.88, 528_000]);
cek("prorata: uang transport ikut pengali gaji pokok", tp[2].total, 264_000);
const itP = susunItemBulanan({ bulan: "2026-09", rekap: { ...rekap, hadir: 22, dinas: 0, alpa: 3 }, gaji: gajiP, bon: undefined, jenisTunjangan: jenisP, hariKerjaBulan: 25 });
cek("prorata di payroll: makan + transport + jabatan", itP.totalTunjangan, 528_000 + 264_000 + 400_000);
cek("prorata di payroll: gaji pokok dipotong alpa dengan perbandingan yang sama", itP.gajiPokok - itP.potonganAlpa, 3_608_000);
const itPenuh = susunItemBulanan({ bulan: "2026-09", rekap: { ...rekap, hadir: 25, dinas: 0, alpa: 0 }, gaji: gajiP, bon: undefined, jenisTunjangan: jenisP, hariKerjaBulan: 25 });
cek("prorata tanpa alpa: makan & transport penuh", itPenuh.totalTunjangan, 600_000 + 300_000 + 400_000);
// Contoh slip tipe 2: makan 35.000/hari, transport 25.000/hari, 27 hari masuk.
const gajiH: any = { gajiPokok: 4_200_000, tipeHitung: "HARIAN", tunjangan: { jab: 700_000, mkn: 35_000, trp: 25_000 } };
const th = hitungTunjangan(jenisP, gajiH, 27, 0.5);
cek("harian: dikali hari masuk, pengali prorata diabaikan", [th[1].satuan, th[1].total, th[2].total], ["HARI", 945_000, 675_000]);

console.log("\n== Tarif lembur tetap per orang (10 Des 2026) ==");
const lemburTetap = susunItemBulanan({ ...dasarOto, gaji: { ...dasarOto.gaji, tarifLemburTetap: 25_000 } as any, jamLembur: 6 });
cek("tarif tetap mengalahkan rumus", [lemburTetap.tarifLembur, lemburTetap.lembur, lemburTetap.tarifLemburTetap], [25_000, 150_000, true]);
cek("tarif tetap tidak mengubah upah sehari / potongan alpa", [lemburTetap.upahSehari, lemburTetap.potonganAlpa], [oto.upahSehari, oto.potonganAlpa]);
cek("tarif tetap nol = ikut rumus", susunItemBulanan({ ...dasarOto, gaji: { ...dasarOto.gaji, tarifLemburTetap: 0 } as any }).tarifLembur, oto.tarifLembur);
cek("tanpa lembur tetap nol walau ada tarif tetap", susunItemBulanan({ ...dasarOto, gaji: { ...dasarOto.gaji, tarifLemburTetap: 25_000 } as any, tanpaLembur: true }).lembur, 0);

console.log("\n== Potongan tidak masuk: alpa + izin + sakit lewat jatah (Firda, 10 Des 2026) ==");
cek("sakit masih dalam jatah 6 hari setahun -> tidak dipotong", [sakitDipotong(2, 0), sakitDipotong(2, 4)], [0, 0]);
cek("hari ke-7 dst dipotong", [sakitDipotong(1, 6), sakitDipotong(3, 5), sakitDipotong(8, 0), sakitDipotong(2, 9)], [1, 2, 2, 2]);
cek("cuti tidak memotong; izin dan alpa memotong", hariTidakDibayar({ alpa: 1, izin: 2, sakit: 3 }, 0), 3);
cek("sakit lewat jatah ikut memotong", hariTidakDibayar({ alpa: 1, izin: 2, sakit: 3 }, 5), 5);
cek("sakit tanpa surat langsung dipotong dan tidak memakai jatah", [sakitDipotong(3, 0, 2), sakitDipotong(3, 5, 2), sakitDipotong(2, 6, 2), sakitDipotong(2, 0, 9)], [2, 2, 2, 2]);
const tanpaSurat = susunItemBulanan({ ...dasarOto, rekap: { ...rekap, alpa: 0, izin: 0, sakit: 3, sakitTanpaSurat: 2 }, sakitSebelumnya: 5 });
cek("baris payroll memisahkan sakit bersurat dan tanpa surat", [tanpaSurat.sakitTanpaSurat, tanpaSurat.sakitBersurat, tanpaSurat.sakitDipotong, tanpaSurat.potonganAlpa], [2, 1, 2, 2 * 180_000]);
const izinItem = susunItemBulanan({ ...dasarOto, rekap: { ...rekap, alpa: 1, izin: 2, sakit: 2, cuti: 4 }, sakitSebelumnya: 5 });
cek("potongan = (alpa 1 + izin 2 + sakit lewat 1) x upah sehari", [izinItem.hariTidakDibayar, izinItem.sakitDipotong, izinItem.potonganAlpa], [4, 1, 4 * 180_000]);
const izinProrata = susunItemBulanan({ bulan: "2026-09", rekap: { ...rekap, hadir: 22, alpa: 1, izin: 2 }, gaji: gajiP, bon: undefined, jenisTunjangan: jenisP, hariKerjaBulan: 25 });
cek("prorata: izin ikut mengurangi pengali uang makan", (izinProrata.tunjangan || []).find((x) => x.jenisId === "mkn")?.jumlahSatuan, 0.88);
cek("peringatan izin tanpa potongan", peringatanItem({ ...izinItem, potonganAlpa: 0 }).some((x) => x.includes("4 hari tidak dibayar")), true);

console.log("\n== Cara hitung per tunjangan per orang (10 Des 2026) ==");
const jMkn = jenisP[1], jJab = jenisP[0];
cek("bawaan: ikut satuan jenis", [caraTunjangan(null, jMkn), caraTunjangan(null, jJab)], ["HARI", "BULAN"]);
cek("catatan lama tipe PRORATA: jenis per hari jadi prorata, per bulan tetap", [caraTunjangan(gajiP, jMkn), caraTunjangan(gajiP, jJab)], ["PRORATA", "BULAN"]);
cek("pilihan per orang mengalahkan bawaan", caraTunjangan({ tipeHitung: "PRORATA", caraTunjangan: { mkn: "BULAN" } }, jMkn), "BULAN");
// Kasus Rizky: semua jenis disetel "per bulan" di daftar, tetapi untuk dia makan/transport ikut gaji pokok dan luar kota per hari.
const jenisR: any[] = [
  { id: "jab", nama: "Tunjangan Jabatan", satuan: "BULAN", urutan: 1, aktif: true },
  { id: "mkn", nama: "Uang Makan", satuan: "BULAN", urutan: 2, aktif: true },
  { id: "lk", nama: "Uang Luar Kota", satuan: "BULAN", urutan: 3, aktif: true },
];
const gajiR: any = { gajiPokok: 4_100_000, tunjangan: { jab: 400_000, mkn: 600_000, lk: 100_000 }, caraTunjangan: { mkn: "PRORATA", lk: "HARI" } };
const tr = hitungTunjangan(jenisR, gajiR, 22, 0.88);
cek("campur: jabatan penuh, makan prorata, luar kota per hari", tr.map((x) => [x.satuan, x.total]), [["BULAN", 400_000], ["PRORATA", 528_000], ["HARI", 2_200_000]]);

console.log("\n== Uang luar kota & uang makan lembur (Firda, 10 Des 2026) ==");
const cutiD: any[] = [
  { employeeId: "A", jenis: "DINAS_LUAR", status: "DISETUJUI", tanggalMulai: "2026-09-03", tanggalSelesai: "2026-09-06" },
  { employeeId: "A", jenis: "DINAS_LUAR", status: "DISETUJUI", tanggalMulai: "2026-09-05", tanggalSelesai: "2026-09-07" },
  { employeeId: "A", jenis: "DINAS_LUAR", status: "DIAJUKAN", tanggalMulai: "2026-09-10", tanggalSelesai: "2026-09-12" },
  { employeeId: "A", jenis: "MEETING", status: "DISETUJUI", tanggalMulai: "2026-09-15", tanggalSelesai: "2026-09-15" },
  { employeeId: "B", jenis: "DINAS_LUAR", status: "DISETUJUI", tanggalMulai: "2026-09-20", tanggalSelesai: "2026-09-21" },
  { employeeId: "A", jenis: "DINAS_LUAR", status: "DISETUJUI", tanggalMulai: "2026-08-30", tanggalSelesai: "2026-09-01" },
];
const sept = Array.from({ length: 30 }, (_, i) => `2026-09-${String(i + 1).padStart(2, "0")}`);
cek("hari dinas luar: hanya disetujui, hanya jenis dinas luar, tumpang tindih sekali, dipotong periode", hariDinasLuar(cutiD, "A", sept), 6);
cek("tanpa dinas luar = 0", hariDinasLuar(cutiD, "C", sept), 0);
const gajiI: any = { gajiPokok: 4_200_000, tunjangan: { jab: 700_000, mkn: 35_000, lk: 100_000 }, caraTunjangan: { mkn: "HARI_LEMBUR", lk: "HARI_DINAS" } };
const ti = hitungTunjangan(jenisR, gajiI, 27, 1, { dinasLuar: 3, lembur: 2 });
cek("uang makan lembur x hari berlembur, uang luar kota x hari dinas luar", ti.map((x) => [x.satuan, x.jumlahSatuan, x.total]), [["BULAN", 1, 700_000], ["HARI_LEMBUR", 2, 70_000], ["HARI_DINAS", 3, 300_000]]);
cek("tanpa hitungan hari -> nol", hitungTunjangan(jenisR, gajiI, 27).slice(1).map((x) => x.total), [0, 0]);
const itI = susunItemBulanan({ ...dasarOto, gaji: gajiI, jenisTunjangan: jenisR, hariDinasLuar: 3, hariLembur: 2 });
cek("tersimpan di baris payroll", [itI.hariDinasLuar, itI.hariLembur, itI.totalTunjangan], [3, 2, 1_070_000]);
cek("tidak dihitung lembur -> uang makan lembur nol", susunItemBulanan({ ...dasarOto, gaji: gajiI, jenisTunjangan: jenisR, hariDinasLuar: 3, hariLembur: 2, tanpaLembur: true }).totalTunjangan, 1_000_000);

console.log("\n== Pengali gaji pokok orang tertentu, batas, uang Minggu, uang rajin otomatis (Firda, 10 Des 2026) ==");
cek("masuk penuh tanpa Minggu/lembur = 1", pengaliGajiPokok({ hariKerjaSebulan: 25, tidakDibayar: 0, masukLibur: 0, jamLembur: 0 }), { pengali: 1, sebelumBatas: 1 });
cek("2 hari Minggu dari 25 hari kerja = 1,08", pengaliGajiPokok({ hariKerjaSebulan: 25, tidakDibayar: 0, masukLibur: 2, jamLembur: 0 }).pengali, 1.08);
cek("lembur 16 jam = 2 hari / 26", pengaliGajiPokok({ hariKerjaSebulan: 26, tidakDibayar: 0, masukLibur: 0, jamLembur: 16 }).pengali, 1.0769);
cek("tidak masuk mengurangi", pengaliGajiPokok({ hariKerjaSebulan: 25, tidakDibayar: 3, masukLibur: 0, jamLembur: 0 }).pengali, 0.88);
cek("batas 1,3: kelebihannya hangus", pengaliGajiPokok({ hariKerjaSebulan: 25, tidakDibayar: 0, masukLibur: 5, jamLembur: 40, batas: 1.3 }), { pengali: 1.3, sebelumBatas: 1.3923 });
cek("batas 1: masuk Minggu/lembur tetap 1 x", pengaliGajiPokok({ hariKerjaSebulan: 25, tidakDibayar: 0, masukLibur: 3, jamLembur: 10, batas: 1 }).pengali, 1);
const rekapM = { ...rekap, alpa: 0, izin: 0, sakit: 0, masukLiburDisetujui: 2 };
const gajiM: any = { gajiPokok: 4_500_000, pakaiPengali: true, lemburMasukPengali: true, batasPengali: 1.3 };
const itM = susunItemBulanan({ ...dasarOto, rekap: rekapM, gaji: gajiM, jamLembur: 0 });
cek("pengali > 1 jadi baris tambahan, gaji pokok tetap", [itM.gajiPokok, itM.pengaliGaji, itM.totalTunjangan, itM.potonganAlpa, itM.kotor], [4_500_000, 1.08, 360_000, 0, 4_860_000]);
const itML = susunItemBulanan({ ...dasarOto, rekap: rekapM, gaji: gajiM, jamLembur: 8 });
cek("lembur masuk pengali: tidak dibayar per jam", [itML.lembur, itML.lemburOtomatis, itML.pengaliGaji], [0, 0, 1.1185]);
const itMP = susunItemBulanan({ ...dasarOto, rekap: rekapM, gaji: { ...gajiM, lemburMasukPengali: false }, jamLembur: 8 });
cek("lembur dipisah: pengali hanya dari hari masuk, lembur dibayar per jam", [itMP.pengaliGaji, itMP.lembur], [1.08, 8 * 21_635]);
const itYusuf = susunItemBulanan({ ...dasarOto, rekap: rekapM, gaji: { ...gajiM, batasPengali: 1 }, jamLembur: 8 });
cek("batas 1: tanpa tambahan dan tanpa lembur", [itYusuf.kotor, itYusuf.pengaliSebelumBatas], [4_500_000, 1.1185]);
const itMK = susunItemBulanan({ ...dasarOto, rekap: { ...rekapM, alpa: 4, masukLiburDisetujui: 1 }, gaji: gajiM, jamLembur: 0 });
cek("pengali < 1: jadi potongan, Minggu mengimbangi alpa", [itMK.pengaliGaji, itMK.potonganAlpa, itMK.totalTunjangan], [0.88, 540_000, 0]);
cek("orang biasa tidak terpengaruh hari Minggu", [susunItemBulanan({ ...dasarOto, rekap: rekapM }).totalTunjangan, susunItemBulanan({ ...dasarOto, rekap: rekapM }).pengaliGaji], [0, undefined]);
const jenisX: any[] = [
  { id: "mgu", nama: "Uang Minggu", satuan: "BULAN", urutan: 1, aktif: true },
  { id: "rjn", nama: "Uang Rajin", satuan: "BULAN", urutan: 2, aktif: true },
];
const gajiX: any = { gajiPokok: 4_200_000, tunjangan: { mgu: 168_000, rjn: 200_000 }, caraTunjangan: { mgu: "HARI_MINGGU", rjn: "RAJIN" } };
const itX = susunItemBulanan({ ...dasarOto, rekap: rekapM, gaji: gajiX, jenisTunjangan: jenisX });
cek("uang Minggu x hari masuk Minggu; uang rajin masuk bila layak", (itX.tunjangan || []).map((x) => x.total), [336_000, 200_000]);
const itX2 = susunItemBulanan({ ...dasarOto, rekap: { ...rekapM, izin: 1, masukLiburDisetujui: 0 }, gaji: gajiX, jenisTunjangan: jenisX });
cek("ada izin -> uang rajin nol; tanpa Minggu -> nol", (itX2.tunjangan || []).map((x) => x.total), [0, 0]);

console.log("\n== Izin setengah hari yang dipotong (Firda, 10 Des 2026) ==");
const rekapBersih = { ...rekap, alpa: 0, izin: 0, sakit: 0 };
const itS = susunItemBulanan({ ...dasarOto, rekap: rekapBersih, gaji: gajiX, jenisTunjangan: jenisX, lama: { izinSetengahHari: 3 } });
cek("3 kali = 1,5 hari dipotong", [itS.hariTidakDibayar, itS.potonganAlpa, itS.izinSetengahHari, itS.izinSetengahDihitung], [1.5, Math.round(1.5 * 168_000), 3, 3]);
cek("menggugurkan uang rajin", [itS.layakUangRajin, itS.penggugurUangRajin, (itS.tunjangan || [])[1].total], [false, ["izin setengah hari 3 kali"], 0]);
cek("tanpa isian: tidak ada potongan dan tetap layak", [susunItemBulanan({ ...dasarOto, rekap: rekapBersih, gaji: gajiX, jenisTunjangan: jenisX }).potonganAlpa, susunItemBulanan({ ...dasarOto, rekap: rekapBersih, gaji: gajiX, jenisTunjangan: jenisX }).layakUangRajin], [0, true]);
cek("diubah tetapi belum dihitung ulang -> diperingatkan", peringatanItem({ ...itS, izinSetengahHari: 1 }).some((x) => x.includes("Hitung ulang")), true);
cek("sudah dihitung -> tidak diperingatkan", peringatanItem(itS).some((x) => x.includes("Hitung ulang")), false);
cek("hitungAngka merapikan isian", hitungAngka({ ...itS, izinSetengahHari: undefined }).izinSetengahHari, 0);

console.log("\n== Gaji dibagi ke beberapa rekening/proyek (Reinaldo, 10 Des 2026) ==");
const bagi = (proyekNama: string, rekening: string, nominal: number) => ({ proyekId: proyekNama, proyekNama, rekening, nominal });
const baris1 = { bersih: 5_000_000, rekeningPembayar: "ALLEGRO BANDUNG", pembagianBayar: [bagi("JKT", "ALLEGRO JAKARTA", 3_000_000)] };
cek("sisa ke rekening utama", rincianBayar(baris1).map((b) => [b.rekening, b.nominal]), [["ALLEGRO JAKARTA", 3_000_000], ["ALLEGRO BANDUNG", 2_000_000]]);
cek("tanpa pembagian = seluruhnya rekening utama", rincianBayar({ bersih: 4_000_000, rekeningPembayar: "OCTO" }).map((b) => [b.rekening, b.nominal]), [["OCTO", 4_000_000]]);
cek("dibagi habis: tidak ada sisa", rincianBayar({ ...baris1, pembagianBayar: [bagi("A", "OCTO", 2_000_000), bagi("B", "ALPHA", 3_000_000)] }).length, 2);
cek("gaji turun setelah hitung ulang: bagian dipotong, total tetap = gaji", rincianBayar({ ...baris1, bersih: 2_500_000 }).map((b) => b.nominal), [2_500_000]);
cek("periksa: melebihi gaji ditolak", periksaPembagian([bagi("A", "OCTO", 6_000_000)], 5_000_000).length > 0, true);
cek("periksa: rekening kosong ditolak", periksaPembagian([bagi("A", "", 1_000)], 5_000_000).length > 0, true);
cek("periksa: nominal nol ditolak", periksaPembagian([bagi("A", "OCTO", 0)], 5_000_000).length > 0, true);
cek("periksa: sah", periksaPembagian([bagi("A", "OCTO", 5_000_000)], 5_000_000), []);
const dua = [baris1, { bersih: 1_000_000, rekeningPembayar: "ALLEGRO JAKARTA" }];
cek("jumlah per rekening", jumlahPerBagian(dua, "rekening"), { "ALLEGRO JAKARTA": 4_000_000, "ALLEGRO BANDUNG": 2_000_000 });
cek("jumlah per proyek", jumlahPerBagian(dua, "proyek"), { JKT: 3_000_000, "Tanpa proyek": 3_000_000 });
const itBagi = susunItemBulanan({ ...dasarOto, rekap: rekapBersih, gaji: gajiX, jenisTunjangan: jenisX, lama: { pembagianBayar: [bagi("JKT", "OCTO", 100)] } });
cek("hitung ulang mempertahankan pembagian", itBagi.pembagianBayar, [bagi("JKT", "OCTO", 100)]);
cek("pembagian melebihi gaji diperingatkan", peringatanItem({ ...itBagi, pembagianBayar: [bagi("JKT", "OCTO", itBagi.bersih + 1)] }).some((x) => x.includes("Dibagi ke")), true);

console.log("\n== Jawaban susulan Firda (10 Des 2026) ==");
cek("tarif lembur tanpa tarif tetap = gaji / 26 / 8", [tarifLemburStaf(4_500_000), tarifLemburStaf(0)], [21_635, 0]);
cek("tarif tetap tetap menang", susunItemBulanan({ ...dasarOto, gaji: { ...riwayat[1], tarifLemburTetap: 25_000 } as any }).tarifLembur, 25_000);
// Masuk Minggu tidak penuh: 2 jam = 2/8 hari di pengali.
const itJam = susunItemBulanan({ ...dasarOto, rekap: { ...rekapM, masukLiburDisetujui: 1, masukLiburHari: 0.25 }, gaji: gajiM, jamLembur: 0 });
cek("masuk Minggu 2 jam: (25 + 0,25) / 25 = 1,01", [itJam.pengaliGaji, itJam.hariMasukLiburPengali, itJam.hariMasukLibur], [1.01, 0.25, 1]);
cek("rekap lama tanpa jam: hari penuh", susunItemBulanan({ ...dasarOto, rekap: { ...rekapM, masukLiburDisetujui: 2 }, gaji: gajiM, jamLembur: 0 }).pengaliGaji, 1.08);
// Lupa absen pulang = alpa mulai gaji Desember 2026.
const rekapP = { ...rekapBersih, hadir: 25, tidakAbsenPulang: 2 };
const itPl = susunItemBulanan({ ...dasarOto, bulan: "2026-12", rekap: rekapP, gaji: gajiX, jenisTunjangan: jenisX });
cek("Desember: 2 hari tanpa pulang = 2 hari alpa", [itPl.tanpaPulangAlpa, itPl.hariTidakDibayar, itPl.potonganAlpa], [2, 2, 2 * 168_000]);
cek("  menggugurkan uang rajin", [itPl.layakUangRajin, (itPl.tunjangan || [])[1].total], [false, 0]);
cek("  diperingatkan dengan petunjuk", peringatanItem(itPl).some((x) => x.includes("dihitung alpa")), true);
cek("November: belum berlaku", susunItemBulanan({ ...dasarOto, bulan: "2026-11", rekap: rekapP, gaji: gajiX, jenisTunjangan: jenisX }).hariTidakDibayar, 0);
cek("hari libur tanpa pulang tidak dihitung alpa", susunItemBulanan({ ...dasarOto, bulan: "2026-12", rekap: { ...rekapP, tidakAbsenPulangLibur: 2 }, gaji: gajiX, jenisTunjangan: jenisX }).tanpaPulangAlpa, 0);
const jenisMakan: any[] = [{ id: "mkn", nama: "Uang makan", satuan: "HARI", urutan: 1, aktif: true }];
cek("uang makan per hari tidak dibayar untuk hari tanpa pulang", (susunItemBulanan({ ...dasarOto, bulan: "2026-12", rekap: rekapP, gaji: { gajiPokok: 4_200_000, tunjangan: { mkn: 20_000 } } as any, jenisTunjangan: jenisMakan }).tunjangan || [])[0].jumlahSatuan, 23);
// Masuk / keluar di tengah periode: gaji pokok proporsional.
const periodeUji = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-06", "2026-12-07"]; // 6 Des Minggu
cek("hari sebelum masuk dihitung, Minggu tidak", hariLuarMasaKerja(periodeUji, [], { joinDate: "2026-12-07" }), 3);
cek("hari sesudah keluar", hariLuarMasaKerja(periodeUji, [], { tanggalKeluar: "2026-12-02" }), 2);
cek("tanpa tanggal = 0", hariLuarMasaKerja(periodeUji, [], {}), 0);
const itKeluar = susunItemBulanan({ ...dasarOto, rekap: rekapBersih, gaji: gajiX, jenisTunjangan: jenisX, hariLuarMasaKerja: 10 });
cek("10 hari di luar masa kerja = dipotong 10 hari, uang rajin tetap", [itKeluar.hariTidakDibayar, itKeluar.potonganAlpa, itKeluar.layakUangRajin], [10, 10 * 168_000, true]);

console.log("\n== Uang sisa cuti (gaji Desember 2026) ==");
cek("tarif = gaji pokok / 26", [tarifUangSisaCuti(4_200_000), tarifUangSisaCuti(0)], [161_538, 0]);
cek("bulan lain tidak ada", barisUangSisaCuti("2026-11", 4_200_000, 5), null);
cek("0 hari tidak ada", barisUangSisaCuti("2026-12", 4_200_000, 0), null);
const itCuti = susunItemBulanan({ ...dasarOto, bulan: "2026-12", rekap: rekapBersih, gaji: gajiX, jenisTunjangan: [], hariSisaCuti: 5 });
const brsCuti = (itCuti.tunjangan || []).find((t) => t.jenisId === "__sisaCuti");
cek("Desember 5 hari = 807.690, masuk total tunjangan", [brsCuti?.total, brsCuti?.jumlahSatuan, itCuti.totalTunjangan], [807_690, 5, 807_690]);
cek("ikut kotor", itCuti.kotor, itCuti.gajiPokok + 807_690 + (itCuti.lembur || 0) + (itCuti.bonus || 0) + (itCuti.uangKerajinan || 0) + (itCuti.tambahanLain || 0));

console.log("\n== Insentif proyek & bonus manual (21 Des 2026) ==");
cek("rumus (18 - 5) x 100.000", hitungInsentifProyek(18, 5, 100_000), { jumlah: 18, pengurang: 5, tarif: 100_000, total: 1_300_000 });
cek("pengurang melebihi proyek = 0", hitungInsentifProyek(2, 5, 100_000).total, 0);
const itIns = hitungAngka({ ...itCuti, insentifProyekJumlah: 18, insentifProyekPengurang: 5, insentifProyekTarif: 100_000, bonusAdmin: 250_000, bonusPengerjaanGaji: 150_000 });
cek("ikut kotor", [itIns.insentifProyek, itIns.kotor], [1_300_000, itCuti.kotor + 1_300_000 + 250_000 + 150_000]);
cek("tarif kosong = bawaan 100.000", hitungAngka({ ...itCuti, insentifProyekJumlah: 3, insentifProyekTarif: undefined }).insentifProyek, 300_000);

console.log(`\n==== ${lolos} lolos, ${gagal} gagal ====`);
process.exit(gagal ? 1 : 0);
