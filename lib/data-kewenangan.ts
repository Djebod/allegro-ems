"use client";

import { collection, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import type { RoleOrPending } from "@/types";

/* =========================================================
   BATAS KEWENANGAN PERSETUJUAN (5 Des 2026, arahan Ko Freddy)
   ---------------------------------------------------------
   Cuti dan lembur disetujui Finance (Firda); Ko Freddy (Owner)
   "mengetahui". Ada strata: pengajuan di atas batas kewenangan Firda
   (mis. cuti lebih dari 3 hari) harus disetujui Owner. Batasnya diisi
   Firda sendiri di aplikasi. 0 / kosong = tanpa batas.
   Rules membaca dokumen yang sama (pengaturanKewenangan/batas).
========================================================= */

export interface BatasKewenangan {
  /** Cuti/izin/sakit: jumlah hari per pengajuan yang masih boleh disetujui non-Owner. 0 = tanpa batas. */
  batasCutiHari: number;
  /** Lembur: jam disetujui per pengajuan yang masih boleh disetujui non-Owner. 0 = tanpa batas. */
  batasLemburJam: number;
  diubahOleh?: string;
  diubahPada?: { toDate?: () => Date };
}

export const BATAS_KOSONG: BatasKewenangan = { batasCutiHari: 0, batasLemburJam: 0 };

export function pantauBatasKewenangan(onData: (b: BatasKewenangan) => void) {
  return onSnapshot(
    doc(dbClient(), "pengaturanKewenangan", "batas"),
    (snap) =>
      onData(
        snap.exists()
          ? {
              ...(snap.data() as BatasKewenangan),
              batasCutiHari: Number(snap.data().batasCutiHari) || 0,
              batasLemburJam: Number(snap.data().batasLemburJam) || 0,
            }
          : BATAS_KOSONG
      ),
    () => onData(BATAS_KOSONG)
  );
}

/** Simpan batas + satu catatan riwayat (tidak bisa diubah/dihapus). */
export async function simpanBatasKewenangan(opsi: {
  batasCutiHari: number;
  batasLemburJam: number;
  lama: BatasKewenangan;
  olehUid: string;
  olehNama: string;
}) {
  const cuti = Math.max(0, Math.round(Number(opsi.batasCutiHari) || 0));
  const lembur = Math.max(0, Math.round((Number(opsi.batasLemburJam) || 0) * 100) / 100);
  const db = dbClient();
  const batch = writeBatch(db);
  batch.set(doc(db, "pengaturanKewenangan", "batas"), {
    batasCutiHari: cuti,
    batasLemburJam: lembur,
    diubahOleh: opsi.olehNama,
    diubahOlehUid: opsi.olehUid,
    diubahPada: serverTimestamp(),
  });
  batch.set(doc(collection(db, "logKewenangan")), {
    cutiLama: opsi.lama.batasCutiHari || 0,
    cutiBaru: cuti,
    lemburLama: opsi.lama.batasLemburJam || 0,
    lemburBaru: lembur,
    olehNama: opsi.olehNama,
    olehUid: opsi.olehUid,
    waktu: serverTimestamp(),
  });
  await batch.commit();
}

/** Teks batas untuk ditampilkan. */
export function teksBatas(n: number, satuan: string): string {
  return n > 0 ? `${n} ${satuan}` : "tanpa batas";
}

/** Cuti ini di atas kewenangan non-Owner? */
export function cutiPerluOwner(jumlahHari: number, batas: BatasKewenangan, role?: RoleOrPending | null): boolean {
  return role !== "OWNER" && batas.batasCutiHari > 0 && jumlahHari > batas.batasCutiHari;
}

/** Lembur (jam disetujui) ini di atas kewenangan non-Owner? Masuk hari libur tidak dibatasi. */
export function lemburPerluOwner(
  jam: number,
  jenis: string | undefined,
  batas: BatasKewenangan,
  role?: RoleOrPending | null
): boolean {
  if (jenis === "MASUK_LIBUR") return false;
  return role !== "OWNER" && batas.batasLemburJam > 0 && jam > batas.batasLemburJam;
}

/** Tandai pengajuan diteruskan ke Owner (jejak "diketahui/diteruskan Firda"). */
export async function teruskanKeOwner(
  koleksi: "leaveRequests" | "overtimeRequests",
  id: string,
  oleh: string,
  catatan: string
) {
  await updateDoc(doc(dbClient(), koleksi, id), {
    diteruskanOleh: oleh,
    diteruskanPada: serverTimestamp(),
    catatanTeruskan: catatan.trim(),
    updatedAt: serverTimestamp(),
  });
}
