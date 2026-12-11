"use client";

import { useEffect, useMemo, useState } from "react";
import { Pesan } from "@/components/Field";
import {
  pantauAkunProyek,
  pantauPengaturanProyek,
  simpanPengaturanProyek,
  type AkunProyek,
} from "@/lib/data-pengaturan-fitur";
import {
  KATALOG_IZIN_PROYEK,
  LABEL_PERAN_PROYEK,
  PERAN_PROYEK,
  SEMUA_HAK,
  aturHakOrang,
  aturHakPeran,
  aturKelompokPeran,
  hakOrangMati,
  hakPeranAktif,
  normalPengaturanProyek,
  orangBerpengecualian,
  pengaturanProyekSama,
  ringkasPerubahanProyek,
  type PengaturanProyek,
} from "@/lib/izin-proyek";

/* Tab Allegro Project di Pengaturan fitur (11 Des 2026): matikan hak
   Allegro Project per peran atau per orang. Hanya mengurangi dari bawaan
   (lib/izin-proyek.ts). */

function Sel({ nyala, onUbah, label }: { nyala: boolean; onUbah: () => void; label: string }) {
  return (
    <button
      onClick={onUbah}
      aria-pressed={nyala}
      aria-label={label}
      title={label}
      className={`mx-auto flex h-6 w-6 items-center justify-center rounded text-sm font-bold ${
        nyala ? "border border-line text-allegro-700 hover:bg-allegro-50" : "bg-bahaya text-white"
      }`}
    >
      {nyala ? "✓" : "−"}
    </button>
  );
}

