/* =========================================================
   PENGATURAN FITUR — tab Allegro Project (11 Des 2026, Bang Syam)
   ---------------------------------------------------------
   Hak di aplikasi Allegro Project ditentukan peran (users.roleProyek) lewat
   peta IZIN di Allegro-Project/frontend/lib/roles.js. Tab ini hanya bisa
   MEMATIKAN hak dari bawaan itu, per peran atau per orang, tidak bisa
   menambah: rules 35 koleksi ap* masih memeriksa peran, jadi hak yang
   ditambah di layar akan ditolak saat disimpan.

   Yang dimatikan juga baru disembunyikan di layar Allegro Project (menu,
   tombol, halaman), belum ditolak rules. Sama seperti Hak akses EMS tahap 1.

   KATALOG di bawah adalah SALINAN IZIN di roles.js. uji/izin-proyek.ts
   membandingkannya dengan roles.js asli bila repo Allegro-Project ada di
   sebelah repo ini. Kalau roles.js berubah, perbarui katalog ini.

   Disimpan di pengaturanFitur/proyek sebagai daftar teks:
     matiPeran: ["po.lihat|PIC", ...]   — hak dimatikan untuk satu peran
     matiOrang: ["<uid>|po.lihat", ...]  — hak dimatikan untuk satu akun
   Bentuk daftar (bukan map) karena nama hak memuat titik.
========================================================= */

export const PERAN_PROYEK = [
  "DIREKSI",
  "HEAD_ADMIN",
  "PURCHASING",
  "ADMIN_PROYEK",
  "ADMIN_DATA",
  "PLANNER",
  "QS",
  "KOORDINATOR",
  "PIC",
  "STAF_LAPANGAN",
  "LOGISTIK",
  "KLIEN",
] as const;
export type PeranProyek = (typeof PERAN_PROYEK)[number];

export const LABEL_PERAN_PROYEK: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  DIREKSI: "Direksi",
  HEAD_ADMIN: "Head Admin",
  PURCHASING: "Purchasing",
  ADMIN_PROYEK: "Admin Proyek",
  ADMIN_DATA: "Admin Data/Finance",
  PLANNER: "Planner",
  QS: "Estimator / QS",
  KOORDINATOR: "Koordinator",
  PIC: "PIC / Mandor",
  STAF_LAPANGAN: "Staf Lapangan",
  LOGISTIK: "Logistik",
  KLIEN: "Klien",
  PENDING: "Menunggu akses",
};

const SEMUA: PeranProyek[] = ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA", "PLANNER", "QS", "KOORDINATOR", "PIC", "STAF_LAPANGAN", "LOGISTIK"];
const ATASAN: PeranProyek[] = ["DIREKSI", "HEAD_ADMIN"];
const HARGA_RAB: PeranProyek[] = ["DIREKSI", "HEAD_ADMIN", "QS"];
const GUDANG: PeranProyek[] = ["HEAD_ADMIN", "LOGISTIK", "ADMIN_PROYEK", "PURCHASING"];

export interface HakProyek {
  izin: string;
  label: string;
  /** Peran bawaan (SUPER_ADMIN selalu boleh, tidak dicantumkan). */
  peran: PeranProyek[];
}
export interface KelompokHak {
  id: string;
  judul: string;
  hak: HakProyek[];
}

const h = (izin: string, label: string, peran: PeranProyek[]): HakProyek => ({ izin, label, peran });

