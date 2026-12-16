"use client";

import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import type { Employee } from "@/types";
import {
  KANDIDAT_AJUAN,
  SEMUA_KOLOM,
  periksaNilaiTambahan,
  type PengaturanKaryawan,
} from "@/lib/pengaturan-fitur";

/* =========================================================
   AJUAN PERUBAHAN DATA PRIBADI (5 Des 2026, permintaan Reinaldo)
   ---------------------------------------------------------
   Karyawan tidak lagi mengubah data pribadinya langsung. Perubahan
   (kolom yang dibuka di Pengaturan fitur; bawaannya panggilan, HP, alamat,
   rekening, foto) masuk ajuanDataKaryawan
   berstatus MENUNGGU; data lama tetap dipakai sampai Finance (Firda)
   menyetujui. Ajuan milik sendiri tidak bisa disetujui sendiri: ajuan
   Finance disetujui Owner. Rules menegakkan semuanya.
========================================================= */

/** Kolom yang bisa muncul di ajuan; mana yang boleh ditentukan Pengaturan fitur (11 Des 2026). */
export const FIELD_DATA_PRIBADI = KANDIDAT_AJUAN;

/** Kolom data biasa → teks; `tambahan` → isian kolom tambahan per id. */
export interface IsiAjuan {
  [k: string]: string | Record<string, string> | undefined;
  tambahan?: Record<string, string>;
}

/** Nama kolom di layar. Kolom tambahan memakai awalan "tambahan.<id>". */
export function labelKolomAjuan(k: string, p?: PengaturanKaryawan | null): string {
  if (k.startsWith("tambahan.")) {
    const id = k.slice("tambahan.".length);
    return p?.kolomTambahan[id]?.label || id;
  }
  if (k === "nik") return "NIK";
  if (k === "profilePhotoUrl") return "Foto profil";
  if (k === "profilePublicId") return "Foto profil (id)";
  if (k === "bankName") return "Nama bank";
  if (k === "bankAccountNumber") return "Nomor rekening";
  if (k === "bankAccountName") return "Rekening atas nama";
  return SEMUA_KOLOM.find((c) => c.field.includes(k))?.label || k;
}

export type StatusAjuanData = "MENUNGGU" | "DISETUJUI" | "DITOLAK" | "DIBATALKAN";

export interface AjuanData {
  id: string;
  employeeId: string;
  employeeName: string;
  status: StatusAjuanData;
  diajukanOlehUid: string;
  diajukanOlehEmail: string;
  diajukanPada?: { toDate?: () => Date };
  lama: IsiAjuan;
  baru: IsiAjuan;
  /** Nama kolom; kolom tambahan ditulis "tambahan.<id>". */
  berubah: string[];
  diputuskanOleh?: string;
  diputuskanPada?: { toDate?: () => Date };
  alasanTolak?: string;
}

/** Nilai satu kolom di ajuan (untuk kolom tambahan: "tambahan.<id>"). */
export function nilaiAjuan(isi: IsiAjuan | undefined, k: string): string {
  if (!isi) return "";
  if (k.startsWith("tambahan.")) return String(isi.tambahan?.[k.slice(9)] ?? "");
  const v = isi[k];
  return typeof v === "string" ? v : "";
}

/** Kolom di ajuan yang sekarang sudah dikunci Pengaturan fitur: ajuannya tidak bisa disetujui. */
export function kolomAjuanTerkunci(a: AjuanData, p: PengaturanKaryawan): string[] {
  const baru = a.baru || {};
  // NIK selalu boleh diajukan, apa pun Pengaturan fitur (16 Des 2026).
  const biasa = Object.keys(baru).filter((k) => k !== "tambahan" && k !== "nik" && !p.bolehAjukan.includes(k));
  const tambahan = Object.keys(baru.tambahan || {})
    .filter((id) => !p.tambahanBolehAjukan.includes(id))
    .map((id) => `tambahan.${id}`);
  return [...biasa, ...tambahan];
}

function nilai(e: Partial<Employee> | null | undefined, k: string): string {
  return String((e as Record<string, unknown> | null | undefined)?.[k] ?? "");
}

