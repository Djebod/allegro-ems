/* =========================================================
   PENGATURAN FITUR — tab Karyawan (11 Des 2026, permintaan Bang Syam)
   ---------------------------------------------------------
   Admin/Finance menentukan kolom data mana yang boleh DIAJUKAN karyawan
   sendiri (Beranda → Data pribadi), dan bisa menambah kolom tambahan
   (golongan darah, ukuran seragam, dan sebagainya).

   "Boleh" tetap berarti boleh mengajukan: perubahan masuk
   ajuanDataKaryawan dan baru berlaku setelah disetujui Finance (5 Des 2026).

   Disimpan di satu dokumen `pengaturanFitur/karyawan` supaya rules cukup
   membaca satu dokumen. Tanpa dokumen itu berlaku BAWAAN, yang sama persis
   dengan aturan sebelum fitur ini ada.

   DAFTAR KANDIDAT dan BAWAAN di sini HARUS sama dengan fungsi
   kandidatAjuan() dan fieldDataPribadi() di firestore.rules.
   Berkas ini murni (tanpa Firestore) supaya bisa diuji.
========================================================= */

export type JenisIsian = "teks" | "tel" | "alamat" | "foto" | "tanggal" | "jk" | "ptkp" | "angka" | "rekening";

export interface KolomBawaan {
  /** Penanda kolom di layar. */
  kunci: string;
  label: string;
  /** Kolom Firestore yang ikut terbuka/terkunci bersama. */
  field: string[];
  jenis: JenisIsian;
}

export interface KelompokKolom {
  id: string;
  judul: string;
  kolom: KolomBawaan[];
}

export const KELOMPOK_KOLOM_KARYAWAN: KelompokKolom[] = [
  {
    id: "pribadi",
    judul: "Data pribadi",
    kolom: [
      { kunci: "nickname", label: "Nama panggilan", field: ["nickname"], jenis: "teks" },
      { kunci: "phone", label: "Nomor HP", field: ["phone"], jenis: "tel" },
      // Id Cloudinary ikut, supaya foto lama bisa dibersihkan belakangan.
      { kunci: "foto", label: "Foto profil", field: ["profilePhotoUrl", "profilePublicId"], jenis: "foto" },
      { kunci: "tanggalLahir", label: "Tanggal lahir", field: ["tanggalLahir"], jenis: "tanggal" },
      { kunci: "jenisKelamin", label: "Jenis kelamin", field: ["jenisKelamin"], jenis: "jk" },
    ],
  },
  {
    id: "alamat",
    judul: "Alamat",
    kolom: [{ kunci: "address", label: "Alamat", field: ["address"], jenis: "alamat" }],
  },
  {
    id: "rekening",
    judul: "Rekening gaji",
    kolom: [
      // Satu kesatuan: rekening harus lengkap ketiganya, dan waktu
      // perubahannya dicatat untuk dicocokkan HR sebelum transfer pertama.
      {
        kunci: "rekening",
        label: "Rekening penerima gaji (bank, nomor, atas nama)",
        field: ["bankName", "bankAccountNumber", "bankAccountName", "rekeningDiubahSendiriPada"],
        jenis: "rekening",
      },
    ],
  },
  {
    id: "administrasi",
    judul: "Administrasi",
    kolom: [
      { kunci: "npwp", label: "NPWP", field: ["npwp"], jenis: "angka" },
      { kunci: "bpjsKesehatan", label: "No. BPJS Kesehatan", field: ["bpjsKesehatan"], jenis: "angka" },
      { kunci: "bpjsKetenagakerjaan", label: "No. BPJS Ketenagakerjaan", field: ["bpjsKetenagakerjaan"], jenis: "angka" },
      { kunci: "statusPtkp", label: "Status PTKP", field: ["statusPtkp"], jenis: "ptkp" },
    ],
  },
];

/** Tidak pernah bisa diajukan karyawan, apa pun pengaturannya. Hanya untuk ditampilkan. */
export const KOLOM_SELALU_TERKUNCI = [
  "Kode karyawan",
  "NIK",
  "Nama lengkap",
  "Jabatan",
  "Divisi",
  "Atasan langsung",
  "Jadwal kerja",
  "Status kepegawaian & kontrak",
  "Gaji, tarif, dan iuran BPJS",
];

