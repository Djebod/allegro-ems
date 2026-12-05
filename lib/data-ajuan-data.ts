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

/* =========================================================
   AJUAN PERUBAHAN DATA PRIBADI (5 Des 2026, permintaan Reinaldo)
   ---------------------------------------------------------
   Karyawan tidak lagi mengubah data pribadinya langsung. Perubahan
   (panggilan, HP, alamat, rekening, foto) masuk ajuanDataKaryawan
   berstatus MENUNGGU; data lama tetap dipakai sampai Finance (Firda)
   menyetujui. Ajuan milik sendiri tidak bisa disetujui sendiri: ajuan
   Finance disetujui Owner. Rules menegakkan semuanya.
========================================================= */

export const FIELD_DATA_PRIBADI = [
  "nickname",
  "phone",
  "address",
  "bankName",
  "bankAccountNumber",
  "bankAccountName",
  "profilePhotoUrl",
  "profilePublicId",
] as const;

export type FieldDataPribadi = (typeof FIELD_DATA_PRIBADI)[number];
export type DataPribadi = Partial<Record<FieldDataPribadi, string>>;

export const LABEL_FIELD: Record<FieldDataPribadi, string> = {
  nickname: "Nama panggilan",
  phone: "Nomor HP",
  address: "Alamat",
  bankName: "Nama bank",
  bankAccountNumber: "Nomor rekening",
  bankAccountName: "Rekening atas nama",
  profilePhotoUrl: "Foto profil",
  profilePublicId: "Foto profil (id)",
};

export type StatusAjuanData = "MENUNGGU" | "DISETUJUI" | "DITOLAK" | "DIBATALKAN";

export interface AjuanData {
  id: string;
  employeeId: string;
  employeeName: string;
  status: StatusAjuanData;
  diajukanOlehUid: string;
  diajukanOlehEmail: string;
  diajukanPada?: { toDate?: () => Date };
  lama: DataPribadi;
  baru: DataPribadi;
  berubah: FieldDataPribadi[];
  diputuskanOleh?: string;
  diputuskanPada?: { toDate?: () => Date };
  alasanTolak?: string;
}

function nilai(e: Partial<Employee> | null | undefined, k: FieldDataPribadi): string {
  return String((e as Record<string, unknown> | null | undefined)?.[k] ?? "");
}

/**
 * Kirim ajuan. Hanya kolom yang berubah yang dimasukkan ke `baru`.
 * Ajuan lama yang masih menunggu dibatalkan, supaya selalu hanya satu.
 */
export async function ajukanDataPribadi(opsi: {
  karyawan: Employee;
  baru: DataPribadi;
  olehUid: string;
  olehEmail: string;
}): Promise<FieldDataPribadi[]> {
  const { karyawan } = opsi;
  const bersih: DataPribadi = {};
  const berubah: FieldDataPribadi[] = [];
  const lama: DataPribadi = {};

  const bank = (opsi.baru.bankName ?? nilai(karyawan, "bankName")).trim();
  const nomor = (opsi.baru.bankAccountNumber ?? nilai(karyawan, "bankAccountNumber")).replace(/[^\d-]/g, "").trim();
  const atasNama = (opsi.baru.bankAccountName ?? nilai(karyawan, "bankAccountName")).trim();
  if ((bank || nomor || atasNama) && !(bank && nomor && atasNama)) {
    throw new Error("Rekening harus lengkap: nama bank, nomor rekening, dan atas nama.");
  }
  const rapi: DataPribadi = {
    ...opsi.baru,
    bankName: bank,
    bankAccountNumber: nomor,
    bankAccountName: atasNama,
  };

  FIELD_DATA_PRIBADI.forEach((k) => {
    if (rapi[k] === undefined) return;
    const v = String(rapi[k]).trim();
    if (v !== nilai(karyawan, k)) {
      bersih[k] = v;
      lama[k] = nilai(karyawan, k);
      berubah.push(k);
    }
  });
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
    const baru = opsi.ajuan.baru || {};
    const rekeningBerubah = ["bankName", "bankAccountNumber", "bankAccountName"].some((k) => k in baru);
    batch.update(doc(db, "employees", opsi.ajuan.employeeId), {
      ...baru,
      ...(rekeningBerubah ? { rekeningDiubahSendiriPada: serverTimestamp() } : {}),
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