export default function TabIzinProyek({
  olehUid,
  olehNama,
  olehEmail,
  onPesan,
}: {
  olehUid: string;
  olehNama: string;
  olehEmail: string;
  onPesan: (p: { isi: string; jenis: "gagal" | "berhasil" }) => void;
}) {
  const [tersimpan, setTersimpan] = useState<PengaturanProyek | null>(null);
  const [draf, setDraf] = useState<PengaturanProyek>(() => normalPengaturanProyek(null));
  const [akun, setAkun] = useState<AkunProyek[] | null>(null);
  const [cari, setCari] = useState("");
  const [peranSaring, setPeranSaring] = useState("");
  const [uidPilih, setUidPilih] = useState("");
  const [sibuk, setSibuk] = useState(false);

  useEffect(
    () =>
      pantauPengaturanProyek((p) => {
        setTersimpan((lama) => {
          setDraf((d) => (lama === null || pengaturanProyekSama(d, lama) ? p : d));
          return p;
        });
      }),
    []
  );
  useEffect(() => pantauAkunProyek(setAkun, () => setAkun(null)), []);

  const peranTampil = peranSaring ? [peranSaring] : [...PERAN_PROYEK];
  const kelompokTampil = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return KATALOG_IZIN_PROYEK.map((g) => ({
      ...g,
      hak: g.hak.filter(
        (h) =>
          (!k || `${h.label} ${h.izin} ${g.judul}`.toLowerCase().includes(k)) &&
          (!peranSaring || (h.peran as string[]).includes(peranSaring))
      ),
    })).filter((g) => g.hak.length);
  }, [cari, peranSaring]);

  const namaUid = (uid: string) => {
    const a = akun?.find((x) => x.uid === uid);
    return a ? a.nama || a.email : uid;
  };
  const akunPilih = akun?.find((a) => a.uid === uidPilih) || null;
  const hakAkunPilih = akunPilih ? SEMUA_HAK.filter((h) => (h.peran as string[]).includes(akunPilih.roleProyek)) : [];
  const berubah = !!tersimpan && !pengaturanProyekSama(draf, tersimpan);
  const jumlahMati = draf.matiPeran.length + draf.matiOrang.length;

  async function simpan() {
    if (!tersimpan) return;
    const ringkas = ringkasPerubahanProyek(tersimpan, draf, namaUid);
    if (!window.confirm(`Simpan pengaturan Allegro Project?\n\n${ringkas}\n\nBerlaku begitu halaman Allegro Project dibuka/dimuat ulang. Tercatat di riwayat.`)) return;
    setSibuk(true);
    try {
      await simpanPengaturanProyek({ lama: tersimpan, baru: draf, namaUid, olehUid, olehNama, olehEmail });
      setTersimpan(draf);
      onPesan({ isi: "Pengaturan Allegro Project tersimpan.", jenis: "berhasil" });
    } catch {
      onPesan({ isi: "Gagal menyimpan. Pastikan Firestore rules v27 sudah di-Publish.", jenis: "gagal" });
    } finally {
      setSibuk(false);
    }
  }

  if (!tersimpan) return <p className="text-muted">Memuat…</p>;

  return (
    <>
      <div className="mb-4 rounded-lg border border-kuning-400 bg-kuning-400/10 p-3 text-sm text-ink">
        <p className="font-semibold">Hanya bisa mengurangi hak</p>
        <p className="mt-1 text-muted">
          Hak bawaan tiap peran mengikuti aplikasi Allegro Project. Di sini hak itu bisa <b>dimatikan</b> untuk satu
          peran atau satu orang, tidak bisa ditambah. Yang dimatikan disembunyikan dari menu, tombol, dan halaman
          Allegro Project; penjagaan datanya tetap mengikuti peran. Super Admin selalu punya semua hak.
        </p>
      </div>

      {/* ---------- Per peran ---------- */}
      <section className="kartu mb-4">
        <h2 className="text-lg font-bold text-ink">Hak per peran</h2>
        <p className="mt-1 text-sm text-muted">✓ = boleh (bawaan), merah = dimatikan, titik = memang tidak punya hak ini.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            className="input-dasar w-full sm:w-72"
            placeholder="Cari hak, mis. PO, RAB, kasbon"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
          <select className="input-dasar w-full sm:w-56" value={peranSaring} onChange={(e) => setPeranSaring(e.target.value)} aria-label="Tampilkan peran">
            <option value="">Semua peran</option>
            {PERAN_PROYEK.map((p) => (
              <option key={p} value={p}>
                {LABEL_PERAN_PROYEK[p]}
              </option>
            ))}
          </select>
        </div>

        {kelompokTampil.map((g) => (
          <div key={g.id} className="mt-5">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-semibold text-ink">{g.judul}</h3>
              <span className="hidden h-px flex-1 bg-line sm:block" />
              <div className="flex w-full overflow-hidden rounded-lg border border-line text-xs sm:w-auto">
                <button
                  className="flex-1 px-3 py-1.5 text-muted hover:bg-surface"
                  onClick={() => {
                    const asli = KATALOG_IZIN_PROYEK.find((x) => x.id === g.id)!;
                    setDraf((d) =>
                      peranSaring
                        ? asli.hak.filter((h) => (h.peran as string[]).includes(peranSaring)).reduce((a, h) => aturHakPeran(a, h.izin, peranSaring, true), d)
                        : aturKelompokPeran(d, asli, true)
                    );
                  }}
                >
                  ✓ Izinkan semua
                </button>
                <button
                  className="flex-1 border-l border-line px-3 py-1.5 text-bahaya hover:bg-red-50"
                  onClick={() => {
                    const asli = KATALOG_IZIN_PROYEK.find((x) => x.id === g.id)!;
                    setDraf((d) =>
                      peranSaring
                        ? asli.hak.filter((h) => (h.peran as string[]).includes(peranSaring)).reduce((a, h) => aturHakPeran(a, h.izin, peranSaring, false), d)
                        : aturKelompokPeran(d, asli, false)
                    );
                  }}
                >
                  − Larang semua
                </button>
              </div>
            </div>
            <div className="mt-2 overflow-x-auto rounded-lg border border-line">
              <table className="tabel-padat tetap-tabel min-w-max">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-white">Hak</th>
                    {peranTampil.map((p) => (
                      <th key={p} className="text-center text-xs">
                        {LABEL_PERAN_PROYEK[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {g.hak.map((h) => (
                    <tr key={h.izin}>
                      <td className="sticky left-0 z-10 bg-white">
                        <span className="font-medium text-ink">{h.label}</span>
                        <br />
                        <small className="text-muted">{h.izin}</small>
                      </td>
                      {peranTampil.map((p) => (
                        <td key={p} className="text-center">
                          {(h.peran as string[]).includes(p) ? (
                            <Sel
                              nyala={hakPeranAktif(draf, h, p)}
                              label={`${h.label} — ${LABEL_PERAN_PROYEK[p]}`}
                              onUbah={() => setDraf((d) => aturHakPeran(d, h.izin, p, !hakPeranAktif(d, h, p)))}
                            />
                          ) : (
                            <span className="text-muted">·</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {!kelompokTampil.length && <p className="mt-4 text-sm text-muted">Tidak ada hak yang cocok.</p>}
      </section>

      {/* ---------- Per orang ---------- */}
      <section className="kartu mb-4">
        <h2 className="text-lg font-bold text-ink">Pengecualian per orang</h2>
        <p className="mt-1 text-sm text-muted">
          Matikan hak tertentu untuk satu akun saja, tanpa mengubah perannya. Berlaku di atas pengaturan per peran.
        </p>
        {akun === null ? (
          <p className="mt-3 text-sm text-muted">
            Daftar akun hanya bisa dibaca Admin. Pengecualian yang sudah ada tetap berlaku
            {draf.matiOrang.length ? ` (${orangBerpengecualian(draf).length} akun)` : ""}.
          </p>
        ) : (
          <>
            <select className="input-dasar mt-3 w-full sm:w-96" value={uidPilih} onChange={(e) => setUidPilih(e.target.value)} aria-label="Pilih akun">
              <option value="">Pilih akun…</option>
              {akun
                .filter((a) => a.roleProyek !== "SUPER_ADMIN")
                .map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.nama || a.email} — {LABEL_PERAN_PROYEK[a.roleProyek] || a.roleProyek}
                    {orangBerpengecualian(draf).includes(a.uid) ? " (ada pengecualian)" : ""}
                  </option>
                ))}
            </select>

            {akunPilih && (
              <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {hakAkunPilih.map((h) => {
                  const lewatPeran = !hakPeranAktif(draf, h, akunPilih.roleProyek);
                  const mati = hakOrangMati(draf, akunPilih.uid, h.izin);
                  return (
                    <button
                      key={h.izin}
                      disabled={lewatPeran}
                      className={`flex items-center gap-2 text-left text-sm disabled:opacity-50 ${mati ? "font-semibold text-bahaya" : "text-muted"}`}
                      onClick={() => setDraf((d) => aturHakOrang(d, akunPilih.uid, h.izin, mati))}
                      title={lewatPeran ? "Sudah dimatikan untuk perannya" : undefined}
                    >
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-bold ${
                          mati || lewatPeran ? "bg-bahaya text-white" : "border border-line text-allegro-700"
                        }`}
                      >
                        {mati || lewatPeran ? "−" : "✓"}
                      </span>
                      {h.label}
                    </button>
                  );
                })}
                {!hakAkunPilih.length && <p className="text-sm text-muted">Peran ini tidak punya hak yang bisa diatur.</p>}
              </div>
            )}

            {orangBerpengecualian(draf).length > 0 && (
              <div className="mt-4 text-sm">
                <p className="font-medium text-ink">Akun dengan pengecualian</p>
                <ul className="mt-1 space-y-1">
                  {orangBerpengecualian(draf).map((uid) => (
                    <li key={uid} className="flex flex-wrap items-center gap-2">
                      <button className="text-allegro-700 underline" onClick={() => setUidPilih(uid)}>
                        {namaUid(uid)}
                      </button>
                      <span className="text-xs text-muted">
                        {draf.matiOrang.filter((k) => k.startsWith(`${uid}|`)).length} hak dimatikan
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      <div className="sticky bottom-0 z-10 mb-4 flex flex-wrap gap-2 rounded-lg border border-line bg-white p-3 shadow">
        <button
          className="btn-ringan"
          disabled={sibuk || jumlahMati === 0}
          title="Semua hak kembali ke bawaan peran, termasuk pengecualian per orang."
          onClick={() => setDraf(normalPengaturanProyek(null))}
        >
          Kembalikan ke bawaan
        </button>
        <button className="btn-ringan" disabled={sibuk || !berubah} onClick={() => setDraf(tersimpan)}>
          Batalkan perubahan
        </button>
        <span className="self-center text-xs text-muted">{jumlahMati} hak dimatikan</span>
        <button className="btn-utama w-full sm:ml-auto sm:w-auto" disabled={sibuk || !berubah} onClick={simpan}>
          {sibuk ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </>
  );
}
