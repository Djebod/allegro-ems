"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { simpanBatasKewenangan, teksBatas, type BatasKewenangan } from "@/lib/data-kewenangan";

/**
 * Kartu batas kewenangan persetujuan (arahan Ko Freddy, 5 Des 2026).
 * Dipasang di Kelola cuti dan Kelola lembur. Finance dan Owner yang mengisi.
 */
export default function KartuBatasKewenangan({ batas }: { batas: BatasKewenangan }) {
  const { profile, user } = useAuth();
  const bolehUbah = profile?.role === "FINANCE" || profile?.role === "OWNER";
  const [buka, setBuka] = useState(false);
  const [cuti, setCuti] = useState("");
  const [lembur, setLembur] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [salah, setSalah] = useState<string | null>(null);

  async function simpan() {
    if (!user || !profile) return;
    setSalah(null);
    const c = Number(cuti || 0);
    const l = Number(String(lembur || 0).replace(",", "."));
    if (!(c >= 0) || !(l >= 0)) return setSalah("Isi angka 0 atau lebih.");
    setSibuk(true);
    try {
      await simpanBatasKewenangan({
        batasCutiHari: c,
        batasLemburJam: l,
        lama: batas,
        olehUid: user.uid,
        olehNama: profile.name || "",
      });
      setBuka(false);
    } catch {
      setSalah("Gagal disimpan. Pastikan Firestore rules terbaru sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="kartu mb-4 !p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <p className="font-semibold text-ink">Batas kewenangan persetujuan</p>
          <p className="text-xs text-muted">
            Cuti/izin/sakit maks <b className="text-ink">{teksBatas(batas.batasCutiHari, "hari")}</b> · Lembur maks{" "}
            <b className="text-ink">{teksBatas(batas.batasLemburJam, "jam")}</b> per pengajuan. Di atas batas harus
            disetujui Owner.
            {batas.diubahOleh ? ` Diatur ${batas.diubahOleh}.` : ""}
          </p>
        </div>
        {bolehUbah && (
          <button
            className="btn-ringan"
            onClick={() => {
              setCuti(batas.batasCutiHari ? String(batas.batasCutiHari) : "");
              setLembur(batas.batasLemburJam ? String(batas.batasLemburJam) : "");
              setSalah(null);
              setBuka(true);
            }}
          >
            Ubah batas
          </button>
        )}
      </div>

      <Modal judul="Batas kewenangan persetujuan" terbuka={buka} onTutup={() => setBuka(false)}>
        <div className="space-y-4">
          <p className="text-xs text-muted">
            Pengajuan sampai batas ini boleh disetujui Finance/pengelola. Di atasnya hanya Owner yang bisa
            menyetujui; Finance bisa menolak atau meneruskannya ke Owner. Kosongkan (0) bila tanpa batas. Setiap
            perubahan batas tercatat.
          </p>
          <Field label="Cuti / izin / sakit: maksimal hari per pengajuan" bantuan="Contoh: 3 → pengajuan 4 hari ke atas perlu Owner.">
            <input className="input-dasar max-w-[8rem]" inputMode="numeric" value={cuti} onChange={(e) => setCuti(e.target.value.replace(/[^\d]/g, ""))} />
          </Field>
          <Field label="Lembur: maksimal jam per pengajuan" bantuan="Dihitung dari jam yang disetujui. Masuk hari libur tidak dibatasi.">
            <input className="input-dasar max-w-[8rem]" inputMode="decimal" value={lembur} onChange={(e) => setLembur(e.target.value.replace(/[^\d.,]/g, ""))} />
          </Field>
          {salah && <Pesan jenis="gagal" isi={salah} />}
          <button className="btn-utama w-full" disabled={sibuk} onClick={simpan}>
            {sibuk ? "Menyimpan…" : "Simpan batas"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
