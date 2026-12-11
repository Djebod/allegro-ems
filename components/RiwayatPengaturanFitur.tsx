"use client";

import { useEffect, useMemo, useState } from "react";
import { pantauLogPengaturan, type LogPengaturanFitur } from "@/lib/data-pengaturan-fitur";
import { cocokLog, type SaringanLog } from "@/lib/pengaturan-fitur";
import { ekspor } from "@/lib/ekspor-log-pengaturan";

/* Riwayat Pengaturan fitur (11 Des 2026): siapa mengubah apa dan kapan,
   bisa dicari dan disaring. Lognya tambah-saja di rules. */

const NAMA_TAB: Record<string, string> = { karyawan: "Karyawan", proyek: "Allegro Project" };

function tanggalWIB(d?: Date): string {
  if (!d) return "";
  // en-CA memberi format YYYY-MM-DD; zona dikunci WIB (CLAUDE.md 5.1).
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function teksWaktu(d?: Date): string {
  if (!d) return "—";
  return d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const SARINGAN_KOSONG: SaringanLog = { kata: "", tab: "", dari: "", sampai: "" };

export default function RiwayatPengaturanFitur() {
  const [log, setLog] = useState<LogPengaturanFitur[]>([]);
  const [gagal, setGagal] = useState(false);
  const [s, setS] = useState<SaringanLog>(SARINGAN_KOSONG);
  const [buka, setBuka] = useState<string | null>(null);

  useEffect(
    () =>
      pantauLogPengaturan(
        (l) => {
          setLog(l);
          setGagal(false);
        },
        () => setGagal(true)
      ),
    []
  );

  const baris = useMemo(
    () =>
      log.map((r) => {
        const d = r.waktu?.toDate?.();
        return { ...r, tanggal: tanggalWIB(d), waktuTeks: teksWaktu(d) };
      }),
    [log]
  );
  const tampil = useMemo(() => baris.filter((r) => cocokLog(r, s)), [baris, s]);
  const pengubah = useMemo(() => [...new Set(log.map((r) => r.olehNama || r.olehEmail))].filter(Boolean), [log]);
  const disaring = JSON.stringify(s) !== JSON.stringify(SARINGAN_KOSONG);

  return (
    <section className="kartu">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">Riwayat perubahan</h2>
          <p className="mt-1 text-xs text-muted">
            Setiap Simpan tercatat: kapan, siapa, dan apa yang berubah. Tidak bisa diubah atau dihapus siapa pun.
            Menampilkan 1.000 perubahan terakhir.
          </p>
        </div>
        <button className="btn-ringan" disabled={!tampil.length} onClick={() => ekspor(tampil, NAMA_TAB)}>
          Unduh Excel
        </button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <input
          className="input-dasar lg:col-span-2"
          placeholder="Cari: nama, email, kolom, hak, peran, tanggal"
          value={s.kata}
          onChange={(e) => setS({ ...s, kata: e.target.value })}
          aria-label="Cari di riwayat"
          list="daftar-pengubah"
        />
        <datalist id="daftar-pengubah">
          {pengubah.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <select className="input-dasar" value={s.tab} onChange={(e) => setS({ ...s, tab: e.target.value })} aria-label="Tab">
          <option value="">Semua tab</option>
          {Object.entries(NAMA_TAB).map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
        <input type="date" className="input-dasar" value={s.dari} onChange={(e) => setS({ ...s, dari: e.target.value })} aria-label="Dari tanggal" title="Dari tanggal" />
        <input type="date" className="input-dasar" value={s.sampai} onChange={(e) => setS({ ...s, sampai: e.target.value })} aria-label="Sampai tanggal" title="Sampai tanggal" />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>
          {tampil.length} dari {log.length} perubahan
        </span>
        {disaring && (
          <button className="text-allegro-700 underline" onClick={() => setS(SARINGAN_KOSONG)}>
            Hapus saringan
          </button>
        )}
      </div>

      {gagal && <p className="mt-3 text-sm text-bahaya">Riwayat tidak bisa dibaca. Pastikan Firestore rules terbaru sudah di-Publish.</p>}

      <div className="mt-3 overflow-x-auto rounded-lg border border-line">
        <table className="tabel-padat">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Diubah oleh</th>
              <th>Tab</th>
              <th>Perubahan</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((r) => {
              const rinci = r.rincian?.length ? r.rincian : null;
              const terbuka = buka === r.id;
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{r.waktuTeks}</td>
                  <td>
                    <span className="font-semibold text-ink">{r.olehNama || "—"}</span>
                    <br />
                    <small className="text-muted">{r.olehEmail}</small>
                  </td>
                  <td className="whitespace-nowrap">{NAMA_TAB[r.pengaturanId] || r.pengaturanId}</td>
                  <td>
                    {terbuka && rinci ? (
                      <ul className="list-disc space-y-0.5 pl-4">
                        {rinci.map((x, i) => (
                          <li key={i}>{x}</li>
                        ))}
                      </ul>
                    ) : (
                      r.ringkasan
                    )}
                    {rinci && rinci.length > 1 && (
                      <button className="mt-1 block text-xs text-allegro-700 underline" onClick={() => setBuka(terbuka ? null : r.id)}>
                        {terbuka ? "Ringkas" : `Lihat rincian (${rinci.length} butir)`}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!tampil.length && (
              <tr>
                <td colSpan={4} className="text-center text-muted">
                  {log.length ? "Tidak ada perubahan yang cocok." : "Belum ada perubahan. Yang berlaku sekarang pengaturan bawaan."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