export const SEMUA_KOLOM: KolomBawaan[] = KELOMPOK_KOLOM_KARYAWAN.flatMap((k) => k.kolom);

/** Semua kolom Firestore yang BISA dibuka. Sama dengan kandidatAjuan() di rules. */
export const KANDIDAT_AJUAN: string[] = SEMUA_KOLOM.flatMap((k) => k.field);

/** Bawaan = aturan sebelum fitur ini (5 Des 2026). Sama dengan fieldDataPribadi() di rules. */
export const BAWAAN_BOLEH_AJUKAN: string[] = [
  "nickname",
  "phone",
  "address",
  "bankName",
  "bankAccountNumber",
  "bankAccountName",
  "profilePhotoUrl",
  "profilePublicId",
  "rekeningDiubahSendiriPada",
];

/* ---------------- Kolom tambahan ---------------- */

export type JenisKolomTambahan = "TEKS" | "ANGKA" | "TANGGAL" | "PILIHAN";

export const LABEL_JENIS_TAMBAHAN: Record<JenisKolomTambahan, string> = {
  TEKS: "Teks",
  ANGKA: "Angka",
  TANGGAL: "Tanggal",
  PILIHAN: "Pilihan",
};

export interface KolomTambahan {
  label: string;
  jenis: JenisKolomTambahan;
  /** Hanya untuk PILIHAN. */
  pilihan?: string[];
  aktif: boolean;
  /** Tampil di Data pribadi karyawan (hanya tampilan; karyawan memang bisa membaca dokumennya sendiri). */
  terlihat: boolean;
  urutan: number;
}

/** Sama dengan batas di rules (pengaturanKaryawanSah). */
export const BATAS_KOLOM_TAMBAHAN = 40;
export const BATAS_PILIHAN = 30;
export const BATAS_PANJANG_NILAI = 200;

export interface PengaturanKaryawan {
  /** Kolom Firestore yang boleh diajukan. */
  bolehAjukan: string[];
  kolomTambahan: Record<string, KolomTambahan>;
  /** Id kolom tambahan yang boleh diajukan karyawan. */
  tambahanBolehAjukan: string[];
}

export const PENGATURAN_KARYAWAN_BAWAAN: PengaturanKaryawan = {
  bolehAjukan: [...BAWAAN_BOLEH_AJUKAN],
  kolomTambahan: {},
  tambahanBolehAjukan: [],
};

function daftarTeks(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : [];
}

/** Urutkan & saring ke kandidat, supaya perbandingan lama/baru tidak tertipu urutan. */
export function rapikanBolehAjukan(daftar: string[]): string[] {
  const ada = new Set(daftar);
  return KANDIDAT_AJUAN.filter((f) => ada.has(f));
}

/**
 * Bentuk pengaturan dari dokumen Firestore. Dokumen belum ada (null) =
 * bawaan. Kolom tambahan yang nonaktif atau tidak terlihat tidak pernah
 * boleh diajukan.
 */
export function normalPengaturanKaryawan(x: unknown): PengaturanKaryawan {
  if (!x || typeof x !== "object") {
    return { ...PENGATURAN_KARYAWAN_BAWAAN, bolehAjukan: [...BAWAAN_BOLEH_AJUKAN] };
  }
  const d = x as Record<string, unknown>;
  const kolomTambahan: Record<string, KolomTambahan> = {};
  const mentah = d.kolomTambahan && typeof d.kolomTambahan === "object" ? (d.kolomTambahan as Record<string, unknown>) : {};
  Object.entries(mentah).forEach(([id, v], i) => {
    if (!v || typeof v !== "object") return;
    const k = v as Record<string, unknown>;
    const jenis = (["TEKS", "ANGKA", "TANGGAL", "PILIHAN"] as const).includes(k.jenis as JenisKolomTambahan)
      ? (k.jenis as JenisKolomTambahan)
      : "TEKS";
    kolomTambahan[id] = {
      label: String(k.label || id),
      jenis,
      ...(jenis === "PILIHAN" ? { pilihan: daftarTeks(k.pilihan) } : {}),
      aktif: k.aktif !== false,
      terlihat: k.terlihat === true,
      urutan: typeof k.urutan === "number" ? k.urutan : i,
    };
  });
  const tambahanBolehAjukan = daftarTeks(d.tambahanBolehAjukan).filter(
    (id) => kolomTambahan[id] && kolomTambahan[id].aktif && kolomTambahan[id].terlihat
  );
  return {
    bolehAjukan: rapikanBolehAjukan(Array.isArray(d.bolehAjukan) ? daftarTeks(d.bolehAjukan) : BAWAAN_BOLEH_AJUKAN),
    kolomTambahan,
    tambahanBolehAjukan,
  };
}

