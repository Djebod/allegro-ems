"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";

/* =========================================================
   LONCENG AJUAN DATA (16 Des 2026, permintaan Bang Syam)
   ---------------------------------------------------------
   Owner: jumlah ajuan perubahan NIK yang masih menunggu (Owner diberi
   tahu, Finance yang menyetujui). Finance: jumlah semua ajuan data yang
   menunggu. Tampil di kepala setiap halaman, menuju Ajuan data karyawan.
========================================================= */
export default function LoncengAjuan() {
  const { profile } = useAuth();
  const peran = profile?.role;
  const aktif = peran === "OWNER" || peran === "FINANCE";
  const [jumlah, setJumlah] = useState(0);

  useEffect(() => {
    if (!aktif) return;
    return onSnapshot(
      query(collection(dbClient(), "ajuanDataKaryawan"), where("status", "==", "MENUNGGU")),
      (snap) => {
        const daftar = snap.docs.map((d) => d.data() as { berubah?: string[] });
        setJumlah(
          peran === "OWNER"
            ? daftar.filter((a) => (a.berubah || []).includes("nik")).length
            : daftar.length
        );
      },
      () => setJumlah(0)
    );
  }, [aktif, peran]);

  if (!aktif || jumlah === 0) return null;
  const teks = peran === "OWNER" ? `${jumlah} ajuan NIK menunggu` : `${jumlah} ajuan data menunggu`;
  return (
    <Link
      href="/admin/karyawan/ajuan"
      title={teks}
      aria-label={teks}
      className="relative inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink hover:bg-surface"
    >
      <span aria-hidden>🔔</span>
      <span className="hidden sm:inline">{peran === "OWNER" ? "Ajuan NIK" : "Ajuan data"}</span>
      <span className="absolute -right-2 -top-2 min-w-[20px] rounded-full bg-red-600 px-1.5 text-center text-xs font-bold leading-5 text-white">
        {jumlah}
      </span>
    </Link>
  );
}
