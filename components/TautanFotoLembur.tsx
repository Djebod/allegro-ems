"use client";

import { fotoKecil } from "@/lib/cloudinary";
import { jenisPengajuan } from "@/lib/lembur";
import type { PengajuanLembur } from "@/types";

type Foto = Pick<PengajuanLembur, "fotoMulaiUrl" | "fotoSelesaiUrl" | "jenis">;

function daftarFoto(p: Foto) {
  const libur = jenisPengajuan(p) === "MASUK_LIBUR";
  return [
    { url: p.fotoMulaiUrl, label: libur ? "foto masuk" : "foto mulai" },
    { url: p.fotoSelesaiUrl, label: libur ? "foto pulang" : "foto selesai" },
  ].filter((f): f is { url: string; label: string } => Boolean(f.url));
}

/** Tautan kecil di baris tabel riwayat. Tidak tampil apa-apa bila tidak ada foto. */
export default function TautanFotoLembur({ p }: { p: Foto }) {
  const foto = daftarFoto(p);
  if (foto.length === 0) return null;
  return (
    <p className="flex gap-2">
      {foto.map((f) => (
        <a
          key={f.label}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] underline decoration-line underline-offset-2"
        >
          {f.label}
        </a>
      ))}
    </p>
  );
}

/** Pratinjau foto di kotak keputusan, supaya pemutus tidak perlu membuka tab baru. */
export function FotoLemburBesar({ p }: { p: Foto }) {
  const foto = daftarFoto(p);
  if (foto.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      {foto.map((f) => (
        <a key={f.label} href={f.url} target="_blank" rel="noopener noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fotoKecil(f.url, 320)} alt={f.label} className="h-32 w-full rounded object-cover" />
          <span className="mt-1 block text-[11px] capitalize text-muted">{f.label}</span>
        </a>
      ))}
    </div>
  );
}
