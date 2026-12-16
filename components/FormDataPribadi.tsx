"use client";

import { useRef, useState } from "react";
import FotoKaryawan from "@/components/FotoKaryawan";
import { Field, Pesan } from "@/components/Field";
import { ajukanDataPribadi } from "@/lib/data-ajuan-data";
import { gantiFotoKaryawan } from "@/lib/data";
import { cloudinarySiap, unggahFoto, FOLDER_PROFIL } from "@/lib/cloudinary";
import { STATUS_PTKP } from "@/lib/constants";
import {
  KOLOM_SELALU_TERKUNCI,
  SEMUA_KOLOM,
  kolomBoleh,
  urutanTambahan,
  type KolomBawaan,
  type PengaturanKaryawan,
} from "@/lib/pengaturan-fitur";
import type { Employee } from "@/types";

/* Form Beranda → Data pribadi. Kolom yang bisa diisi mengikuti Pengaturan
   fitur (11 Des 2026); sisanya tampil terkunci. Perubahan lewat ajuan yang
   disetujui Finance — kecuali foto profil, yang langsung berganti, dan NIK
   yang selalu boleh diajukan (16 Des 2026). */

const FIELD_TEKS = ["nickname", "phone", "address", "tanggalLahir", "jenisKelamin", "npwp", "bpjsKesehatan", "bpjsKetenagakerjaan", "statusPtkp", "bankName", "bankAccountNumber", "bankAccountName"];

function awal(k: Employee): Record<string, string> {
  const e = k as unknown as Record<string, unknown>;
  return Object.fromEntries(FIELD_TEKS.map((f) => [f, String(e[f] ?? "")]));
}

function Terkunci({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="text-sm">
      <p className="text-xs text-muted">{label} · hanya diubah Finance/Admin</p>
      <p className="font-medium text-ink">{nilai || "—"}</p>
    </div>
  );
}

