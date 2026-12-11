"use client";

/* Unduh riwayat Pengaturan fitur sebagai Excel (11 Des 2026): satu baris
   per butir perubahan, supaya bisa disaring di Excel per orang/kolom/hak.
   Kop ditulis sendiri; ws.columns hanya key & width (CLAUDE.md 5.4). */

const TEAL = "FF19404F";

export interface BarisLogEkspor {
  pengaturanId: string;
  ringkasan: string;
  rincian?: string[];
  olehNama: string;
  olehEmail: string;
  waktuTeks: string;
  tanggal: string;
}

export async function ekspor(baris: BarisLogEkspor[], namaTab: Record<string, string>, aplikasi: string) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Allegro Global Construction";
  wb.created = new Date();
  const ws = wb.addWorksheet("Riwayat", { views: [{ state: "frozen", ySplit: 4 }] });

  const KOLOM = [
    { judul: "Waktu (WIB)", key: "waktu", width: 20 },
    { judul: "Diubah oleh", key: "nama", width: 24 },
    { judul: "Email", key: "email", width: 30 },
    { judul: "Tab", key: "tab", width: 16 },
    { judul: "Perubahan", key: "isi", width: 80 },
  ];
  ws.columns = KOLOM.map(({ key, width }) => ({ key, width }));

  ws.mergeCells(1, 1, 1, KOLOM.length);
  ws.getCell(1, 1).value = `PT ALLEGRO GLOBAL CONSTRUCTION — Log Pengaturan Fitur ${aplikasi.replace("-", " ")}`;
  ws.getCell(1, 1).font = { size: 14, bold: true, color: { argb: TEAL } };
  ws.mergeCells(2, 1, 2, KOLOM.length);
  ws.getCell(2, 1).value = `Diunduh ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} · ${baris.length} perubahan`;
  ws.getCell(2, 1).font = { size: 9, italic: true };

  const kepala = ws.getRow(4);
  KOLOM.forEach((k, i) => {
    const sel = kepala.getCell(i + 1);
    sel.value = k.judul;
    sel.font = { bold: true, color: { argb: "FFFFFFFF" } };
    sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL } };
  });

  baris.forEach((r) => {
    const butir = r.rincian?.length ? r.rincian : [r.ringkasan];
    butir.forEach((isi) => {
      const row = ws.addRow({
        waktu: r.waktuTeks,
        nama: r.olehNama,
        email: r.olehEmail,
        tab: namaTab[r.pengaturanId] || r.pengaturanId,
        isi,
      });
      row.getCell(5).alignment = { wrapText: true, vertical: "top" };
    });
  });
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: KOLOM.length } };

  const isi = await wb.xlsx.writeBuffer();
  const berkas = new Blob([isi], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const tautan = document.createElement("a");
  tautan.href = URL.createObjectURL(berkas);
  const hari = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  tautan.download = `Log-Pengaturan-${aplikasi}-${hari}.xlsx`;
  tautan.click();
  URL.revokeObjectURL(tautan.href);
}
