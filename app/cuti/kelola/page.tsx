"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { semuaKaryawan } from "@/lib/data";
import {
  ambilHariLibur,
  pantauPengajuan,
  pantauSaldo,
  putuskanPengajuan,
  siapkanSaldo,
  sinkronJatahTahunan,
  tandaiSuratSakitDiterima,
  ubahSaldo,
} from "@/lib/data-cuti";
import { JENIS_CUTI, batasSuratSakit, jatahTahunanUntuk, sisaSakit, sisaTahunan } from "@/lib/cuti";
import KartuBatasKewenangan from "@/components/BatasKewenangan";
import {
  BATAS_KOSONG,
  cutiPerluOwner,
  pantauBatasKewenangan,
  teruskanKeOwner,
  type BatasKewenangan,
} from "@/lib/data-kewenangan";
import { tanggalPendek } from "@/lib/absensi";
import type { Employee, PengajuanCuti, SaldoCuti, StatusPengajuan } from "@/types";

function warnaStatus(s: StatusPengajuan) {
  if (s === "DISETUJUI") return "bg-green-100 text-green-800";
  if (s === "DITOLAK") return "bg-red-100 text-bahaya";
  if (s === "DIBATALKAN") return "bg-surface text-muted";
  return "bg-kuning-400/40 text-allegro-700";
}

