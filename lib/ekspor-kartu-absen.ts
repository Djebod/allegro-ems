"use client";

import { ambilLogo, unduh } from "@/lib/ekspor-rekap";
import { namaBulan } from "@/lib/rekap-kantor";
import type { KartuAbsen } from "@/lib/kartu-absen";

/*
 * Excel absensi per karyawan: satu lembar per orang, bentuknya mengikuti
 * lembar "Attendance Info" mesin fingerprint lama yang dipakai client
 * mengecek absen (30 Nov 2026). ExcelJS dimuat hanya saat tombol ditekan.
 */

const TEAL = "FF19404F";
const ABU = "FFECEBE7";
const MERAH = "FFB3261E";
const JINGGA = "FFC2570C";
const GARIS = "FF8A8A8A";

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tglPendek = (t: string) => `${Number(t.slice(8))} ${BLN[Number(t.slice(5, 7)) - 1]}`;

const RINGKAS: { judul: string; ambil: (k: KartuAbsen) => number }[] = [
  { judul: "Hari kerja", ambil: (k) => k.ringkas.hariKerja },
  { judul: "Hadir (hari)", ambil: (k) => k.ringkas.hadir },
  { judul: "Alpa (hari)", ambil: (k) => k.ringkas.alpa },
  { judul: "Cuti (hari)", ambil: (k) => k.ringkas.cuti },
  { judul: "Sakit (hari)", ambil: (k) => k.ringkas.sakit },
  { judul: "Izin (hari)", ambil: (k) => k.ringkas.izin },
  { judul: "Dinas (hari)", ambil: (k) => k.ringkas.dinas },
  { judul: "Lembur (jam)", ambil: (k) => k.ringkas.lemburJam },
  { judul: "Telat (kali)", ambil: (k) => k.ringkas.telatKali },
  { judul: "Telat (menit)", ambil: (k) => k.ringkas.telatMenit },
  { judul: "Plg cepat (kali)", ambil: (k) => k.ringkas.pulangCepatKali },
  { judul: "Plg cepat (menit)", ambil: (k) => k.ringkas.pulangCepatMenit },
];

const HARIAN = [
  "Tgl", "Hari", "Masuk", "Istirahat", "Selesai istirahat", "Pulang",
  "Lembur mulai", "Lembur selesai", "Telat (menit)", "Plg cepat (menit)", "Jam kerja", "Lokasi absen", "Keterangan",
];
const LEBAR = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 30, 36];
const N = HARIAN.length;
const KOL_LOKASI = N - 1;

/** Nama lembar Excel: maksimal 31 huruf, tanpa \ / ? * [ ] :, dan tidak boleh kembar. */
export function namaLembar(nama: string, kode: string, terpakai: Set<string>): string {
  const bersih = nama.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim() || kode;
  let calon = bersih.slice(0, 31);
  if (terpakai.has(calon.toLowerCase())) {
    const ekor = ` (${kode})`.replace(/[\\/?*[\]:]/g, "");
    calon = `${bersih.slice(0, Math.max(1, 31 - ekor.length))}${ekor}`.slice(0, 31);
  }
  for (let i = 2; terpakai.has(calon.toLowerCase()); i++) calon = `${bersih.slice(0, 27)} ${i}`;
  terpakai.add(calon.toLowerCase());
  return calon;
}

export function namaBerkasKartu(bulan: string, satu?: { employeeId: string; nama: string }) {
  if (!satu) return `Absensi-per-karyawan-${bulan}.xlsx`;
  const nama = satu.nama.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `Absensi-${bulan}-${satu.employeeId}${nama ? `-${nama}` : ""}.xlsx`;
}

