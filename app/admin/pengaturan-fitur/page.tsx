"use client";

import { useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import TabIzinProyek from "@/components/TabIzinProyek";
import { useAuth } from "@/lib/auth";
import {
  pantauLogPengaturan,
  pantauPengaturanKaryawan,
  simpanPengaturanKaryawan,
  type LogPengaturanFitur,
} from "@/lib/data-pengaturan-fitur";
import {
  BATAS_KOLOM_TAMBAHAN,
  KELOMPOK_KOLOM_KARYAWAN,
  KOLOM_SELALU_TERKUNCI,
  LABEL_JENIS_TAMBAHAN,
  PENGATURAN_KARYAWAN_BAWAAN,
  aturKelompok,
  aturKolom,
  bacaPilihan,
  idKolomTambahan,
  kolomBoleh,
  normalPengaturanKaryawan,
  pengaturanSama,
  ringkasPerubahan,
  urutanTambahan,
  type JenisKolomTambahan,
  type KolomTambahan,
  type PengaturanKaryawan,
} from "@/lib/pengaturan-fitur";

/* Pengaturan fitur (11 Des 2026, permintaan Bang Syam): bentuknya meniru
   "Feature Configuration" — kolom mana yang boleh diajukan karyawan, dan
   kolom tambahan. Admin/Finance; rules menegakkan isinya. */

const TAB = [
  { id: "karyawan", label: "Karyawan", siap: true },
  { id: "proyek", label: "Allegro Project", siap: true },
  { id: "payroll", label: "Payroll", siap: false },
  { id: "absensi", label: "Absensi", siap: false },
  { id: "cuti", label: "Cuti", siap: false },
];

/* ---------- ikon kecil ---------- */
function Ikon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}
const IKON_CENTANG = "M9 11l3 3 8-8M20 12v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1h11";
const IKON_GEMBOK = "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z";
const IKON_GEMBOK_BUKA = "M6 11V8a6 6 0 0111.5-2.3M5 11h14v10H5z";
const IKON_MATA = "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 15a3 3 0 100-6 3 3 0 000 6z";
const IKON_MATA_TUTUP = "M3 3l18 18M10.6 6.1A10 10 0 0112 6c7 0 11 6 11 6a17 17 0 01-3.3 3.9M6.2 6.6C3.2 8.4 1 12 1 12s4 7 11 7a10 10 0 004.6-1.1";
const IKON_PENSIL = "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4";
const IKON_TAMBAH = "M12 5v14M5 12h14";