function Isi() {
  const { profile } = useAuth();
  const tahun = new Date().getFullYear();

  const [tab, setTab] = useState<"PENGAJUAN" | "SALDO">("PENGAJUAN");
  const [pengajuan, setPengajuan] = useState<PengajuanCuti[]>([]);
  const [saldo, setSaldo] = useState<SaldoCuti[]>([]);
  const [karyawan, setKaryawan] = useState<Employee[]>([]);
  const [saring, setSaring] = useState<"DIAJUKAN" | "SEMUA" | StatusPengajuan>("DIAJUKAN");
  const [salah, setSalah] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const [putus, setPutus] = useState<PengajuanCuti | null>(null);
  const [catatan, setCatatan] = useState("");

  const [ubahSaldoUntuk, setUbahSaldoUntuk] = useState<SaldoCuti | null>(null);
  const [uJatah, setUJatah] = useState("");
  const [uPenyesuaian, setUPenyesuaian] = useState("");
  const [uCatatan, setUCatatan] = useState("");

  useEffect(() => {
    semuaKaryawan().then(setKaryawan).catch(() => {});
    const lepasP = pantauPengajuan(setPengajuan, () =>
      setSalah("Data pengajuan tidak bisa dibaca. Pastikan Security Rules terbaru sudah di-publish.")
    );
    const lepasS = pantauSaldo(tahun, setSaldo, () => {});
    return () => {
      lepasP();
      lepasS();
    };
  }, [tahun]);

  const terlihat = useMemo(
    () => (saring === "SEMUA" ? pengajuan : pengajuan.filter((p) => p.status === saring)),
    [pengajuan, saring]
  );

  /** Kartu yang jatahnya berbeda dengan hitungan dari tanggal masuk saat ini. */
  const jatahBeda = useMemo(
    () =>
      saldo
        .map((s) => {
          const k = karyawan.find((x) => x.id === s.employeeId);
          return k && k.status === "ACTIVE" && k.joinDate ? { s, k, jatah: jatahTahunanUntuk(k.joinDate, tahun) } : null;
        })
        .filter((x): x is { s: SaldoCuti; k: Employee; jatah: number } => !!x && x.jatah !== x.s.jatahTahunan),
    [saldo, karyawan, tahun]
  );

  /**
   * Cuti yang sudah diambil dan sisanya, supaya yang memutuskan tidak perlu
   * membuka tab Saldo (permintaan Ko Freddy, 10 Des 2026). Hanya untuk jenis
   * yang memotong saldo tahunan atau jatah sakit, dan hanya tahun berjalan:
   * saldo yang dimuat halaman ini hanya tahun ini.
   */
  function infoSaldo(p: PengajuanCuti) {
    const aturan = JENIS_CUTI[p.jenis];
    if (!aturan?.potongSaldo && !aturan?.potongSakit) return null;
    const tahunCuti = Number(p.tanggalMulai.slice(0, 4));
    if (tahunCuti !== tahun) return { teks: `saldo ${tahunCuti} belum ada`, kurang: false };
    const s = saldo.find((x) => x.employeeId === p.employeeId) || null;
    if (!s) return { teks: "belum punya kartu cuti", kurang: true };
    const sakit = !aturan.potongSaldo;
    const diambil = sakit ? s.sakitTerpakai : s.tahunanTerpakai;
    const sisa = sakit ? sisaSakit(s) : sisaTahunan(s);
    // Saldo baru dipotong saat disetujui, jadi pengajuan yang masih menunggu
    // belum termasuk di "diambil".
    const sesudah = p.status === "DIAJUKAN" ? sisa - (p.jumlahHari || 0) : null;
    return {
      teks: `${sakit ? "sakit " : ""}diambil ${diambil} · sisa ${sisa} hari`,
      sesudah,
      kurang: sesudah !== null && sesudah < 0,
      sakit,
      diambil,
      sisa,
      jatah: sakit ? s.jatahSakit : s.jatahTahunan + s.penyesuaian,
    };
  }

  const belumPunyaSaldo = useMemo(
    () =>
      karyawan.filter(
        (k) => k.status === "ACTIVE" && !saldo.some((s) => s.employeeId === k.id)
      ),
    [karyawan, saldo]
  );

  // Tahap "Diketahui" milik atasan langsung; HR/Admin hanya cadangan
  // (belum ada HRD, 10 Okt 2026). Owner tidak bisa melompatinya.
  // Finance (Firda) ikut sebagai cadangan sejak 27 Okt 2026.
  const bolehCadangan = profile?.role === "HR" || profile?.role === "ADMIN" || profile?.role === "FINANCE";
  const [tandaiJuga, setTandaiJuga] = useState(false);
  const sudahDiketahui = !!putus?.diketahuiOleh;
  const bolehSetujui = sudahDiketahui || (bolehCadangan && tandaiJuga);

  // Strata kewenangan (arahan Ko Freddy, 5 Des 2026): di atas batas → Owner.
  // Tidak ada yang bisa memutuskan pengajuannya sendiri.
  const [batas, setBatas] = useState<BatasKewenangan>(BATAS_KOSONG);
  useEffect(() => pantauBatasKewenangan(setBatas), []);
  const [catatanTeruskan, setCatatanTeruskan] = useState("");
  const milikSendiri = (p: PengajuanCuti) => !!profile?.employeeId && p.employeeId === profile.employeeId;
  const perluOwner = !!putus && cutiPerluOwner(putus.jumlahHari, batas, profile?.role);
  const sendiriPutus = !!putus && milikSendiri(putus);

  async function teruskan(p: PengajuanCuti) {
    setSibuk(true);
    setSalah(null);
    try {
      await teruskanKeOwner("leaveRequests", p.id, profile?.email || "", catatanTeruskan);
      setPutus(null);
      setPesan("Pengajuan diteruskan ke Owner untuk disetujui.");
    } catch {
      setSalah("Gagal diteruskan. Pastikan Firestore rules terbaru sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  async function simpanKeputusan(status: "DISETUJUI" | "DITOLAK") {
    if (!putus) return;
    setSibuk(true);
    setSalah(null);
    try {
      await putuskanPengajuan({
        pengajuan: putus,
        status,
        catatan: catatan.trim(),
        oleh: profile?.email || "",
        tandaiDiketahuiJuga: bolehCadangan && tandaiJuga,
      });
      setPutus(null);
      setCatatan("");
      setTandaiJuga(false);
      setPesan(
        status === "DISETUJUI"
          ? "Pengajuan disetujui. Saldo cuti sudah dipotong bila jenisnya memotong."
          : "Pengajuan ditolak."
      );
    } catch {
      setSalah("Keputusan gagal disimpan.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <KartuBatasKewenangan batas={batas} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          className={tab === "PENGAJUAN" ? "btn-utama" : "btn-ringan"}
          onClick={() => setTab("PENGAJUAN")}
        >
          Pengajuan
        </button>
        <button
          className={tab === "SALDO" ? "btn-utama" : "btn-ringan"}
          onClick={() => setTab("SALDO")}
        >
          Saldo cuti {tahun}
        </button>
        <Link href="/hari-libur" className="btn-ringan">
          Hari libur
        </Link>

        {tab === "PENGAJUAN" && (
          <select
            className="input-dasar w-full sm:ml-auto sm:w-auto sm:max-w-[12rem]"
            value={saring}
            onChange={(e) => setSaring(e.target.value as typeof saring)}
          >
            <option value="DIAJUKAN">Menunggu keputusan</option>
            <option value="DISETUJUI">Disetujui</option>
            <option value="DITOLAK">Ditolak</option>
            <option value="DIBATALKAN">Dibatalkan</option>
            <option value="SEMUA">Semua</option>
          </select>
        )}
      </div>

      {salah && (
        <div className="mb-4">
          <Pesan jenis="gagal" isi={salah} />
        </div>
      )}
      {pesan && !salah && (
        <div className="mb-4">
          <Pesan jenis="berhasil" isi={pesan} />
        </div>
      )}

      {tab === "PENGAJUAN" ? (
        terlihat.length === 0 ? (
          <div className="kartu text-center">
            <p className="text-sm text-muted">Tidak ada pengajuan pada saringan ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="tabel-padat">
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th>Divisi</th>
                  <th>Jenis</th>
                  <th>Tanggal</th>
                  <th className="text-right">Hari</th>
                  <th>Saldo cuti</th>
                  <th>Alasan</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {terlihat.map((p) => (
                  <tr key={p.id}>
                    <td className="max-w-[170px]">
                      <p className="truncate font-semibold text-ink" title={p.employeeName}>
                        {p.employeeName}
                      </p>
                      <p className="text-[10px] text-muted">{p.employeeId}</p>
                    </td>
                    <td className="text-muted">{p.divisi || "—"}</td>
                    <td>
                      {JENIS_CUTI[p.jenis]?.label || p.jenis}
                      {p.mendesak && (
                        <span
                          className="ml-1 inline-block h-2 w-2 rounded-full bg-kuning-500 align-middle"
                          title="Diajukan sebagai keadaan mendesak"
                        />
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {tanggalPendek(p.tanggalMulai)}
                      {p.tanggalSelesai !== p.tanggalMulai &&
                        ` – ${tanggalPendek(p.tanggalSelesai)}`}
                      {p.jamKeluar && ` · ${p.jamKeluar}–${p.jamKembali}`}
                    </td>
                    <td className="text-right">{p.jumlahHari || "—"}</td>
                    <td className="whitespace-nowrap text-xs">
                      {(() => {
                        const info = infoSaldo(p);
                        if (!info) return <span className="text-muted">—</span>;
                        return (
                          <>
                            <span className="text-ink">{info.teks}</span>
                            {info.sesudah !== undefined && info.sesudah !== null && (
                              <span className={`block text-[10px] ${info.kurang ? "font-semibold text-red-700" : "text-muted"}`}>
                                sisa {info.sesudah} hari bila disetujui
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </td>
                    <td className="max-w-[240px]">
                      <p className="truncate text-muted" title={p.alasan}>
                        {p.alasan}
                      </p>
                      {p.lampiranUrl && (
                        <a
                          href={p.lampiranUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] underline decoration-line underline-offset-2"
                        >
                          lihat lampiran
                        </a>
                      )}
                      {/* Surat sakit menyusul atau diserahkan langsung (Firda, 10 Des 2026). */}
                      {p.jenis === "SAKIT" && !p.lampiranUrl && p.status !== "DITOLAK" && p.status !== "DIBATALKAN" && (
                        <div className="mt-1 text-[10px]">
                          {p.suratDiterimaOleh ? (
                            <span className="text-muted">surat diterima {p.suratDiterimaOleh}</span>
                          ) : (
                            <span className="font-semibold text-red-700">
                              tanpa surat · bisa menyusul s.d. {tanggalPendek(batasSuratSakit(p.tanggalSelesai))}
                            </span>
                          )}
                          {p.employeeId !== profile?.employeeId && (
                            <button
                              className="ml-1 underline decoration-line underline-offset-2"
                              onClick={async () => {
                                try {
                                  await tandaiSuratSakitDiterima(p, p.suratDiterimaOleh ? null : profile?.name || profile?.email || "");
                                } catch {
                                  setSalah("Tanda surat gagal disimpan. Pastikan Security Rules terbaru (v20) sudah di-publish.");
                                }
                              }}
                            >
                              {p.suratDiterimaOleh ? "batalkan" : "tandai surat diterima"}
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`label-status ${warnaStatus(p.status)}`}>{p.status}</span>
                      {p.status === "DIAJUKAN" && (
                        <p className="mt-1 text-[10px] text-muted">
                          {p.diketahuiOleh ? `diketahui ${p.diketahuiOleh}` : "belum diketahui atasan"}
                        </p>
                      )}
                      {p.status === "DIAJUKAN" && cutiPerluOwner(p.jumlahHari, batas, null) && (
                        <p className="mt-1 text-[10px] font-semibold text-allegro-700">
                          di atas batas · perlu Owner{p.diteruskanOleh ? ` · diteruskan ${p.diteruskanOleh}` : ""}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {p.status === "DIAJUKAN" && (
                        <button className="btn-kuning" onClick={() => { setPutus(p); setTandaiJuga(false); setCatatanTeruskan(""); }}>
                          Putuskan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <>
          {belumPunyaSaldo.length > 0 && (
            <div className="kartu mb-4">
              <p className="text-sm text-ink">
                {belumPunyaSaldo.length} karyawan aktif belum punya kartu cuti tahun {tahun}.
              </p>
              <p className="mt-1 text-xs text-muted">
                Jatahnya dihitung dari tanggal masuk: nol di tahun masuk, prorata 1 hari per bulan di tahun kedua, lalu 12, sesuai
                aturan perusahaan. Sesudah dibuat, saldo awalnya masih bisa disesuaikan.
              </p>
              <button
                className="btn-utama mt-3"
                disabled={sibuk}
                onClick={async () => {
                  setSibuk(true);
                  try {
                    for (const k of belumPunyaSaldo) {
                      await siapkanSaldo(k, tahun, profile?.email || "");
                    }
                    setPesan(`Kartu cuti dibuat untuk ${belumPunyaSaldo.length} karyawan.`);
                  } finally {
                    setSibuk(false);
                  }
                }}
              >
                Buat kartu cuti {tahun}
              </button>
            </div>
          )}

          {jatahBeda.length > 0 && (
            <div className="kartu mb-4">
              <p className="text-sm text-ink">
                {jatahBeda.length} kartu cuti {tahun} jatahnya belum sesuai tanggal masuk di Data karyawan.
              </p>
              <p className="mt-1 text-xs text-muted">
                {jatahBeda
                  .slice(0, 6)
                  .map((x) => `${x.s.employeeName}: ${x.s.jatahTahunan} → ${x.jatah}`)
                  .join(" · ")}
                {jatahBeda.length > 6 ? " · …" : ""}. Cuti terpakai dan penyesuaian tidak berubah. Jatah yang
                pernah diubah manual juga ikut dihitung ulang.
              </p>
              <button
                className="btn-utama mt-3"
                disabled={sibuk}
                onClick={async () => {
                  if (!window.confirm(`Hitung ulang jatah cuti ${jatahBeda.length} karyawan dari tanggal masuknya?`)) return;
                  setSibuk(true);
                  try {
                    let n = 0;
                    for (const x of jatahBeda) {
                      if ((await sinkronJatahTahunan(x.k, tahun, profile?.email || "")) !== null) n++;
                    }
                    setPesan(`Jatah cuti ${n} karyawan dihitung ulang dari tanggal masuk.`);
                  } catch {
                    setSalah("Sebagian jatah gagal dihitung ulang. Periksa koneksi lalu coba lagi.");
                  } finally {
                    setSibuk(false);
                  }
                }}
              >
                Hitung ulang jatah dari tanggal masuk
              </button>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="tabel-padat">
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th className="text-right">Jatah</th>
                  <th className="text-right">Penyesuaian</th>
                  <th className="text-right">Terpakai</th>
                  <th className="text-right">Sisa cuti</th>
                  <th className="text-right">Sakit terpakai</th>
                  <th className="text-right">Sisa sakit</th>
                  <th>Catatan</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {saldo.map((s) => (
                  <tr key={s.id}>
                    <td className="max-w-[190px]">
                      <p className="truncate font-semibold text-ink">{s.employeeName}</p>
                      <p className="text-[10px] text-muted">{s.employeeId}</p>
                    </td>
                    <td className="text-right">{s.jatahTahunan}</td>
                    <td className="text-right">{s.penyesuaian}</td>
                    <td className="text-right">{s.tahunanTerpakai}</td>
                    <td className="text-right font-semibold text-ink">{sisaTahunan(s)}</td>
                    <td className="text-right">{s.sakitTerpakai}</td>
                    <td className="text-right">{sisaSakit(s)}</td>
                    <td className="max-w-[200px]">
                      <p className="truncate text-muted" title={s.catatan}>
                        {s.catatan || "—"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <button
                        className="btn-kuning"
                        onClick={() => {
                          setUbahSaldoUntuk(s);
                          setUJatah(String(s.jatahTahunan));
                          setUPenyesuaian(String(s.penyesuaian));
                          setUCatatan(s.catatan || "");
                        }}
                      >
                        Ubah
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-2 text-xs text-muted">
            Kolom Penyesuaian dipakai untuk memasukkan sisa cuti berjalan saat sistem mulai dipakai,
            atau membetulkan saldo. Angka Terpakai bergerak sendiri mengikuti pengajuan yang
            disetujui.
          </p>
        </>
      )}

      {/* Keputusan */}
      <Modal
        judul={putus ? `Putuskan · ${putus.employeeName}` : ""}
        terbuka={Boolean(putus)}
        onTutup={() => setPutus(null)}
      >
        {putus && (
          <div className="space-y-4">
            {salah && <Pesan jenis="gagal" isi={salah} />}

            <div className="rounded-lg bg-surface p-3 text-sm">
              <p className="font-semibold text-ink">
                {JENIS_CUTI[putus.jenis]?.label || putus.jenis} · {putus.jumlahHari || "—"} hari
              </p>
              <p className="mt-1 text-muted">
                {putus.tanggalMulai}
                {putus.tanggalSelesai !== putus.tanggalMulai && ` sampai ${putus.tanggalSelesai}`}
                {putus.jamKeluar && ` · ${putus.jamKeluar}–${putus.jamKembali}`}
              </p>
              <p className="mt-2 text-muted">{putus.alasan}</p>
              {putus.mendesak && (
                <p className="mt-2 text-xs font-semibold text-allegro-700">
                  Diajukan sebagai keadaan mendesak.
                </p>
              )}
              {putus.lampiranUrl && (
                <a
                  href={putus.lampiranUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-xs underline decoration-line underline-offset-2"
                >
                  Lihat lampiran
                </a>
              )}
            </div>

            {(() => {
              const info = infoSaldo(putus);
              if (!info) return null;
              if (info.jatah === undefined) {
                return <p className="text-xs text-muted">Saldo cuti: {info.teks}.</p>;
              }
              return (
                <div className="grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-lg border border-line p-2">
                    <p className="text-[10px] text-muted">{info.sakit ? "Jatah sakit" : "Jatah cuti"} {tahun}</p>
                    <p className="font-semibold text-ink">{info.jatah} hari</p>
                  </div>
                  <div className="rounded-lg border border-line p-2">
                    <p className="text-[10px] text-muted">Sudah diambil</p>
                    <p className="font-semibold text-ink">{info.diambil} hari</p>
                  </div>
                  <div className={`rounded-lg border p-2 ${info.kurang ? "border-red-300 bg-red-50" : "border-line"}`}>
                    <p className="text-[10px] text-muted">Sisa{info.sesudah !== null ? " bila disetujui" : ""}</p>
                    <p className={`font-semibold ${info.kurang ? "text-red-700" : "text-ink"}`}>
                      {info.sesudah ?? info.sisa} hari
                    </p>
                  </div>
                </div>
              );
            })()}

            {JENIS_CUTI[putus.jenis]?.potongSaldo && (
              <p className="text-xs text-muted">
                Jenis ini memotong saldo cuti tahunan. Saldo dipotong begitu disetujui, dan
                dikembalikan bila nanti dibatalkan.
              </p>
            )}

            {sudahDiketahui ? (
              <p className="text-xs text-muted">Diketahui oleh {putus.diketahuiOleh}.</p>
            ) : (
              <div className="rounded-lg border border-kuning-500 bg-kuning-400/20 px-3 py-2 text-xs text-allegro-800">
                <p>
                  Belum ditandai diketahui oleh atasan langsung
                  {putus.atasanId ? ` (${putus.atasanId})` : " - atasan belum diisi di Data Karyawan"}. Persetujuan
                  adalah tahap kedua; menolak tetap bisa.
                </p>
                {bolehCadangan && (
                  <label className="mt-2 flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5" checked={tandaiJuga} onChange={(e) => setTandaiJuga(e.target.checked)} />
                    <span>Tandai diketahui sekarang sebagai cadangan HR/Admin/Finance, lalu setujui</span>
                  </label>
                )}
              </div>
            )}

            {sendiriPutus && (
              <Pesan jenis="gagal" isi="Ini pengajuan Anda sendiri. Tidak bisa diputuskan sendiri — menunggu pengelola lain / Owner." />
            )}
            {perluOwner && !sendiriPutus && (
              <div className="rounded-lg border border-kuning-500 bg-kuning-400/20 px-3 py-2 text-xs text-allegro-800">
                <p>
                  {putus.jumlahHari} hari, di atas batas kewenangan ({batas.batasCutiHari} hari). Hanya Owner yang bisa
                  menyetujui. Anda bisa menolak atau meneruskannya ke Owner.
                </p>
                {putus.diteruskanOleh ? (
                  <p className="mt-1 font-semibold">Sudah diteruskan oleh {putus.diteruskanOleh}.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    <input
                      className="input-dasar"
                      placeholder="Catatan untuk Owner (opsional)"
                      value={catatanTeruskan}
                      onChange={(e) => setCatatanTeruskan(e.target.value)}
                    />
                    <button className="btn-ringan" disabled={sibuk} onClick={() => teruskan(putus)}>
                      Teruskan ke Owner
                    </button>
                  </div>
                )}
              </div>
            )}

            <Field label="Catatan keputusan">
              <textarea
                className="input-dasar"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </Field>

            <div className="flex gap-2">
              <button
                className="btn-utama flex-1"
                disabled={sibuk || !bolehSetujui || perluOwner || sendiriPutus}
                onClick={() => simpanKeputusan("DISETUJUI")}
              >
                Setujui
              </button>
              <button
                className="btn-ringan text-bahaya"
                disabled={sibuk || sendiriPutus}
                onClick={() => simpanKeputusan("DITOLAK")}
              >
                Tolak
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Ubah saldo */}
      <Modal
        judul={ubahSaldoUntuk ? `Saldo · ${ubahSaldoUntuk.employeeName}` : ""}
        terbuka={Boolean(ubahSaldoUntuk)}
        onTutup={() => setUbahSaldoUntuk(null)}
      >
        {ubahSaldoUntuk && (
          <div className="space-y-4">
            <Field label="Jatah tahunan" bantuan="Bawaannya 12 hari; nol di tahun masuk, prorata 1 hari per bulan di tahun kedua.">
              <input
                className="input-dasar max-w-[8rem]"
                inputMode="numeric"
                value={uJatah}
                onChange={(e) => setUJatah(e.target.value.replace(/[^\d-]/g, ""))}
              />
            </Field>
            <Field label="Penyesuaian" bantuan="Boleh minus. Dipakai untuk saldo awal atau koreksi.">
              <input
                className="input-dasar max-w-[8rem]"
                inputMode="numeric"
                value={uPenyesuaian}
                onChange={(e) => setUPenyesuaian(e.target.value.replace(/[^\d-]/g, ""))}
              />
            </Field>
            <Field label="Catatan" wajib>
              <input
                className="input-dasar"
                value={uCatatan}
                onChange={(e) => setUCatatan(e.target.value)}
                placeholder="Saldo awal dari catatan HR per 1 Januari"
              />
            </Field>
            <button
              className="btn-utama w-full"
              disabled={sibuk}
              onClick={async () => {
                if (!uCatatan.trim()) return setSalah("Catatan wajib diisi agar perubahan saldo jelas alasannya.");
                setSibuk(true);
                try {
                  await ubahSaldo(ubahSaldoUntuk.id, {
                    jatahTahunan: Number(uJatah) || 0,
                    penyesuaian: Number(uPenyesuaian) || 0,
                    catatan: uCatatan.trim(),
                  });
                  setUbahSaldoUntuk(null);
                  setPesan("Saldo diperbarui.");
                } finally {
                  setSibuk(false);
                }
              }}
            >
              Simpan saldo
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function HalamanKelolaCuti() {
  return (
    <Guard izinkan={["ADMIN", "HR", "OWNER", "FINANCE"]}>
      <Shell judul="Kelola Cuti & Izin" keterangan="Pengajuan yang masuk dan saldo cuti karyawan." lebar>
        <Isi />
      </Shell>
    </Guard>
  );
}