export const KATALOG_IZIN_PROYEK: KelompokHak[] = [
  {
    id: "master",
    judul: "Proyek & master data",
    hak: [
      h("proyek.lihat", "Lihat proyek", SEMUA),
      h("proyek.tulis", "Tambah/ubah proyek", ATASAN),
      h("toko.lihat", "Lihat toko", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA", "PLANNER"]),
      h("toko.tulis", "Tambah/ubah toko", ["HEAD_ADMIN", "PURCHASING"]),
      h("toko.sahkan", "Sahkan toko", ATASAN),
      h("katalog.lihat", "Lihat katalog barang", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "PLANNER", "QS", "PIC"]),
      h("katalog.tulis", "Ubah katalog barang", ["HEAD_ADMIN", "PLANNER", "PURCHASING"]),
    ],
  },
  {
    id: "rab",
    judul: "RAB",
    hak: [
      h("rab.lihat", "Lihat RAB", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "QS", "PLANNER"]),
      h("rab.harga", "Lihat angka/harga RAB", HARGA_RAB),
      h("rab.import", "Upload Excel RAB", ["HEAD_ADMIN", "QS", "PLANNER"]),
      h("rab.ganti.setujui", "Setujui section baru / upload pengganti", ["DIREKSI", "HEAD_ADMIN"]),
      h("rab.tagih.ajukan", "Ajukan section tidak ditagih", ["HEAD_ADMIN", "PLANNER"]),
      h("rab.tagih.setujui", "Setujui section tidak ditagih", ["DIREKSI", "HEAD_ADMIN"]),
      h("rab.revisi", "Ajukan revisi RAB", ["DIREKSI", "HEAD_ADMIN"]),
      h("rab.setujui", "Setujui RAB", ["DIREKSI"]),
      h("rab.kedua.lihat", "Lihat RAB kedua", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "PLANNER", "QS"]),
      h("rab.kedua.ajukan", "Ajukan RAB kedua", ["HEAD_ADMIN", "ADMIN_PROYEK", "PLANNER"]),
      h("rab.kedua.setujui", "Setujui RAB kedua", ["DIREKSI"]),
    ],
  },
  {
    id: "prospek",
    judul: "Pra-kontrak",
    hak: [
      h("prospek.lihat", "Lihat prospek", HARGA_RAB),
      h("prospek.tulis", "Tambah/ubah prospek", ["DIREKSI", "HEAD_ADMIN", "QS"]),
      h("prospek.batal", "Batalkan prospek", ATASAN),
      h("penawaran.terbitkan", "Terbitkan penawaran", ATASAN),
      h("prospek.sahkan", "Sahkan prospek jadi proyek", ["DIREKSI"]),
    ],
  },
  {
    id: "pengadaan",
    judul: "Permintaan barang & PO",
    hak: [
      h("pb.lihat", "Lihat permintaan barang (PB)", SEMUA),
      h("pb.ajukan", "Ajukan PB", ["HEAD_ADMIN", "PLANNER", "PIC", "KOORDINATOR"]),
      h("pb.verifikasi", "Verifikasi PB", ["HEAD_ADMIN", "PLANNER"]),
      h("pb.foto.minta", "Minta foto barang PB", ["HEAD_ADMIN", "PURCHASING"]),
      h("pb.foto.penuhi", "Lampirkan foto barang PB", ["HEAD_ADMIN", "PLANNER"]),
      h("po.lihat", "Lihat PO", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA", "PLANNER", "KOORDINATOR"]),
      h("po.tulis", "Buat/ubah PO", ["HEAD_ADMIN", "PURCHASING"]),
      h("po.approve", "Setujui PO", ATASAN),
      h("po.nota", "Lampirkan nota PO", ["HEAD_ADMIN", "PURCHASING"]),
      h("po.terima", "Catat penerimaan barang", ["HEAD_ADMIN", "PURCHASING", "KOORDINATOR"]),
    ],
  },
  {
    id: "uang",
    judul: "Keuangan",
    hak: [
      h("hutang.lihat", "Lihat hutang", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("hutang.tulis", "Catat hutang", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
      h("klaim.lihat", "Lihat klaim talangan", SEMUA),
      h("klaim.ajukan", "Ajukan klaim talangan", SEMUA),
      h("klaim.periksa", "Periksa klaim", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
      h("transport.lihat", "Lihat uang transport", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA", "QS", "PLANNER"]),
      h("transport.catat", "Catat uang transport", ["HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("transport.pengecualian", "Pengecualian transport", ATASAN),
      h("kasbon.lihat", "Lihat kasbon pekerja", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("kasbon.catat", "Catat kasbon pekerja", ["HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("kasbon.verifikasi", "Verifikasi kasbon", ATASAN),
      h("kasbon.coret", "Coret kasbon", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("lama.lihat", "Lihat pengeluaran lama", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("lama.catat", "Input pengeluaran lama", ["HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("borongan.lihat", "Lihat SPK & opname borongan", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA", "QS"]),
      h("spk.kelola", "Buat & ubah SPK borongan", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
      h("spk.setujui", "Setujui SPK borongan", ["DIREKSI"]),
      h("spk.retensi", "Tentukan retensi borongan", ["DIREKSI"]),
      h("opname.catat", "Catat opname borongan", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
      h("transfer.lihat", "Lihat pengajuan transfer", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("transfer.ajukan", "Ajukan transfer", ["HEAD_ADMIN", "PURCHASING", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("transfer.approve", "Setujui transfer", ATASAN),
      h("transfer.bayar", "Tandai transfer dibayar", ["HEAD_ADMIN", "ADMIN_DATA"]),
      h("rekening.lihat", "Lihat rekening perusahaan", ["DIREKSI", "HEAD_ADMIN", "ADMIN_DATA"]),
      h("rekening.kelola", "Kelola rekening perusahaan", ["HEAD_ADMIN", "ADMIN_DATA"]),
      h("mutasi.lihat", "Lihat mutasi bank", ["DIREKSI", "HEAD_ADMIN", "ADMIN_DATA"]),
      h("mutasi.import", "Impor mutasi bank", ["HEAD_ADMIN", "ADMIN_DATA"]),
      h("pajak.lihat", "Lihat pajak", ["DIREKSI", "HEAD_ADMIN", "PURCHASING", "ADMIN_DATA"]),
      h("pajak.tulis", "Catat pajak", ["HEAD_ADMIN", "PURCHASING"]),
      h("gaji.lihat", "Lihat gaji lapangan", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("gaji.ajukan", "Ajukan gaji lapangan", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
    ],
  },
  {
    id: "lapangan",
    judul: "Lapangan & laporan",
    hak: [
      h("laporan.lihat", "Lihat laporan (anggaran vs realisasi)", HARGA_RAB),
      h("qc.lihat", "Lihat QC", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "ADMIN_DATA"]),
      h("mutu.lihat", "Lihat mutu", SEMUA),
      h("mutu.tulis", "Catat mutu", ["HEAD_ADMIN", "PIC", "KOORDINATOR", "STAF_LAPANGAN", "QS"]),
      h("temuan.lihat", "Lihat temuan", SEMUA),
      h("temuan.tulis", "Catat temuan", ["HEAD_ADMIN", "PIC", "KOORDINATOR", "STAF_LAPANGAN", "QS"]),
      h("temuan.verifikasi", "Verifikasi temuan", ["DIREKSI", "HEAD_ADMIN", "QS", "KOORDINATOR"]),
      h("bast.lihat", "Lihat BAST", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "QS", "PLANNER", "KOORDINATOR", "PIC"]),
      h("bast.tulis", "Buat BAST", ["HEAD_ADMIN", "ADMIN_PROYEK", "QS", "KOORDINATOR"]),
      h("bast.tandatangan", "Tanda tangan BAST", ["DIREKSI", "HEAD_ADMIN", "KOORDINATOR", "PIC"]),
      h("harian.lihat", "Lihat laporan harian", SEMUA),
      h("harian.tulis", "Tulis laporan harian", ["HEAD_ADMIN", "ADMIN_PROYEK", "PIC", "KOORDINATOR", "STAF_LAPANGAN"]),
      h("harian.terbit", "Terbitkan laporan harian", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK", "KOORDINATOR"]),
      h("tur.lihat", "Lihat tur 360°", SEMUA),
      h("tur.tulis", "Unggah tur 360°", ["HEAD_ADMIN", "ADMIN_PROYEK", "KOORDINATOR"]),
      h("portal.lihat", "Buka portal klien", [...SEMUA, "KLIEN"]),
      h("foto.arsip.lihat", "Lihat arsip foto", ["DIREKSI", "HEAD_ADMIN", "ADMIN_PROYEK"]),
      h("foto.arsip.kelola", "Kelola arsip foto", ["HEAD_ADMIN", "ADMIN_PROYEK"]),
    ],
  },
  {
    id: "aset",
    judul: "Aset & alat",
    hak: [
      h("aset.lihat", "Lihat aset", SEMUA),
      h("aset.tulis", "Tambah/ubah aset", GUDANG),
      h("aset.lokasi", "Kelola lokasi gudang", ["HEAD_ADMIN", "LOGISTIK"]),
      h("aset.nilai", "Lihat nilai aset", ["DIREKSI", "HEAD_ADMIN", "ADMIN_DATA", "LOGISTIK"]),
      h("aset.pinjam.ajukan", "Ajukan pinjam alat", ["HEAD_ADMIN", "ADMIN_PROYEK", "PIC", "KOORDINATOR", "STAF_LAPANGAN", "LOGISTIK"]),
      h("aset.mengetahui", "Mengetahui peminjaman", ["DIREKSI", "HEAD_ADMIN", "KOORDINATOR", "ADMIN_PROYEK"]),
      h("aset.serahkan", "Serahkan alat", GUDANG),
    ],
  },
  {
    id: "sistem",
    judul: "Sistem",
    hak: [
      h("pengguna.kelola", "Kelola pengguna & peran", ["HEAD_ADMIN"]),
      h("audit.lihat", "Lihat log audit", ATASAN),
      h("pengaturan.kelola", "Kebijakan uang", ATASAN),
      h("pengaturan.limpahkan", "Limpahkan persetujuan Direksi", ["DIREKSI"]),
      h("libur.kelola", "Kelola tanggal merah", ["HEAD_ADMIN", "ADMIN_DATA"]),
      h("libur.lihat", "Lihat tanggal merah", ["DIREKSI", "HEAD_ADMIN", "ADMIN_DATA", "PURCHASING", "PLANNER"]),
      h("update.lihat", "Catatan update", ATASAN),
    ],
  },
];

export const SEMUA_HAK: HakProyek[] = KATALOG_IZIN_PROYEK.flatMap((k) => k.hak);

/** Sama dengan batas di rules (pengaturanProyekSah). */
export const BATAS_MATI_PERAN = 1000;
export const BATAS_MATI_ORANG = 2000;

export interface PengaturanProyek {
  /** "izin|PERAN" */
  matiPeran: string[];
  /** "uid|izin" */
  matiOrang: string[];
}

export const PENGATURAN_PROYEK_BAWAAN: PengaturanProyek = { matiPeran: [], matiOrang: [] };

export const kunciPeran = (izin: string, peran: string) => `${izin}|${peran}`;
export const kunciOrang = (uid: string, izin: string) => `${uid}|${izin}`;

function daftarTeks(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : [];
}

/** Hanya hak bawaan yang bisa dimatikan; isian lain dibuang. Hasilnya terurut. */
export function normalPengaturanProyek(x: unknown): PengaturanProyek {
  const d = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const sah = new Set(SEMUA_HAK.flatMap((hk) => hk.peran.map((p) => kunciPeran(hk.izin, p))));
  const izinAda = new Set(SEMUA_HAK.map((hk) => hk.izin));
  const matiPeran = [...new Set(daftarTeks(d.matiPeran))].filter((k) => sah.has(k)).sort();
  const matiOrang = [...new Set(daftarTeks(d.matiOrang))]
    .filter((k) => {
      const i = k.indexOf("|");
      return i > 0 && izinAda.has(k.slice(i + 1));
    })
    .sort();
  return { matiPeran, matiOrang };
}

/** Hak sebuah peran setelah pengaturan peran (belum termasuk pengecualian orang). */
export function hakPeranAktif(p: PengaturanProyek, hak: HakProyek, peran: string): boolean {
  return hak.peran.includes(peran as PeranProyek) && !p.matiPeran.includes(kunciPeran(hak.izin, peran));
}

export function aturHakPeran(p: PengaturanProyek, izin: string, peran: string, nyala: boolean): PengaturanProyek {
  const k = kunciPeran(izin, peran);
  const s = new Set(p.matiPeran);
  if (nyala) s.delete(k);
  else s.add(k);
  return { ...p, matiPeran: [...s].sort() };
}

/** Semua hak bawaan dalam satu kelompok dinyalakan/dimatikan untuk semua peran. */
export function aturKelompokPeran(p: PengaturanProyek, kelompok: KelompokHak, nyala: boolean): PengaturanProyek {
  return kelompok.hak.reduce((acc, hk) => hk.peran.reduce((a, pr) => aturHakPeran(a, hk.izin, pr, nyala), acc), p);
}

export function hakOrangMati(p: PengaturanProyek, uid: string, izin: string): boolean {
  return p.matiOrang.includes(kunciOrang(uid, izin));
}

export function aturHakOrang(p: PengaturanProyek, uid: string, izin: string, nyala: boolean): PengaturanProyek {
  const k = kunciOrang(uid, izin);
  const s = new Set(p.matiOrang);
  if (nyala) s.delete(k);
  else s.add(k);
  return { ...p, matiOrang: [...s].sort() };
}

/** Uid yang punya pengecualian. */
export function orangBerpengecualian(p: PengaturanProyek): string[] {
  return [...new Set(p.matiOrang.map((k) => k.slice(0, k.indexOf("|"))))];
}

const labelHak = (izin: string) => SEMUA_HAK.find((x) => x.izin === izin)?.label || izin;

/** Ringkasan perubahan untuk log. `namaUid` mengubah uid jadi nama bila diketahui. */
export function ringkasPerubahanProyek(
  lama: PengaturanProyek,
  baru: PengaturanProyek,
  namaUid: (uid: string) => string = (u) => u
): string {
  const bagian: string[] = [];
  const beda = (a: string[], b: string[]) => b.filter((x) => !a.includes(x));
  const peranTeks = (k: string) => {
    const [izin, peran] = k.split("|");
    return `${labelHak(izin)} (${LABEL_PERAN_PROYEK[peran] || peran})`;
  };
  const orangTeks = (k: string) => {
    const i = k.indexOf("|");
    return `${labelHak(k.slice(i + 1))} untuk ${namaUid(k.slice(0, i))}`;
  };
  const mati = beda(lama.matiPeran, baru.matiPeran);
  const hidup = beda(baru.matiPeran, lama.matiPeran);
  const matiO = beda(lama.matiOrang, baru.matiOrang);
  const hidupO = beda(baru.matiOrang, lama.matiOrang);
  if (mati.length) bagian.push(`Dimatikan: ${mati.map(peranTeks).join(", ")}`);
  if (hidup.length) bagian.push(`Dihidupkan lagi: ${hidup.map(peranTeks).join(", ")}`);
  if (matiO.length) bagian.push(`Dimatikan per orang: ${matiO.map(orangTeks).join(", ")}`);
  if (hidupO.length) bagian.push(`Dihidupkan lagi per orang: ${hidupO.map(orangTeks).join(", ")}`);
  const teks = bagian.join(" · ") || "Tidak ada perubahan";
  // Log dibaca manusia; daftar panjang dipotong supaya tetap muat.
  return teks.length > 1500 ? teks.slice(0, 1500) + " …" : teks;
}

/** Rincian per butir untuk log (satu hak per baris, tidak dipotong). */
export function rincianPerubahanProyek(
  lama: PengaturanProyek,
  baru: PengaturanProyek,
  namaUid: (uid: string) => string = (u) => u
): string[] {
  const beda = (a: string[], b: string[]) => b.filter((x) => !a.includes(x));
  const peranTeks = (k: string) => {
    const [izin, peran] = k.split("|");
    return `${labelHak(izin)} — peran ${LABEL_PERAN_PROYEK[peran] || peran}`;
  };
  const orangTeks = (k: string) => {
    const i = k.indexOf("|");
    return `${labelHak(k.slice(i + 1))} — akun ${namaUid(k.slice(0, i))}`;
  };
  return [
    ...beda(lama.matiPeran, baru.matiPeran).map((k) => `Dimatikan: ${peranTeks(k)}`),
    ...beda(baru.matiPeran, lama.matiPeran).map((k) => `Dihidupkan lagi: ${peranTeks(k)}`),
    ...beda(lama.matiOrang, baru.matiOrang).map((k) => `Dimatikan: ${orangTeks(k)}`),
    ...beda(baru.matiOrang, lama.matiOrang).map((k) => `Dihidupkan lagi: ${orangTeks(k)}`),
  ];
}

export function pengaturanProyekSama(a: PengaturanProyek, b: PengaturanProyek): boolean {
  return JSON.stringify(normalPengaturanProyek(a)) === JSON.stringify(normalPengaturanProyek(b));
}