/** Kolom terbuka bila SEMUA field-nya ada di daftar. */
export function kolomBoleh(bolehAjukan: string[], kolom: KolomBawaan): boolean {
  return kolom.field.every((f) => bolehAjukan.includes(f));
}

export function aturKolom(bolehAjukan: string[], kolom: KolomBawaan, boleh: boolean): string[] {
  const s = new Set(bolehAjukan);
  kolom.field.forEach((f) => (boleh ? s.add(f) : s.delete(f)));
  return rapikanBolehAjukan([...s]);
}

export function aturKelompok(bolehAjukan: string[], kelompok: KelompokKolom, boleh: boolean): string[] {
  return kelompok.kolom.reduce((acc, k) => aturKolom(acc, k, boleh), bolehAjukan);
}

/** Kolom tambahan diurutkan untuk ditampilkan. */
export function urutanTambahan(p: PengaturanKaryawan): [string, KolomTambahan][] {
  return Object.entries(p.kolomTambahan).sort((a, b) => a[1].urutan - b[1].urutan || a[1].label.localeCompare(b[1].label));
}

/**
 * Id kolom tambahan dari labelnya: huruf kecil + angka, diawali "k_" supaya
 * aman dipakai sebagai nama kolom Firestore ("tambahan.k_golongan_darah").
 */
export function idKolomTambahan(label: string, sudahAda: string[]): string {
  const dasar =
    "k_" +
    (label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "kolom");
  let id = dasar;
  let n = 2;
  while (sudahAda.includes(id)) id = `${dasar}_${n++}`;
  return id;
}

/** Pilihan diketik satu per baris; yang kosong dan dobel dibuang. */
export function bacaPilihan(teks: string): string[] {
  const hasil: string[] = [];
  teks
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((s) => {
      if (!hasil.includes(s)) hasil.push(s);
    });
  return hasil.slice(0, BATAS_PILIHAN);
}