/**
 * Kirim ajuan. Hanya kolom yang berubah DAN dibuka Pengaturan fitur yang
 * dimasukkan ke `baru`. Ajuan lama yang masih menunggu dibatalkan, supaya
 * selalu hanya satu.
 */
export async function ajukanDataPribadi(opsi: {
  karyawan: Employee;
  baru: Record<string, string>;
  tambahanBaru?: Record<string, string>;
  pengaturan: PengaturanKaryawan;
  olehUid: string;
  olehEmail: string;
}): Promise<string[]> {
  const { karyawan, pengaturan } = opsi;
  const bersih: IsiAjuan = {};
  const lama: IsiAjuan = {};
  const berubah: string[] = [];
  const boleh = (k: string) => pengaturan.bolehAjukan.includes(k);

  const rapi: Record<string, string> = { ...opsi.baru };
  if (boleh("bankName")) {
    const bank = (opsi.baru.bankName ?? nilai(karyawan, "bankName")).trim();
    const nomor = (opsi.baru.bankAccountNumber ?? nilai(karyawan, "bankAccountNumber")).replace(/[^\d-]/g, "").trim();
    const atasNama = (opsi.baru.bankAccountName ?? nilai(karyawan, "bankAccountName")).trim();
    if ((bank || nomor || atasNama) && !(bank && nomor && atasNama)) {
      throw new Error("Rekening harus lengkap: nama bank, nomor rekening, dan atas nama.");
    }
    Object.assign(rapi, { bankName: bank, bankAccountNumber: nomor, bankAccountName: atasNama });
  }

  FIELD_DATA_PRIBADI.forEach((k) => {
    if (k === "rekeningDiubahSendiriPada" || !boleh(k) || rapi[k] === undefined) return;
    const v = String(rapi[k]).trim();
    if (v !== nilai(karyawan, k)) {
      bersih[k] = v;
      lama[k] = nilai(karyawan, k);
      berubah.push(k);
    }
  });

  /* NIK diajukan sendiri (16 Des 2026, Bang Syam): selalu terbuka, 16 angka,
     berlaku setelah disetujui Finance (ajuan Finance → Owner). */
  if (opsi.baru.nik !== undefined) {
    const nik = String(opsi.baru.nik).replace(/\D/g, "");
    if (nik !== nilai(karyawan, "nik")) {
      if (!/^\d{16}$/.test(nik)) throw new Error("NIK harus 16 angka sesuai KTP.");
      bersih.nik = nik;
      lama.nik = nilai(karyawan, "nik");
      berubah.push("nik");
    }
  }

  const tBaru: Record<string, string> = {};
  const tLama: Record<string, string> = {};
  Object.entries(opsi.tambahanBaru || {}).forEach(([id, isian]) => {
    const kolom = pengaturan.kolomTambahan[id];
    if (!kolom || !pengaturan.tambahanBolehAjukan.includes(id)) return;
    const v = String(isian ?? "").trim();
    const galat = periksaNilaiTambahan(kolom, v);
    if (galat) throw new Error(galat);
    const sebelum = String(karyawan.tambahan?.[id] ?? "");
    if (v !== sebelum) {
      tBaru[id] = v;
      tLama[id] = sebelum;
      berubah.push(`tambahan.${id}`);
    }
  });
  if (Object.keys(tBaru).length) {
    bersih.tambahan = tBaru;
    lama.tambahan = tLama;
  }
  if (!berubah.length) return [];

  const db = dbClient();
  const menunggu = await getDocs(
    query(collection(db, "ajuanDataKaryawan"), where("employeeId", "==", karyawan.id))
  );
  const batch = writeBatch(db);
  menunggu.docs
    .filter((d) => d.data().status === "MENUNGGU")
    .forEach((d) => batch.update(d.ref, { status: "DIBATALKAN", dibatalkanPada: serverTimestamp() }));
  batch.set(doc(collection(db, "ajuanDataKaryawan")), {
    employeeId: karyawan.id,
    employeeName: karyawan.name,
    status: "MENUNGGU",
    diajukanOlehUid: opsi.olehUid,
    diajukanOlehEmail: opsi.olehEmail.toLowerCase(),
    diajukanPada: serverTimestamp(),
    lama,
    baru: bersih,
    berubah,
  });
  await batch.commit();
  return berubah;
}

