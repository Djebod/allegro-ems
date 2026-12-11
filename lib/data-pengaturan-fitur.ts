"use client";

import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, writeBatch } from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import {
  normalPengaturanKaryawan,
  rapikanBolehAjukan,
  ringkasPerubahan,
  type PengaturanKaryawan,
} from "@/lib/pengaturan-fitur";

/* Pengaturan fitur (11 Des 2026). Aturannya di lib/pengaturan-fitur.ts,
   penegaknya di firestore.rules (pengaturanFitur, logPengaturanFitur). */

export interface LogPengaturanFitur {
  id: string;
  pengaturanId: string;
  ringkasan: string;
  olehNama: string;
  olehEmail: string;
  waktu?: { toDate?: () => Date };
}

/** Dokumen belum ada atau gagal dibaca = bawaan, supaya form karyawan tetap jalan. */
export function pantauPengaturanKaryawan(onData: (p: PengaturanKaryawan) => void) {
  return onSnapshot(
    doc(dbClient(), "pengaturanFitur", "karyawan"),
    (s) => onData(normalPengaturanKaryawan(s.exists() ? s.data() : null)),
    () => onData(normalPengaturanKaryawan(null))
  );
}

export function pantauLogPengaturan(onData: (l: LogPengaturanFitur[]) => void, onGagal: () => void) {
  return onSnapshot(
    query(collection(dbClient(), "logPengaturanFitur"), orderBy("waktu", "desc"), limit(200)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LogPengaturanFitur, "id">) }))),
    onGagal
  );
}

/** Pengaturan dan lognya ditulis dalam satu batch; rules menolak salah satunya tanpa yang lain. */
export async function simpanPengaturanKaryawan(opsi: {
  lama: PengaturanKaryawan;
  baru: PengaturanKaryawan;
  olehUid: string;
  olehNama: string;
  olehEmail: string;
}) {
  const db = dbClient();
  const refLog = doc(collection(db, "logPengaturanFitur"));
  const baru = opsi.baru;
  // Kolom tambahan yang nonaktif/tersembunyi tidak boleh diajukan.
  const tambahanBolehAjukan = baru.tambahanBolehAjukan.filter(
    (id) => baru.kolomTambahan[id]?.aktif && baru.kolomTambahan[id]?.terlihat
  );
  const kolomTambahan = Object.fromEntries(
    Object.entries(baru.kolomTambahan).map(([id, k]) => [
      id,
      {
        label: k.label.trim(),
        jenis: k.jenis,
        ...(k.jenis === "PILIHAN" ? { pilihan: k.pilihan || [] } : {}),
        aktif: k.aktif,
        terlihat: k.terlihat,
        urutan: k.urutan,
      },
    ])
  );
  const batch = writeBatch(db);
  batch.set(refLog, {
    pengaturanId: "karyawan",
    ringkasan: ringkasPerubahan(opsi.lama, { ...baru, tambahanBolehAjukan }),
    bolehAjukanLama: opsi.lama.bolehAjukan,
    bolehAjukanBaru: rapikanBolehAjukan(baru.bolehAjukan),
    olehUid: opsi.olehUid,
    olehNama: opsi.olehNama,
    olehEmail: opsi.olehEmail.toLowerCase(),
    waktu: serverTimestamp(),
  });
  batch.set(doc(db, "pengaturanFitur", "karyawan"), {
    bolehAjukan: rapikanBolehAjukan(baru.bolehAjukan),
    kolomTambahan,
    tambahanBolehAjukan,
    logId: refLog.id,
    diubahOleh: opsi.olehNama,
    diubahOlehUid: opsi.olehUid,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