/** Pesan galat bila isian kolom tambahan tidak sah; null bila sah. Kosong selalu sah. */
export function periksaNilaiTambahan(kolom: KolomTambahan, nilai: string): string | null {
  const v = nilai.trim();
  if (!v) return null;
  if (v.length > BATAS_PANJANG_NILAI) return `${kolom.label}: paling panjang ${BATAS_PANJANG_NILAI} huruf.`;
  if (kolom.jenis === "ANGKA" && !/^-?\d+([.,]\d+)?$/.test(v)) return `${kolom.label}: harus angka.`;
  if (kolom.jenis === "TANGGAL" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${kolom.label}: tanggal tidak sah.`;
  if (kolom.jenis === "PILIHAN" && !(kolom.pilihan || []).includes(v)) return `${kolom.label}: pilih dari daftar.`;
  return null;
}

/** Ringkasan perubahan untuk log (bahasa pengguna). */
export function ringkasPerubahan(lama: PengaturanKaryawan, baru: PengaturanKaryawan): string {
  const bagian: string[] = [];
  const dibuka = SEMUA_KOLOM.filter((k) => !kolomBoleh(lama.bolehAjukan, k) && kolomBoleh(baru.bolehAjukan, k));
  const dikunci = SEMUA_KOLOM.filter((k) => kolomBoleh(lama.bolehAjukan, k) && !kolomBoleh(baru.bolehAjukan, k));
  if (dibuka.length) bagian.push(`Dibuka: ${dibuka.map((k) => k.label).join(", ")}`);
  if (dikunci.length) bagian.push(`Dikunci: ${dikunci.map((k) => k.label).join(", ")}`);

  const idSemua = new Set([...Object.keys(lama.kolomTambahan), ...Object.keys(baru.kolomTambahan)]);
  idSemua.forEach((id) => {
    const a = lama.kolomTambahan[id];
    const b = baru.kolomTambahan[id];
    if (!a && b) return bagian.push(`Kolom tambahan baru: ${b.label}`);
    if (a && !b) return bagian.push(`Kolom tambahan dihapus: ${a.label}`);
    if (!a || !b) return;
    const ubah: string[] = [];
    if (a.label !== b.label) ubah.push(`nama "${a.label}" → "${b.label}"`);
    if (a.jenis !== b.jenis) ubah.push(`jenis ${LABEL_JENIS_TAMBAHAN[b.jenis]}`);
    if (JSON.stringify(a.pilihan || []) !== JSON.stringify(b.pilihan || [])) ubah.push("pilihan diubah");
    if (a.aktif !== b.aktif) ubah.push(b.aktif ? "diaktifkan" : "dinonaktifkan");
    if (a.terlihat !== b.terlihat) ubah.push(b.terlihat ? "tampil ke karyawan" : "disembunyikan dari karyawan");
    const ajuA = lama.tambahanBolehAjukan.includes(id);
    const ajuB = baru.tambahanBolehAjukan.includes(id);
    if (ajuA !== ajuB) ubah.push(ajuB ? "boleh diajukan karyawan" : "tidak boleh diajukan karyawan");
    if (ubah.length) bagian.push(`${b.label}: ${ubah.join(", ")}`);
  });
  return bagian.join(" · ") || "Tidak ada perubahan";
}

/**
 * Rincian per butir untuk log: satu baris per kolom yang berubah, tidak
 * dipotong. Disimpan di log supaya bisa dicari dan dibaca lengkap.
 */
export function rincianPerubahan(lama: PengaturanKaryawan, baru: PengaturanKaryawan): string[] {
  const hasil: string[] = [];
  SEMUA_KOLOM.forEach((k) => {
    const a = kolomBoleh(lama.bolehAjukan, k);
    const b = kolomBoleh(baru.bolehAjukan, k);
    if (!a && b) hasil.push(`Dibuka untuk diajukan karyawan: ${k.label}`);
    if (a && !b) hasil.push(`Dikunci dari karyawan: ${k.label}`);
  });
  const sisa = ringkasPerubahan({ ...lama, bolehAjukan: [] }, { ...baru, bolehAjukan: [] });
  if (sisa !== "Tidak ada perubahan") sisa.split(" · ").forEach((x) => hasil.push(x));
  return hasil;
}

/* ---------------- Pencarian log ---------------- */

export interface BarisLogCari {
  pengaturanId: string;
  ringkasan: string;
  rincian?: string[];
  olehNama: string;
  olehEmail: string;
  /** Tanggal WIB YYYY-MM-DD, "" bila belum ada. */
  tanggal: string;
  /** Teks waktu yang tampil, ikut dicari. */
  waktuTeks: string;
}

export interface SaringanLog {
  kata: string;
  tab: string;
  dari: string;
  sampai: string;
}

/**
 * Semua kata harus muncul (di siapa pun, apa pun, kapan pun), tab cocok,
 * dan tanggal di dalam rentang (dari/sampai boleh kosong).
 */
export function cocokLog(r: BarisLogCari, s: SaringanLog): boolean {
  if (s.tab && r.pengaturanId !== s.tab) return false;
  if (s.dari && (!r.tanggal || r.tanggal < s.dari)) return false;
  if (s.sampai && (!r.tanggal || r.tanggal > s.sampai)) return false;
  const kata = s.kata.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!kata.length) return true;
  const teks = [
    r.pengaturanId === "proyek" ? "allegro project" : "karyawan",
    r.ringkasan,
    ...(r.rincian || []),
    r.olehNama,
    r.olehEmail,
    r.tanggal,
    r.waktuTeks,
  ]
    .join(" ")
    .toLowerCase();
  return kata.every((k) => teks.includes(k));
}

/** Dua pengaturan sama isinya (untuk tombol Simpan). */
export function pengaturanSama(a: PengaturanKaryawan, b: PengaturanKaryawan): boolean {
  return ringkasPerubahan(a, b) === "Tidak ada perubahan";
}
