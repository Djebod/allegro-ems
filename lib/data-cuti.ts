"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import { JENIS_CUTI, alurFinance, jatahTahunanUntuk, kartuSaldoBaru } from "@/lib/cuti";
import type {
  Employee,
  HariLibur,
  JenisLibur,
  PengajuanCuti,
  SaldoCuti,
  StatusPengajuan,
} from "@/types";

/* ---------------- Hari libur ---------------- */

export function pantauHariLibur(
  tahun: number,
  onData: (data: HariLibur[]) => void,
  onGagal: () => void
) {
  return onSnapshot(
    query(
      collection(dbClient(), "holidays"),
      where("tanggal", ">=", `${tahun}-01-01`),
      where("tanggal", "<=", `${tahun}-12-31`)
    ),
    (snap) => {
      const isi = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HariLibur, "id">) }));
      isi.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      onData(isi);
    },
    onGagal
  );
}

export async function ambilHariLibur(tahun: number): Promise<HariLibur[]> {
  const snap = await getDocs(
    query(
      collection(dbClient(), "holidays"),
      where("tanggal", ">=", `${tahun}-01-01`),
      where("tanggal", "<=", `${tahun}-12-31`)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HariLibur, "id">) }));
}

/** Tanggal dipakai sebagai ID dokumen, jadi satu tanggal tidak bisa dobel. */
export async function tambahHariLibur(data: {
  tanggal: string;
  nama: string;
  jenis: JenisLibur;
  oleh: string;
}) {
  const ref = doc(dbClient(), "holidays", data.tanggal);
  const ada = await getDoc(ref);
  if (ada.exists()) throw new Error(`Tanggal ${data.tanggal} sudah terdaftar sebagai hari libur.`);
  await setDoc(ref, {
    tanggal: data.tanggal,
    nama: data.nama,
    jenis: data.jenis,
    saldoDipotong: false,
    dibuatOleh: data.oleh,
    createdAt: serverTimestamp(),
  });
}

export async function hapusHariLibur(tanggal: string) {
  await deleteDoc(doc(dbClient(), "holidays", tanggal));
}

/* ---------------- Saldo cuti ---------------- */

export function idSaldo(employeeId: string, tahun: number) {
  return `${employeeId}_${tahun}`;
}

export function pantauSaldo(
  tahun: number,
  onData: (data: SaldoCuti[]) => void,
  onGagal: () => void
) {
  return onSnapshot(
    query(collection(dbClient(), "leaveBalances"), where("tahun", "==", tahun)),
    (snap) => {
      const isi = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SaldoCuti, "id">) }));
      isi.sort((a, b) => a.employeeName.localeCompare(b.employeeName));
      onData(isi);
    },
    onGagal
  );
}

export async function ambilSaldo(employeeId: string, tahun: number): Promise<SaldoCuti | null> {
  const snap = await getDoc(doc(dbClient(), "leaveBalances", idSaldo(employeeId, tahun)));
  return snap.exists() ? { id: snap.id, ...(snap.data() as Omit<SaldoCuti, "id">) } : null;
}

/**
 * Membuat kartu saldo tahun berjalan untuk karyawan yang belum punya.
 * Jatah tahunannya dihitung dari tanggal masuk (jatahTahunanUntuk): nol di
 * tahun masuk, prorata di tahun kedua, penuh sesudahnya.
 */