function Saklar({ nyala, onUbah, label }: { nyala: boolean; onUbah: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={nyala}
      aria-label={label}
      title={label}
      onClick={onUbah}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${nyala ? "bg-allegro-600" : "bg-gray-300"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${nyala ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function teksWaktu(w?: { toDate?: () => Date }): string {
  const d = w?.toDate?.();
  if (!d) return "—";
  return d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface FormKolom {
  id: string | null;
  label: string;
  jenis: JenisKolomTambahan;
  pilihan: string;
}

function Isi() {
  const { profile, user } = useAuth();
  const [tab, setTab] = useState("karyawan");
  const [tersimpan, setTersimpan] = useState<PengaturanKaryawan | null>(null);
  const [draf, setDraf] = useState<PengaturanKaryawan>(() => normalPengaturanKaryawan(null));
  const [log, setLog] = useState<LogPengaturanFitur[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ isi: string; jenis: "gagal" | "berhasil" } | null>(null);
  const [form, setForm] = useState<FormKolom | null>(null);
  const [salahForm, setSalahForm] = useState<string | null>(null);

  useEffect(
    () =>
      pantauPengaturanKaryawan((p) => {
        setTersimpan((lama) => {
          // Draf hanya ikut diperbarui kalau belum ada suntingan, supaya
          // perubahan orang lain tidak menimpa yang sedang diketik.
          setDraf((d) => (lama === null || pengaturanSama(d, lama) ? p : d));
          return p;
        });
      }),
    []
  );
  useEffect(() => pantauLogPengaturan(setLog, () => setLog([])), []);

  const berubah = !!tersimpan && !pengaturanSama(draf, tersimpan);
  const samaBawaan = pengaturanSama(
    { ...draf, kolomTambahan: {}, tambahanBolehAjukan: [] },
    PENGATURAN_KARYAWAN_BAWAAN
  );
  const daftarTambahan = useMemo(() => urutanTambahan(draf), [draf]);

  function ubahTambahan(id: string, isi: Partial<KolomTambahan>) {
    setDraf((d) => {
      const k = { ...d.kolomTambahan[id], ...isi };
      // Nonaktif atau tersembunyi = tidak bisa diajukan karyawan.
      const tba = !k.aktif || !k.terlihat ? d.tambahanBolehAjukan.filter((x) => x !== id) : d.tambahanBolehAjukan;
      return { ...d, kolomTambahan: { ...d.kolomTambahan, [id]: k }, tambahanBolehAjukan: tba };
    });
  }

  function aturAjuanTambahan(id: string) {
    setDraf((d) => {
      const k = d.kolomTambahan[id];
      const ada = d.tambahanBolehAjukan.includes(id);
      if (!ada && (!k.aktif || !k.terlihat)) return d;
      return { ...d, tambahanBolehAjukan: ada ? d.tambahanBolehAjukan.filter((x) => x !== id) : [...d.tambahanBolehAjukan, id] };
    });
  }

  function simpanForm() {
    if (!form) return;
    const label = form.label.trim();
    if (!label) return setSalahForm("Nama kolom wajib diisi.");
    if (label.length > 60) return setSalahForm("Nama kolom paling panjang 60 huruf.");
    const pilihan = bacaPilihan(form.pilihan);
    if (form.jenis === "PILIHAN" && pilihan.length < 2) return setSalahForm("Isi paling sedikit dua pilihan, satu per baris.");
    const dobel = Object.entries(draf.kolomTambahan).some(([id, k]) => id !== form.id && k.label.toLowerCase() === label.toLowerCase());
    if (dobel) return setSalahForm("Sudah ada kolom dengan nama ini.");
    if (form.id) {
      ubahTambahan(form.id, { label, jenis: form.jenis, pilihan: form.jenis === "PILIHAN" ? pilihan : undefined });
    } else {
      if (Object.keys(draf.kolomTambahan).length >= BATAS_KOLOM_TAMBAHAN) return setSalahForm(`Paling banyak ${BATAS_KOLOM_TAMBAHAN} kolom tambahan.`);
      const id = idKolomTambahan(label, Object.keys(draf.kolomTambahan));
      const urutan = Math.max(-1, ...Object.values(draf.kolomTambahan).map((k) => k.urutan)) + 1;
      setDraf((d) => ({
        ...d,
        kolomTambahan: {
          ...d.kolomTambahan,
          [id]: { label, jenis: form.jenis, ...(form.jenis === "PILIHAN" ? { pilihan } : {}), aktif: true, terlihat: false, urutan },
        },
      }));
    }
    setForm(null);
  }

  async function simpan() {
    if (!tersimpan || !user || !profile) return;
    const ringkas = ringkasPerubahan(tersimpan, draf);
    if (!window.confirm(`Simpan pengaturan?\n\n${ringkas}\n\nPerubahan ini tercatat di riwayat dan tidak bisa dihapus.`)) return;
    setSibuk(true);
    setPesan(null);
    try {
      await simpanPengaturanKaryawan({
        lama: tersimpan,
        baru: draf,
        olehUid: user.uid,
        olehNama: profile.name || "",
        olehEmail: user.email || "",
      });
      setTersimpan(draf);
      setPesan({ isi: "Pengaturan tersimpan dan langsung berlaku.", jenis: "berhasil" });
    } catch {
      setPesan({ isi: "Gagal menyimpan. Pastikan Firestore rules v26 sudah di-Publish.", jenis: "gagal" });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <div className="kartu mb-4 flex gap-2 overflow-x-auto !p-2">
        {TAB.map((t) => (
          <button
            key={t.id}
            className={`flex shrink-0 items-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === t.id ? "bg-allegro-600 text-white" : t.siap ? "text-ink hover:bg-surface" : "text-muted"
            }`}
            onClick={() => t.siap && setTab(t.id)}
            title={t.siap ? undefined : "Menyusul"}
            disabled={!t.siap}
          >
            {!t.siap && <Ikon d={IKON_GEMBOK} className="h-4 w-4" />}
            {t.label}
          </button>
        ))}
      </div>

      {pesan && (
        <div className="mb-4">
          <Pesan jenis={pesan.jenis} isi={pesan.isi} />
        </div>
      )}

      {tab === "proyek" && user && profile && (
        <TabIzinProyek
          olehUid={user.uid}
          olehNama={profile.name || ""}
          olehEmail={user.email || ""}
          onPesan={setPesan}
        />
      )}

      {tab !== "karyawan" ? null : !tersimpan ? (
        <p className="text-muted">Memuat…</p>
      ) : (
        <>
          {/* ---------- Boleh diajukan karyawan ---------- */}
          <section className="kartu mb-4">
            <h2 className="text-lg font-bold text-ink">Boleh diajukan karyawan</h2>
            <p className="mt-1 text-sm text-muted">
              Kolom bercentang boleh diubah karyawan dari Beranda → Data pribadi. Perubahannya tetap menunggu
              persetujuan Finance. Yang merah terkunci: hanya Finance/Admin yang mengubah.
            </p>

            {KELOMPOK_KOLOM_KARYAWAN.map((g) => (
              <div key={g.id} className="mt-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-semibold text-ink">{g.judul}</h3>
                  <span className="hidden h-px flex-1 bg-line sm:block" />
                  <div className="flex w-full overflow-hidden rounded-lg border border-line text-xs sm:w-auto">
                    <button
                      className="flex flex-1 items-center justify-center gap-1 px-3 py-1.5 text-muted hover:bg-surface"
                      onClick={() => setDraf((d) => ({ ...d, bolehAjukan: aturKelompok(d.bolehAjukan, g, true) }))}
                    >
                      <Ikon d={IKON_CENTANG} className="h-4 w-4" /> Izinkan semua
                    </button>
                    <button
                      className="flex flex-1 items-center justify-center gap-1 border-l border-line px-3 py-1.5 text-bahaya hover:bg-red-50"
                      onClick={() => setDraf((d) => ({ ...d, bolehAjukan: aturKelompok(d.bolehAjukan, g, false) }))}
                    >
                      <span className="inline-block h-4 w-4 rounded bg-bahaya text-center leading-4 text-white">−</span> Larang semua
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                  {g.kolom.map((k) => {
                    const boleh = kolomBoleh(draf.bolehAjukan, k);
                    return (
                      <button
                        key={k.kunci}
                        className={`flex items-center gap-2 text-left text-sm ${boleh ? "text-muted" : "font-semibold text-bahaya"}`}
                        onClick={() => setDraf((d) => ({ ...d, bolehAjukan: aturKolom(d.bolehAjukan, k, !boleh) }))}
                        aria-pressed={boleh}
                      >
                        {boleh ? (
                          <Ikon d={IKON_CENTANG} />
                        ) : (
                          <span className="inline-block h-5 w-5 shrink-0 rounded bg-bahaya text-center font-bold leading-5 text-white">−</span>
                        )}
                        {k.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="mt-5">
              <div className="flex items-center gap-3">
                <h3 className="font-semibold text-ink">Selalu terkunci</h3>
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {KOLOM_SELALU_TERKUNCI.map((x) => (
                  <span key={x} className="flex items-center gap-2 text-sm text-muted">
                    <Ikon d={IKON_GEMBOK} className="h-4 w-4" /> {x}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* ---------- Kolom tambahan ---------- */}
          <section className="kartu mb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-ink">Kolom tambahan</h2>
                <p className="mt-1 text-sm text-muted">
                  Data lain yang ingin dicatat per karyawan, mis. golongan darah atau ukuran seragam. Diisi di Data
                  karyawan → Ubah data.
                </p>
              </div>
              <button
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-allegro-50 text-allegro-700 hover:bg-allegro-100"
                aria-label="Tambah kolom"
                title="Tambah kolom"
                onClick={() => {
                  setSalahForm(null);
                  setForm({ id: null, label: "", jenis: "TEKS", pilihan: "" });
                }}
              >
                <Ikon d={IKON_TAMBAH} />
              </button>
            </div>

            {!daftarTambahan.length ? (
              <p className="mt-4 text-sm text-muted">Belum ada kolom tambahan.</p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {daftarTambahan.map(([id, k]) => {
                  const aju = draf.tambahanBolehAjukan.includes(id);
                  return (
                    <div key={id} className={`flex items-center gap-2 rounded-lg border border-line p-3 ${k.aktif ? "" : "bg-surface"}`}>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-medium ${k.aktif ? "text-ink" : "text-muted"}`} title={k.label}>
                          {k.label}
                        </p>
                        <p className="text-xs text-muted">
                          {LABEL_JENIS_TAMBAHAN[k.jenis]}
                          {!k.aktif && " · nonaktif"}
                        </p>
                      </div>
                      <button
                        className={`rounded-full p-2 ${aju ? "bg-allegro-50 text-allegro-700" : "text-pink-600"} disabled:opacity-40`}
                        title={aju ? "Karyawan boleh mengajukan" : "Karyawan tidak boleh mengajukan"}
                        aria-label={aju ? "Kunci dari karyawan" : "Izinkan karyawan mengajukan"}
                        disabled={!aju && (!k.aktif || !k.terlihat)}
                        onClick={() => aturAjuanTambahan(id)}
                      >
                        <Ikon d={aju ? IKON_GEMBOK_BUKA : IKON_GEMBOK} className="h-4 w-4" />
                      </button>
                      <button
                        className={`rounded-full p-2 ${k.terlihat ? "bg-allegro-50 text-allegro-700" : "bg-surface text-muted"}`}
                        title={k.terlihat ? "Tampil di Data pribadi karyawan" : "Tidak tampil ke karyawan"}
                        aria-label={k.terlihat ? "Sembunyikan dari karyawan" : "Tampilkan ke karyawan"}
                        onClick={() => ubahTambahan(id, { terlihat: !k.terlihat })}
                      >
                        <Ikon d={k.terlihat ? IKON_MATA : IKON_MATA_TUTUP} className="h-4 w-4" />
                      </button>
                      <Saklar nyala={k.aktif} label={k.aktif ? "Nonaktifkan" : "Aktifkan"} onUbah={() => ubahTambahan(id, { aktif: !k.aktif })} />
                      <button
                        className="rounded-full bg-allegro-50 p-2 text-allegro-700"
                        title="Ubah"
                        aria-label="Ubah kolom"
                        onClick={() => {
                          setSalahForm(null);
                          setForm({ id, label: k.label, jenis: k.jenis, pilihan: (k.pilihan || []).join("\n") });
                        }}
                      >
                        <Ikon d={IKON_PENSIL} className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-3 text-xs text-muted">
              🔒 boleh/tidak diajukan karyawan · 👁 tampil ke karyawan · saklar aktif. Kolom tidak bisa dihapus supaya isian
              lama tidak hilang; nonaktifkan saja. &quot;Tidak tampil&quot; hanya menyembunyikan dari layar karyawan.
            </p>
          </section>

          {/* ---------- Tombol simpan ---------- */}
          <div className="sticky bottom-0 z-10 mb-4 flex flex-wrap gap-2 rounded-lg border border-line bg-white p-3 shadow">
            <button
              className="btn-ringan"
              disabled={sibuk || samaBawaan}
              title="Kolom bawaan kembali seperti semula. Kolom tambahan tidak berubah."
              onClick={() => setDraf((d) => ({ ...d, bolehAjukan: [...PENGATURAN_KARYAWAN_BAWAAN.bolehAjukan] }))}
            >
              Kembalikan ke bawaan
            </button>
            <button className="btn-ringan" disabled={sibuk || !berubah} onClick={() => setDraf(tersimpan)}>
              Batalkan perubahan
            </button>
            <button className="btn-utama w-full sm:ml-auto sm:w-auto" disabled={sibuk || !berubah} onClick={simpan}>
              {sibuk ? "Menyimpan…" : "Simpan"}
            </button>
          </div>

        </>
      )}

      {/* ---------- Riwayat ---------- */}
      <section className="kartu">
        <h2 className="text-lg font-bold text-ink">Riwayat perubahan</h2>
        <p className="mt-1 text-xs text-muted">Tidak bisa diubah atau dihapus siapa pun. 200 perubahan terakhir.</p>
        <div className="mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="tabel-padat">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Tab</th>
                <th>Perubahan</th>
                <th>Diubah oleh</th>
              </tr>
            </thead>
            <tbody>
              {log.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{teksWaktu(r.waktu)}</td>
                  <td className="whitespace-nowrap">{r.pengaturanId === "proyek" ? "Allegro Project" : "Karyawan"}</td>
                  <td>{r.ringkasan}</td>
                  <td>
                    {r.olehNama}
                    <br />
                    <small className="text-muted">{r.olehEmail}</small>
                  </td>
                </tr>
              ))}
              {!log.length && (
                <tr>
                  <td colSpan={4} className="text-center text-muted">
                    Belum ada perubahan. Yang berlaku sekarang pengaturan bawaan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal judul={form?.id ? "Ubah kolom tambahan" : "Kolom tambahan baru"} terbuka={!!form} onTutup={() => setForm(null)}>
        {form && (
          <div className="space-y-4">
            {salahForm && <Pesan jenis="gagal" isi={salahForm} />}
            <Field label="Nama kolom" wajib>
              <input className="input-dasar" value={form.label} maxLength={60} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Golongan darah" />
            </Field>
            <Field label="Jenis isian" bantuan={form.id ? "Mengubah jenis tidak mengubah isian yang sudah ada." : undefined}>
              <select className="input-dasar" value={form.jenis} onChange={(e) => setForm({ ...form, jenis: e.target.value as JenisKolomTambahan })}>
                {(Object.keys(LABEL_JENIS_TAMBAHAN) as JenisKolomTambahan[]).map((j) => (
                  <option key={j} value={j}>
                    {LABEL_JENIS_TAMBAHAN[j]}
                  </option>
                ))}
              </select>
            </Field>
            {form.jenis === "PILIHAN" && (
              <Field label="Pilihan" wajib bantuan="Satu pilihan per baris.">
                <textarea className="input-dasar" rows={5} value={form.pilihan} onChange={(e) => setForm({ ...form, pilihan: e.target.value })} placeholder={"A\nB\nAB\nO"} />
              </Field>
            )}
            <p className="text-xs text-muted">Kolom baru mulai dalam keadaan aktif, tidak tampil ke karyawan. Tekan Simpan di bawah halaman supaya berlaku.</p>
            <button className="btn-utama w-full" onClick={simpanForm}>
              {form.id ? "Terapkan" : "Tambahkan"}
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function HalamanPengaturanFitur() {
  return (
    <Guard izinkan={["ADMIN", "FINANCE"]}>
      <Shell
        judul="Pengaturan Fitur"
        keterangan="Kolom data karyawan, kolom tambahan, dan hak di Allegro Project. Setiap perubahan tercatat."
        lebar
      >
        <Isi />
      </Shell>
    </Guard>
  );
}
