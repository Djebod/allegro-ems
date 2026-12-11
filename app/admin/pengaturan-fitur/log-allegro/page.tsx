"use client";

import Link from "next/link";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import RiwayatPengaturanFitur from "@/components/RiwayatPengaturanFitur";

/* Sub-halaman Pengaturan fitur (11 Des 2026): log dipisah EMS / Allegro Project. */
export default function HalamanLogAllegro() {
  return (
    <Guard izinkan={["ADMIN", "FINANCE"]}>
      <Shell judul="Log Pengaturan Fitur Allegro Project" keterangan="Siapa mengubah hak di aplikasi Allegro Project, dan kapan." lebar>
        <Link href="/admin/pengaturan-fitur" className="mb-4 inline-block text-sm text-allegro-700 underline">
          ← Kembali ke Pengaturan fitur
        </Link>
        <RiwayatPengaturanFitur tab="proyek" />
      </Shell>
    </Guard>
  );
}