export async function siapkanSaldo(karyawan: Employee, tahun: number, oleh: string) {
  const ref = doc(dbClient(), "leaveBalances", idSaldo(karyawan.id, tahun));
  const ada = await getDoc(ref);
  if (ada.exists()) return;

  await setDoc(ref, {
    ...kartuSaldoBaru(karyawan, tahun),
    catatan: `Dibuat otomatis oleh ${oleh}`,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Hitung ulang jatah tahunan dari tanggal masuk untuk kartu yang SUDAH ada
 * (5 Des 2026). siapkanSaldo hanya menghitung sekali saat kartu dibuat;
 * kartu 2026 dibuat 8 Okt ketika tanggal masuk hampir semua staf masih
 * kosong, sehingga jatahnya 0 dan tidak ikut berubah saat tanggal masuk
 * diisi belakangan. Terpakai dan penyesuaian tidak disentuh.
 * Mengembalikan jatah baru, atau null bila kartu belum ada / sudah sesuai.
 */
export async function sinkronJatahTahunan(
  karyawan: Pick<Employee, "id" | "joinDate">,
  tahun: number,
  oleh: string
): Promise<number | null> {
  // Tanggal masuk kosong tidak pernah jadi alasan menurunkan jatah ke 0:
  // jatah yang diisi manual untuk orang tanpa tanggal masuk tetap aman.
  if (!karyawan.joinDate) return null;
  const ref = doc(dbClient(), "leaveBalances", idSaldo(karyawan.id, tahun));
  const ada = await getDoc(ref);
  if (!ada.exists()) return null;
  const jatah = jatahTahunanUntuk(karyawan.joinDate, tahun);
  if (Number(ada.data().jatahTahunan) === jatah) return null;
  await updateDoc(ref, {
    jatahTahunan: jatah,
    catatan: `Jatah dihitung ulang dari tanggal masuk ${karyawan.joinDate || "(kosong)"} oleh ${oleh}`,
    updatedAt: serverTimestamp(),
  });
  return jatah;
}

export async function ubahSaldo(
  saldoId: string,
  ubahan: Partial<Pick<SaldoCuti, "jatahTahunan" | "penyesuaian" | "jatahSakit" | "catatan">>
) {
  await updateDoc(doc(dbClient(), "leaveBalances", saldoId), {
    ...ubahan,
    updatedAt: serverTimestamp(),
  });
}

/* ---------------- Pengajuan ---------------- */

export function pantauPengajuan(
  onData: (data: PengajuanCuti[]) => void,
  onGagal: () => void,
  employeeId?: string
) {
  const dasar = collection(dbClient(), "leaveRequests");
  const q = employeeId ? query(dasar, where("employeeId", "==", employeeId)) : query(dasar);

  return onSnapshot(
    q,
    (snap) => {
      const isi = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PengajuanCuti, "id">) }));
      isi.sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
      onData(isi);
    },
    onGagal
  );
}

export async function ajukanCuti(data: Omit<PengajuanCuti, "id" | "createdAt" | "updatedAt">) {
  const ref = doc(collection(dbClient(), "leaveRequests"));
  // Kolom bernilai undefined dibuang: setDoc menolaknya ("Unsupported field value: undefined").
  const bersih = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  await setDoc(ref, { ...bersih, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

/** Pengajuan yang tanggalnya beririsan, untuk aturan satu divisi satu orang. */
export async function pengajuanBeririsan(
  divisi: string,
  mulai: string,
  selesai: string,
  kecualiEmployeeId: string
): Promise<PengajuanCuti[]> {
  if (!divisi) return [];
  const snap = await getDocs(
    query(
      collection(dbClient(), "leaveRequests"),
      where("divisi", "==", divisi),
      where("status", "in", ["DIAJUKAN", "DISETUJUI"])
    )
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<PengajuanCuti, "id">) }))
    .filter(
      (p) =>
        p.employeeId !== kecualiEmployeeId &&
        p.tanggalMulai <= selesai &&
        p.tanggalSelesai >= mulai &&
        p.jumlahHari > 0
    );
}

/**
 * Memutuskan pengajuan. Saldo baru dipotong saat DISETUJUI, dan
 * dikembalikan lagi kalau keputusannya dibatalkan — dijaga penanda
 * saldoDipotong supaya tidak terpotong atau kembali dua kali.
 */
/**
 * Tahap pertama, "Diketahui": atasan langsung si karyawan (atasanId disalin
 * saat pengajuan dibuat), atau HR/Admin sebagai cadangan. Bukan persetujuan;
 * keputusan tetap di tahap kedua.
 */
