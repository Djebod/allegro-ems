"use client";

import { collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import {
  normalPengaturanKaryawan,
  rapikanBolehAjukan,
  rincianPerubahan,
  ringkasPerubahan,
  type PengaturanKaryawan,
} from "@/lib/pengaturan-fitur";
import {
  normalPengaturanProyek,
  rincianPerubahanProyek,
  ringkasPerubahanProyek,
  type PengaturanProyek,
} from "@/lib/izin-proyek";

/* Pengaturan fitur (11 Des 2026). Aturannya di lib/pengaturan-fitur.ts,
   penegaknya di firestore.rules (pengaturanFitur, logPengaturanFitur). */

export interface LogPengaturanFitur {
  id: string;
  /** Tab asal perubahan: "karyawan" atau "proyek". */
  pengaturanId: string;
  ringkasan: string;
  /** Satu baris per butir yang berubah (log sejak 11 Des 2026 siang; log lama tanpa ini). */
  rincian?: string[];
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

/**
 * Log satu tab (EMS = "karyawan", Allegro Project = "proyek"). Disaring
 * dengan satu kesamaan dan diurutkan di browser, supaya tidak butuh
 * composite index (CLAUDE.md 5.1e). Perubahan pengaturan jarang, jadi
 * jumlahnya kecil.
 */
export function pantauLogPengaturan(
  pengaturanId: string,
  onData: (l: LogPengaturanFitur[]) => void,
  onGagal: () => void
) {
  return onSnapshot(
    query(collection(dbClient(), "logPengaturanFitur"), where("pengaturanId", "==", pengaturanId)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LogPengaturanFitur, "id">) }))
          .sort((a, b) => (b.waktu?.toDate?.()?.getTime() || 0) - (a.waktu?.toDate?.()?.getTime() || 0))
      ),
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
    rincian: rincianPerubahan(opsi.lama, { ...baru, tambahanBolehAjukan }),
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

/* ---------------- Tab Allegro Project ---------------- */

export function pantauPengaturanProyek(onData: (p: PengaturanProyek) => void) {
  return onSnapshot(
    doc(dbClient(), "pengaturanFitur", "proyek"),
    (s) => onData(normalPengaturanProyek(s.exists() ? s.data() : null)),
    () => onData(normalPengaturanProyek(null))
  );
}

export interface AkunProyek {
  uid: string;
  nama: string;
  email: string;
  roleProyek: string;
}

/**
 * Akun yang punya peran di Allegro Project, untuk pengecualian per orang.
 * Daftar users hanya bisa dibaca Admin EMS; untuk yang lain onGagal.
 */
export function pantauAkunProyek(onData: (a: AkunProyek[]) => void, onGagal: () => void) {
  return onSnapshot(
    collection(dbClient(), "users"),
    (snap) =>
      onData(
        snap.docs
          .map((d) => {
            const x = d.data() as Record<string, unknown>;
            return {
              uid: d.id,
              nama: String(x.name || ""),
              email: String(x.email || ""),
              roleProyek: String(x.roleProyek || "PENDING"),
            };
          })
          .filter((a) => a.roleProyek !== "PENDING")
          .sort((a, b) => (a.nama || a.email).localeCompare(b.nama || b.email))
      ),
    onGagal
  );
}

export async function simpanPengaturanProyek(opsi: {
  lama: PengaturanProyek;
  baru: PengaturanProyek;
  namaUid: (uid: string) => string;
  olehUid: string;
  olehNama: string;
  olehEmail: string;
}) {
  const db = dbClient();
  const refLog = doc(collection(db, "logPengaturanFitur"));
  const baru = normalPengaturanProyek(opsi.baru);
  const batch = writeBatch(db);
  batch.set(refLog, {
    pengaturanId: "proyek",
    ringkasan: ringkasPerubahanProyek(opsi.lama, baru, opsi.namaUid),
    rincian: rincianPerubahanProyek(opsi.lama, baru, opsi.namaUid),
    // Keadaan lengkap sebelum dan sesudah, supaya bisa ditelusuri kemudian.
    matiPeranLama: opsi.lama.matiPeran,
    matiPeranBaru: baru.matiPeran,
    matiOrangLama: opsi.lama.matiOrang,
    matiOrangBaru: baru.matiOrang,
    olehUid: opsi.olehUid,
    olehNama: opsi.olehNama,
    olehEmail: opsi.olehEmail.toLowerCase(),
    waktu: serverTimestamp(),
  });
  batch.set(doc(db, "pengaturanFitur", "proyek"), {
    matiPeran: baru.matiPeran,
    matiOrang: baru.matiOrang,
    logId: refLog.id,
    diubahOleh: opsi.olehNama,
    diubahOlehUid: opsi.olehUid,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