export async function eksporKartuAbsenExcel(opsi: { kartu: KartuAbsen[]; dibuatOleh: string; namaBerkas: string }) {
  if (!opsi.kartu.length) throw new Error("Tidak ada karyawan untuk diekspor.");
  const ExcelJS = (await import("exceljs")).default;
  type Sel = import("exceljs").Cell;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Allegro Global Construction";
  wb.created = new Date();
  const logo = await ambilLogo();
  const idLogo = logo ? wb.addImage({ buffer: logo, extension: "png" }) : null;
  const dicetak = `Dicetak ${new Date().toLocaleString("id-ID")} oleh ${opsi.dibuatOleh}`;
  const terpakai = new Set<string>();

  const bingkai = (sel: Sel) => {
    const g = { style: "thin" as const, color: { argb: GARIS } };
    sel.border = { top: g, left: g, bottom: g, right: g };
  };
  const kepala = (sel: Sel) => {
    sel.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL } };
    sel.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    bingkai(sel);
  };

  for (const k of opsi.kartu) {
    const ws = wb.addWorksheet(namaLembar(k.nama, k.employeeId, terpakai), {
      views: [{ state: "frozen", ySplit: 12 }],
      pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
    });
    // Tanpa "header": ExcelJS menulisnya ke baris 1 dan merusak kop.
    ws.columns = LEBAR.map((width) => ({ width }));

    /* ---- kop ---- */
    if (idLogo !== null) ws.addImage(idLogo, { tl: { col: 0.15, row: 0.15 }, ext: { width: 40, height: 52 } });
    const tulisKop = (baris: number, isi: string, font: Partial<import("exceljs").Font>) => {
      ws.mergeCells(baris, 2, baris, N);
      ws.getCell(baris, 2).value = isi;
      ws.getCell(baris, 2).font = font;
    };
    tulisKop(1, "PT ALLEGRO GLOBAL CONSTRUCTION", { size: 14, bold: true, color: { argb: TEAL } });
    tulisKop(2, `Absensi Karyawan · Gaji ${namaBulan(k.bulan)}`, { size: 11, bold: true });
    tulisKop(3, dicetak, { size: 8, italic: true, color: { argb: "FF61727A" } });
    ws.getRow(1).height = 20;
    ws.getRow(4).height = 6;

    /* ---- identitas: Divisi | Nama, lalu Periode | Kode ---- */
    const identitas = (baris: number, l1: string, v1: string, l2: string, v2: string) => {
      ws.mergeCells(baris, 1, baris, 2);
      ws.mergeCells(baris, 3, baris, 7);
      ws.mergeCells(baris, 8, baris, 9);
      ws.mergeCells(baris, 10, baris, N);
      [
        [1, l1, true],
        [3, v1, false],
        [8, l2, true],
        [10, v2, false],
      ].forEach(([kol, isi, tebal]) => {
        const sel = ws.getCell(baris, kol as number);
        sel.value = isi as string;
        sel.font = { size: 10, bold: tebal as boolean };
        sel.alignment = { vertical: "middle", horizontal: tebal ? "left" : "center" };
        if (tebal) sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ABU } };
      });
      for (let c = 1; c <= N; c++) bingkai(ws.getCell(baris, c));
      ws.getRow(baris).height = 18;
    };
    identitas(5, "Divisi", k.divisi || "-", "Nama", k.nama);
    identitas(6, "Periode", k.periode, "Kode", k.employeeId);
    ws.getRow(7).height = 6;

    /* ---- ringkasan satu baris ---- */
    RINGKAS.forEach((r, i) => {
      const atas = ws.getCell(8, i + 1);
      atas.value = r.judul;
      kepala(atas);
      const bawah = ws.getCell(9, i + 1);
      const nilai = r.ambil(k);
      bawah.value = nilai;
      bawah.font = { size: 11, bold: true, color: { argb: nilai > 0 && /Alpa|Telat|cepat/.test(r.judul) ? MERAH : "FF1B2B33" } };
      bawah.alignment = { horizontal: "center", vertical: "middle" };
      bingkai(bawah);
    });
    ws.getRow(8).height = 28;
    ws.getRow(9).height = 20;
    ws.getRow(10).height = 6;

    /* ---- rincian harian ---- */
    ws.mergeCells(11, 1, 11, N);
    ws.getCell(11, 1).value = "Rincian Harian";
    kepala(ws.getCell(11, 1));
    HARIAN.forEach((j, i) => {
      ws.getCell(12, i + 1).value = j;
      kepala(ws.getCell(12, i + 1));
    });
    ws.getRow(12).height = 28;

    k.harian.forEach((h) => {
      const row = ws.addRow([
        tglPendek(h.tanggal),
        h.hari,
        h.masuk,
        h.istirahat,
        h.selesaiIstirahat,
        h.pulang,
        h.lemburMulai,
        h.lemburSelesai,
        h.telatMenit || "",
        h.pulangCepatMenit || "",
        h.jamKerja || "",
        h.lokasi,
        h.keterangan,
      ]);
      row.eachCell({ includeEmpty: true }, (sel, kol) => {
        if (kol > N) return;
        const teks = kol >= KOL_LOKASI;
        sel.font = { size: 9, bold: h.merah, color: { argb: h.merah ? MERAH : "FF1B2B33" } };
        sel.alignment = { vertical: "middle", horizontal: kol === 2 || teks ? "left" : "center", wrapText: teks };
        bingkai(sel);
      });
      if (!h.merah && h.lokasi.includes("Luar jangkauan")) {
        row.getCell(KOL_LOKASI).font = { size: 9, bold: true, color: { argb: JINGGA } };
      }
      // Seperti lembar mesin lama: jam masuk yang telat dan jam pulang yang
      // terlalu cepat diberi warna supaya langsung terlihat.
      if (h.telatMenit > 0) {
        row.getCell(3).font = { size: 9, bold: true, color: { argb: JINGGA } };
        row.getCell(9).font = { size: 9, bold: true, color: { argb: JINGGA } };
      }
      if (h.pulangCepatMenit > 0) {
        row.getCell(6).font = { size: 9, bold: true, color: { argb: JINGGA } };
        row.getCell(10).font = { size: 9, bold: true, color: { argb: JINGGA } };
      }
      row.getCell(11).numFmt = "0.00";
    });

    const total = ws.addRow(["", "JUMLAH", "", "", "", "", "", "", k.ringkas.telatMenit, k.ringkas.pulangCepatMenit, k.ringkas.jamKerja, "", ""]);
    total.eachCell({ includeEmpty: true }, (sel, kol) => {
      if (kol > N) return;
      sel.font = { size: 9, bold: true };
      sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ABU } };
      sel.alignment = { horizontal: kol === 2 ? "left" : "center" };
      bingkai(sel);
    });
    total.getCell(11).numFmt = "0.00";

    const catatan = total.number + 2;
    ws.mergeCells(catatan, 1, catatan, N);
    ws.getCell(catatan, 1).value =
      "Jam yang tampil adalah jam sesudah koreksi (bila ada). Telat dihitung sesudah toleransi jadwal masuk. Lembur mulai/selesai = pengajuan lembur yang sudah disetujui. Lokasi absen = kantor atau proyek terdekat saat absen; tanda panah berarti berpindah tempat di hari itu. Baris merah = hari libur atau alpa.";
    ws.getCell(catatan, 1).font = { size: 8, italic: true, color: { argb: "FF61727A" } };
    ws.getCell(catatan, 1).alignment = { wrapText: true, vertical: "top" };
    ws.getRow(catatan).height = 36;
  }

  const isi = await wb.xlsx.writeBuffer();
  unduh(new Blob([isi], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), opsi.namaBerkas);
}