export async function ketahuiPengajuan(pengajuan: PengajuanCuti, oleh: string) {
  await updateDoc(doc(dbClient(), "leaveRequests", pengajuan.id), {
    diketahuiOleh: oleh,
    diketahuiPada: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Surat sakit diunggah menyusul oleh pemiliknya, paling lambat H+3 setelah
 * masuk kembali (Firda, 10 Des 2026). Batasnya dijaga rules juga.
 */
export async function susulkanSuratSakit(pengajuan: PengajuanCuti, url: string) {
  await updateDoc(doc(dbClient(), "leaveRequests", pengajuan.id), {
    lampiranUrl: url,
    lampiranSusulanPada: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Finance/HR menandai surat sakit sudah diterima (mis. kertasnya diserahkan
 * langsung), sehingga sakitnya dihitung bersurat. `oleh` kosong = batalkan tanda.
 */
export async function tandaiSuratSakitDiterima(pengajuan: PengajuanCuti, oleh: string | null) {
  await updateDoc(doc(dbClient(), "leaveRequests", pengajuan.id), {
    suratDiterimaOleh: oleh,
    suratDiterimaPada: oleh ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Tahap 2 (10 Des 2026): Finance (Firda; HR/Admin cadangan) memeriksa dan
 * meneruskan ke Ko Freddy. Bila atasan belum menandai diketahui, pemeriksa
 * boleh menandainya sekaligus sebagai cadangan.
 */
export async function teruskanSetelahDiperiksa(opsi: {
  pengajuan: PengajuanCuti;
  oleh: string;
  catatan: string;
  tandaiDiketahuiJuga?: boolean;
}) {
  if (!opsi.pengajuan.diketahuiOleh && !opsi.tandaiDiketahuiJuga) {
    throw new Error("Pengajuan belum ditandai diketahui atasan. Centang tandai diketahui sebagai cadangan, atau minta atasannya menandai dulu.");
  }
  await updateDoc(doc(dbClient(), "leaveRequests", opsi.pengajuan.id), {
    diperiksaOleh: opsi.oleh,
    diperiksaPada: serverTimestamp(),
    catatanPeriksa: opsi.catatan,
    updatedAt: serverTimestamp(),
    ...(opsi.tandaiDiketahuiJuga && !opsi.pengajuan.diketahuiOleh
      ? { diketahuiOleh: opsi.oleh, diketahuiPada: serverTimestamp() }
      : {}),
  });
}

/**
 * Owner/direksi membatalkan cuti yang sudah disetujui, paling lama 48 jam
 * sesudah disetujui (Bang Syam, 10 Des 2026). Saldo dikembalikan dalam batch
 * yang sama, jadi tidak ada keadaan "batal tapi saldo masih terpotong".
 */
export async function batalkanOlehDireksi(pengajuan: PengajuanCuti, alasan: string, oleh: string) {
  // Izin & sakit yang disetujui Finance: Ko Freddy MENCABUT kapan saja bila
  // datanya tidak sesuai (v23). Statusnya tetap DIBATALKAN supaya rekap &
  // payroll memperlakukannya sama, ditandai dicabut.
  const cabut = alurFinance(pengajuan.jenis);
  const db = dbClient();
  const aturan = JENIS_CUTI[pengajuan.jenis];
  const tahun = Number(pengajuan.tanggalMulai.slice(0, 4));
  const batch = writeBatch(db);
  if (pengajuan.saldoDipotong) {
    const ref = doc(db, "leaveBalances", idSaldo(pengajuan.employeeId, tahun));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const saldo = snap.data() as SaldoCuti;
      if (aturan?.potongSaldo) {
        batch.update(ref, { tahunanTerpakai: Math.max(0, saldo.tahunanTerpakai - pengajuan.jumlahHari), updatedAt: serverTimestamp() });
      } else if (aturan?.potongSakit) {
        batch.update(ref, { sakitTerpakai: Math.max(0, saldo.sakitTerpakai - pengajuan.jumlahHari), updatedAt: serverTimestamp() });
      }
    }
  }
  batch.update(doc(db, "leaveRequests", pengajuan.id), {
    status: "DIBATALKAN" as StatusPengajuan,
    catatanKeputusan: cabut
      ? `Dicabut oleh ${oleh} (data tidak sesuai): ${alasan}`
      : `Dibatalkan oleh ${oleh} sesudah disetujui: ${alasan}`,
    dibatalkanOleh: oleh,
    dibatalkanPada: serverTimestamp(),
    saldoDipotong: false,
    updatedAt: serverTimestamp(),
    ...(cabut ? { dicabut: true } : {}),
  });
  await batch.commit();
}

export async function putuskanPengajuan(opsi: {
  pengajuan: PengajuanCuti;
  status: Extract<StatusPengajuan, "DISETUJUI" | "DITOLAK">;
  catatan: string;
  oleh: string;
  /** HR/Admin sebagai cadangan menandai "diketahui" sekaligus saat menyetujui. */
  tandaiDiketahuiJuga?: boolean;
  /**
   * Bypass Owner/direksi (10 Des 2026, rules v22): Owner menyetujui cutinya
   * sendiri tanpa menunggu atasan / Finance. Ditegakkan rules (bypassOwner == true).
   */
  bypassOwner?: boolean;
  /**
   * Finance (Firda) menyetujui izin/sakit miliknya sendiri, langsung tanpa
   * diketahui atasan (Bang Syam, 10 Des 2026, rules v23). Tercatat setujuSendiri.
   */
  setujuSendiri?: boolean;
  /**
   * Owner "Setujui langsung" di tahap mana pun (Bang Syam, 10 Des 2026, rules
   * v24). Tahap diketahui/diperiksa yang masih kosong diisi nama Owner dan
   * ditandai lewatiTahapOwner.
   */
  lewatiTahapOwner?: boolean;
}) {
  const db = dbClient();
  const aturan = JENIS_CUTI[opsi.pengajuan.jenis];
  const tahun = Number(opsi.pengajuan.tanggalMulai.slice(0, 4));
  const lewati =
    !!opsi.lewatiTahapOwner &&
    opsi.status === "DISETUJUI" &&
    !(opsi.pengajuan.diketahuiOleh && opsi.pengajuan.diperiksaOleh);
  const bypass = (!!opsi.bypassOwner && opsi.status === "DISETUJUI") || lewati;
  // Izin & sakit selesai di Finance, tanpa tahap periksa / Ko Freddy (v23).
  const pendek = alurFinance(opsi.pengajuan.jenis);
  const sendiri = pendek && !!opsi.setujuSendiri && opsi.status === "DISETUJUI";

  // Dua tahap (client C3, 10 Okt 2026): tidak bisa disetujui sebelum
  // diketahui atasan langsung. Ditegakkan juga di Security Rules.
  const sudahDiketahui = !!opsi.pengajuan.diketahuiOleh || !!opsi.tandaiDiketahuiJuga;
  if (opsi.status === "DISETUJUI" && !sudahDiketahui && !bypass && !sendiri) {
    throw new Error("Pengajuan belum ditandai diketahui oleh atasan langsung. Minta atasannya menandai dulu dari menu Cuti dan izin.");
  }
  // Tahap periksa Finance sebelum Owner menyetujui (10 Des 2026) — khusus cuti.
  if (opsi.status === "DISETUJUI" && !opsi.pengajuan.diperiksaOleh && !bypass && !pendek) {
    throw new Error("Pengajuan belum diperiksa Finance. Persetujuan Ko Freddy dilakukan sesudah diperiksa.");
  }

  let saldoDipotong = opsi.pengajuan.saldoDipotong;
  // Satu batch (5 Des 2026): kalau keputusan ditolak rules (mis. di atas
  // batas kewenangan), saldo tidak ikut terpotong.
  const batch = writeBatch(db);

  if (opsi.status === "DISETUJUI" && !saldoDipotong && opsi.pengajuan.jumlahHari > 0) {
    const ref = doc(db, "leaveBalances", idSaldo(opsi.pengajuan.employeeId, tahun));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const saldo = snap.data() as SaldoCuti;
      if (aturan?.potongSaldo) {
        batch.update(ref, {
          tahunanTerpakai: saldo.tahunanTerpakai + opsi.pengajuan.jumlahHari,
          updatedAt: serverTimestamp(),
        });
        saldoDipotong = true;
      } else if (aturan?.potongSakit) {
        batch.update(ref, {
          sakitTerpakai: saldo.sakitTerpakai + opsi.pengajuan.jumlahHari,
          updatedAt: serverTimestamp(),
        });
        saldoDipotong = true;
      }
    } else if (aturan?.potongSaldo || aturan?.potongSakit) {
      // Kartu tahun itu belum disiapkan HR (mis. cuti Januari yang disetujui
      // di bulan Desember). Dulu potongannya diam-diam terlewat; sekarang
      // kartunya dibuat dari tanggal masuk lalu langsung dipotong, dalam batch
      // yang sama (19 Des 2026).
      const emp = await getDoc(doc(db, "employees", opsi.pengajuan.employeeId));
      const kartu = kartuSaldoBaru(
        {
          id: opsi.pengajuan.employeeId,
          name: opsi.pengajuan.employeeName,
          joinDate: emp.exists() ? (emp.data() as Employee).joinDate : undefined,
        },
        tahun
      );
      batch.set(ref, {
        ...kartu,
        tahunanTerpakai: aturan.potongSaldo ? opsi.pengajuan.jumlahHari : 0,
        sakitTerpakai: aturan.potongSakit ? opsi.pengajuan.jumlahHari : 0,
        catatan: `Dibuat otomatis saat menyetujui cuti, oleh ${opsi.oleh}`,
        updatedAt: serverTimestamp(),
      });
      saldoDipotong = true;
    }
  }

  batch.update(doc(db, "leaveRequests", opsi.pengajuan.id), {
    status: opsi.status,
    catatanKeputusan: opsi.catatan,
    diputuskanOleh: opsi.oleh,
    diputuskanPada: serverTimestamp(),
    saldoDipotong,
    updatedAt: serverTimestamp(),
    ...((opsi.tandaiDiketahuiJuga || bypass) && !opsi.pengajuan.diketahuiOleh
      ? { diketahuiOleh: opsi.oleh, diketahuiPada: serverTimestamp() }
      : {}),
    ...(bypass && !opsi.pengajuan.diperiksaOleh
      ? { diperiksaOleh: opsi.oleh, diperiksaPada: serverTimestamp() }
      : {}),
    ...(lewati ? { lewatiTahapOwner: true } : bypass ? { bypassOwner: true } : {}),
    ...(sendiri ? { setujuSendiri: true } : {}),
  });
  await batch.commit();
}

/** Pembatalan cuti yang sudah disetujui; saldonya dikembalikan. */
export async function batalkanPengajuan(pengajuan: PengajuanCuti, alasan: string, oleh: string) {
  const db = dbClient();
  const aturan = JENIS_CUTI[pengajuan.jenis];
  const tahun = Number(pengajuan.tanggalMulai.slice(0, 4));

  if (pengajuan.saldoDipotong) {
    const ref = doc(db, "leaveBalances", idSaldo(pengajuan.employeeId, tahun));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const saldo = snap.data() as SaldoCuti;
      if (aturan?.potongSaldo) {
        await updateDoc(ref, {
          tahunanTerpakai: Math.max(0, saldo.tahunanTerpakai - pengajuan.jumlahHari),
          updatedAt: serverTimestamp(),
        });
      } else if (aturan?.potongSakit) {
        await updateDoc(ref, {
          sakitTerpakai: Math.max(0, saldo.sakitTerpakai - pengajuan.jumlahHari),
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  await updateDoc(doc(db, "leaveRequests", pengajuan.id), {
    status: "DIBATALKAN" as StatusPengajuan,
    catatanKeputusan: `Dibatalkan oleh ${oleh}: ${alasan}`,
    saldoDipotong: false,
    updatedAt: serverTimestamp(),
  });
}

/** Pengajuan cuti seluruh bawahan seorang atasan. */
export function pantauCutiBawahan(
  atasanId: string,
  onData: (d: PengajuanCuti[]) => void,
  onGagal: () => void
) {
  return onSnapshot(
    query(collection(dbClient(), "leaveRequests"), where("atasanId", "==", atasanId)),
    (snap) => {
      const isi = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PengajuanCuti, "id">) }));
      isi.sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
      onData(isi);
    },
    onGagal
  );
}