export async function batalkanAjuanData(id: string) {
  const batch = writeBatch(dbClient());
  batch.update(doc(dbClient(), "ajuanDataKaryawan", id), {
    status: "DIBATALKAN",
    dibatalkanPada: serverTimestamp(),
  });
  await batch.commit();
}

/** Ajuan milik satu karyawan (Beranda). */
export function pantauAjuanSaya(employeeId: string, onData: (a: AjuanData[]) => void) {
  return onSnapshot(
    query(collection(dbClient(), "ajuanDataKaryawan"), where("employeeId", "==", employeeId)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AjuanData, "id">) }))
          .sort((a, b) => (b.diajukanPada?.toDate?.()?.getTime() || 0) - (a.diajukanPada?.toDate?.()?.getTime() || 0))
      ),
    () => onData([])
  );
}

/** Semua ajuan terbaru (halaman persetujuan Finance/Owner). */
export function pantauSemuaAjuan(onData: (a: AjuanData[]) => void, onGagal: () => void) {
  return onSnapshot(
    query(collection(dbClient(), "ajuanDataKaryawan"), orderBy("diajukanPada", "desc"), limit(300)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AjuanData, "id">) }))),
    onGagal
  );
}

/**
 * Setujui: data karyawan diperbarui dan ajuan ditandai DISETUJUI dalam satu
 * batch (rules mencocokkan isi employees sesudahnya dengan `baru`).
 * Tolak: hanya ajuan yang berubah, wajib beralasan.
 */
export async function putuskanAjuanData(opsi: {
  ajuan: AjuanData;
  setuju: boolean;
  alasan?: string;
  olehUid: string;
  olehNama: string;
}) {
  const db = dbClient();
  const batch = writeBatch(db);
  const refAjuan = doc(db, "ajuanDataKaryawan", opsi.ajuan.id);
  if (opsi.setuju) {
    const { tambahan, ...baru } = opsi.ajuan.baru || {};
    // NIK: tidak boleh dobel, dan NIK lama disimpan sebagai jejak.
    const nikBaru = typeof baru.nik === "string" ? baru.nik : "";
    if (nikBaru) {
      const sama = await getDocs(query(collection(db, "employees"), where("nik", "==", nikBaru)));
      const lain = sama.docs.find((d) => d.id !== opsi.ajuan.employeeId);
      if (lain) throw new Error(`NIK ${nikBaru} sudah terdaftar atas nama ${lain.data().name}.`);
    }
    const rekeningBerubah = ["bankName", "bankAccountNumber", "bankAccountName"].some((k) => k in baru);
    // Kolom tambahan ditulis per kunci ("tambahan.<id>") supaya isian lain
    // yang tidak diajukan tetap utuh.
    const isiTambahan = Object.fromEntries(Object.entries(tambahan || {}).map(([id, v]) => [`tambahan.${id}`, v]));
    batch.update(doc(db, "employees", opsi.ajuan.employeeId), {
      ...baru,
      ...isiTambahan,
      ...(rekeningBerubah ? { rekeningDiubahSendiriPada: serverTimestamp() } : {}),
      ...(nikBaru
        ? { nikSebelumnya: nilaiAjuan(opsi.ajuan.lama, "nik"), nikDiubahOleh: opsi.olehNama, nikDiubahPada: serverTimestamp() }
        : {}),
      ajuanDataId: opsi.ajuan.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(refAjuan, {
      status: "DISETUJUI",
      diputuskanOleh: opsi.olehNama,
      diputuskanOlehUid: opsi.olehUid,
      diputuskanPada: serverTimestamp(),
    });
  } else {
    const alasan = String(opsi.alasan || "").trim();
    if (!alasan) throw new Error("Alasan penolakan wajib diisi.");
    batch.update(refAjuan, {
      status: "DITOLAK",
      diputuskanOleh: opsi.olehNama,
      diputuskanOlehUid: opsi.olehUid,
      diputuskanPada: serverTimestamp(),
      alasanTolak: alasan,
    });
  }
  await batch.commit();
}
