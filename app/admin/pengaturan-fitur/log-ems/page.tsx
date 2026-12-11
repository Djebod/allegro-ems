"use client";

import Link from "next/link";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import RiwayatPengaturanFitur from "@/components/RiwayatPengaturanFitur";

/* Sub-halaman Pengaturan fitur (11 Des 2026): log dipisah EMS / Allegro Project. */
export default function HalamanLogEms() {
  return (
    <Guard izinkan={["ADMIN", "FINANCE"]}>
      <Shell judul="Log Pengaturan Fitur EMS" keterangan="Siapa mengubah kolom data karyawan dan kolom tambahan, dan kapan." lebar>
        <Link href="/admin/pengaturan-fitur" className="mb-4 inline-block text-sm text-allegro-700 underline">
          ← Kembali ke Pengaturan fitur
        </Link>
        <RiwayatPengaturanFitur tab="karyawan" />
      </Shell>
    </Guard>
  );
}