export default function FormDataPribadi({
  karyawan,
  pengaturan,
  olehUid,
  olehEmail,
  onTerkirim,
}: {
  karyawan: Employee;
  pengaturan: PengaturanKaryawan;
  olehUid: string;
  olehEmail: string;
  onTerkirim: (pesan: string) => void;
}) {
  const [isi, setIsi] = useState<Record<string, string>>(() => awal(karyawan));
  const [nik, setNik] = useState(String(karyawan.nik || ""));
  const [fotoKini, setFotoKini] = useState<string | undefined>(karyawan.profilePhotoUrl || undefined);
  const [pesanFoto, setPesanFoto] = useState<string | null>(null);
  const [tambahan, setTambahan] = useState<Record<string, string>>(() => ({ ...(karyawan.tambahan || {}) }));
  const [fotoBaru, setFotoBaru] = useState<{ url: string; publicId: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [salah, setSalah] = useState<string | null>(null);
  const berkas = useRef<HTMLInputElement>(null);

  const kolom = (k: string) => SEMUA_KOLOM.find((c) => c.kunci === k) as KolomBawaan;
  const boleh = (k: string) => kolomBoleh(pengaturan.bolehAjukan, kolom(k));
  const ubah = (f: string, v: string) => setIsi((s) => ({ ...s, [f]: v }));

  const tambahanTampil = urutanTambahan(pengaturan).filter(([, k]) => k.aktif && k.terlihat);
  const adaYangBisa =
    SEMUA_KOLOM.some((k) => kolomBoleh(pengaturan.bolehAjukan, k)) || pengaturan.tambahanBolehAjukan.length > 0;
  const terkunciLain = SEMUA_KOLOM.filter((k) => !kolomBoleh(pengaturan.bolehAjukan, k) && k.kunci !== "foto").map((k) => k.label);

  function teks(k: string, opsi?: { inputMode?: "tel" | "numeric"; saring?: (v: string) => string }) {
    const c = kolom(k);
    const f = c.field[0];
    if (!boleh(k)) return <Terkunci label={c.label} nilai={isi[f]} />;
    return (
      <Field label={c.label}>
        <input
          className="input-dasar"
          inputMode={opsi?.inputMode}
          value={isi[f]}
          onChange={(e) => ubah(f, opsi?.saring ? opsi.saring(e.target.value) : e.target.value)}
        />
      </Field>
    );
  }

  async function kirim() {
    setSalah(null);
    setSibuk(true);
    try {
      const berubah = await ajukanDataPribadi({
        karyawan,
        pengaturan,
        baru: { ...isi, nik },
        tambahanBaru: tambahan,
        olehUid,
        olehEmail,
      });
      onTerkirim(
        berubah.length ? "Perubahan data terkirim dan menunggu persetujuan Finance." : "Tidak ada data yang berubah."
      );
    } catch (e) {
      setSalah(e instanceof Error ? e.message : "Data gagal disimpan.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-4">
      {salah && <Pesan jenis="gagal" isi={salah} />}

      <div className="flex items-center gap-4">
        <FotoKaryawan nama={karyawan.name} url={fotoBaru?.url || fotoKini} px={64} />
        <div>
            <input
              ref={berkas}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setSibuk(true);
                try {
                  const hasil = await unggahFoto(file, FOLDER_PROFIL);
                  // Foto profil langsung berganti, tanpa ajuan (16 Des 2026).
                  await gantiFotoKaryawan(karyawan.id, hasil.url, hasil.publicId, olehEmail);
                  setFotoKini(hasil.url);
                  setFotoBaru(null);
                  setPesanFoto("Foto profil sudah diganti.");
                } catch (err) {
                  setSalah(err instanceof Error ? err.message : "Foto gagal diunggah.");
                } finally {
                  setSibuk(false);
                  if (berkas.current) berkas.current.value = "";
                }
              }}
            />
            <button className="btn-ringan" disabled={sibuk || !cloudinarySiap()} onClick={() => berkas.current?.click()}>
              Ganti foto profil
            </button>
            {pesanFoto ? (
              <p className="mt-1 text-xs text-emerald-700">{pesanFoto}</p>
            ) : (
              <p className="mt-1 text-xs text-muted">Langsung berganti, tanpa persetujuan.</p>
            )}
          </div>
      </div>

      <Field
        label="NIK"
        bantuan="16 angka sesuai KTP. Perubahan NIK perlu disetujui Finance dan diberitahukan ke Owner; NIK lama tetap tercatat."
      >
        <input
          className="input-dasar"
          inputMode="numeric"
          maxLength={16}
          value={nik}
          onChange={(e) => setNik(e.target.value.replace(/\D/g, "").slice(0, 16))}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        {teks("nickname")}
        {teks("phone", { inputMode: "tel" })}
        {boleh("tanggalLahir") ? (
          <Field label="Tanggal lahir">
            <input type="date" className="input-dasar" value={isi.tanggalLahir} onChange={(e) => ubah("tanggalLahir", e.target.value)} />
          </Field>
        ) : (
          <Terkunci label="Tanggal lahir" nilai={isi.tanggalLahir} />
        )}
        {boleh("jenisKelamin") ? (
          <Field label="Jenis kelamin">
            <select className="input-dasar" value={isi.jenisKelamin} onChange={(e) => ubah("jenisKelamin", e.target.value)}>
              <option value="">—</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </Field>
        ) : (
          <Terkunci
            label="Jenis kelamin"
            nilai={isi.jenisKelamin === "L" ? "Laki-laki" : isi.jenisKelamin === "P" ? "Perempuan" : ""}
          />
        )}
      </div>

      {boleh("address") ? (
        <Field label="Alamat">
          <textarea className="input-dasar" rows={3} value={isi.address} onChange={(e) => ubah("address", e.target.value)} />
        </Field>
      ) : (
        <Terkunci label="Alamat" nilai={isi.address} />
      )}

      <div className="rounded-lg border border-line p-4">
        <p className="mb-1 text-sm font-medium text-ink">Rekening penerima gaji</p>
        {boleh("rekening") ? (
          <>
            <p className="mb-3 text-xs text-muted">
              Isi sesuai buku tabungan. Gaji ditransfer ke rekening ini, jadi periksa angkanya dua kali. Setiap
              perubahan perlu disetujui Finance dan tercatat waktunya.
            </p>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama bank">
                  <input className="input-dasar" value={isi.bankName} onChange={(e) => ubah("bankName", e.target.value)} placeholder="BCA" />
                </Field>
                <Field label="Nomor rekening">
                  <input
                    className="input-dasar"
                    inputMode="numeric"
                    value={isi.bankAccountNumber}
                    onChange={(e) => ubah("bankAccountNumber", e.target.value.replace(/[^\d-]/g, ""))}
                  />
                </Field>
              </div>
              <Field label="Atas nama" bantuan="Nama pemilik rekening persis seperti di buku tabungan.">
                <input className="input-dasar" value={isi.bankAccountName} onChange={(e) => ubah("bankAccountName", e.target.value)} />
              </Field>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink">
            {isi.bankAccountNumber ? `${isi.bankName} ${isi.bankAccountNumber} a.n. ${isi.bankAccountName}` : "—"}
            <span className="block text-xs text-muted">Rekening hanya diubah Finance. Hubungi Finance bila keliru.</span>
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {teks("npwp", { inputMode: "numeric" })}
        {boleh("statusPtkp") ? (
          <Field label="Status PTKP">
            <select className="input-dasar" value={isi.statusPtkp} onChange={(e) => ubah("statusPtkp", e.target.value)}>
              <option value="">—</option>
              {STATUS_PTKP.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Terkunci label="Status PTKP" nilai={isi.statusPtkp} />
        )}
        {teks("bpjsKesehatan", { inputMode: "numeric" })}
        {teks("bpjsKetenagakerjaan", { inputMode: "numeric" })}
      </div>

      {tambahanTampil.length > 0 && (
        <div className="rounded-lg border border-line p-4">
          <p className="mb-3 text-sm font-medium text-ink">Data lainnya</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {tambahanTampil.map(([id, k]) => {
              const v = tambahan[id] || "";
              if (!pengaturan.tambahanBolehAjukan.includes(id)) return <Terkunci key={id} label={k.label} nilai={v} />;
              const set = (x: string) => setTambahan((s) => ({ ...s, [id]: x }));
              return (
                <Field key={id} label={k.label}>
                  {k.jenis === "PILIHAN" ? (
                    <select className="input-dasar" value={v} onChange={(e) => set(e.target.value)}>
                      <option value="">—</option>
                      {(k.pilihan || []).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="input-dasar"
                      type={k.jenis === "TANGGAL" ? "date" : "text"}
                      inputMode={k.jenis === "ANGKA" ? "decimal" : undefined}
                      value={v}
                      onChange={(e) => set(e.target.value)}
                    />
                  )}
                </Field>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-lg bg-surface p-3 text-xs text-muted">
        <p className="font-semibold text-ink">Yang hanya bisa diubah Finance/Admin</p>
        <p className="mt-1">
          {[...KOLOM_SELALU_TERKUNCI.filter((x) => x !== "NIK"), ...terkunciLain].join(", ")}. Kalau ada yang keliru, hubungi Finance.
        </p>
      </div>

      {(adaYangBisa || nik !== String(karyawan.nik || "")) && (
        <button className="btn-utama w-full" disabled={sibuk} onClick={kirim}>
          {sibuk ? "Menyimpan…" : "Ajukan perubahan"}
        </button>
      )}
    </div>
  );
}
