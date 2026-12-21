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
  batalkanOlehDireksi,
  putuskanPengajuan,
  siapkanSaldo,
  sinkronJatahTahunan,
  tandaiSuratSakitDiterima,
  teruskanSetelahDiperiksa,
  ubahSaldo,
} from "@/lib/data-cuti";
import {
  JENIS_CUTI,
  TEKS_TAHAP_CUTI,
  alurFinance,
  batasBatalDireksi,
  batasSuratSakit,
  bolehBatalDireksi,
  bolehCabutOwner,
  jatahTahunanUntuk,
  sisaSakit,
  sisaTahunan,
  tahapCuti,
  teksJamPengajuan,
} from "@/lib/cuti";
import { BATAS_BATAL_CUTI_JAM } from "@/lib/constants";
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
    const diuangkan = sakit ? 0 : s.diuangkan || 0;
    return {
      teks: `${sakit ? "sakit " : ""}diambil ${diambil}${diuangkan ? ` · diuangkan ${diuangkan}` : ""} · sisa ${sisa} hari`,
      diuangkan,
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

  // Alur 10 Des 2026 (Bang Syam): diketahui atasan -> diperiksa Finance
  // (HR/Admin cadangan) -> disetujui/ditolak Ko Freddy (Owner). Batas
  // kewenangan cuti tidak dipakai lagi. Tidak ada yang memutuskan miliknya sendiri.
  const isOwner = profile?.role === "OWNER";
  const milikSendiri = (p: PengajuanCuti) => !!profile?.employeeId && p.employeeId === profile.employeeId;
  const sendiriPutus = !!putus && milikSendiri(putus);
  // Kecuali Owner/direksi (10 Des 2026, rules v22): boleh menyetujui cutinya sendiri (bypass).
  const ownerSendiri = sendiriPutus && isOwner;
  const tahapPutus = putus ? tahapCuti(putus) : "SELESAI";
  // Izin & sakit (v23): selesai di Finance. Firda boleh menyetujui miliknya
  // sendiri langsung; HR/Admin cadangan dan Owner juga boleh menyetujui.
  const pendekPutus = !!putus && alurFinance(putus.jenis);
  const financeSendiri = pendekPutus && sendiriPutus && profile?.role === "FINANCE";
  const pemutusPendek = bolehCadangan || isOwner;
  const bolehSetujuiPendek =
    pendekPutus &&
    (financeSendiri ||
      (!sendiriPutus &&
        pemutusPendek &&
        (tahapPutus === "FINANCE" || (tahapPutus === "ATASAN" && bolehCadangan && tandaiJuga))));
  const [catatanPeriksa, setCatatanPeriksa] = useState("");

  async function periksaDanTeruskan(p: PengajuanCuti) {
    setSibuk(true);
    setSalah(null);
    try {
      await teruskanSetelahDiperiksa({
        pengajuan: p,
        oleh: profile?.name || profile?.email || "",
        catatan: catatanPeriksa.trim(),
        tandaiDiketahuiJuga: bolehCadangan && tandaiJuga,
      });
      setPutus(null);
      setCatatanPeriksa("");
      setTandaiJuga(false);
      setPesan("Pengajuan sudah diperiksa dan diteruskan ke Ko Freddy.");
    } catch (e) {
      setSalah(e instanceof Error && e.message.startsWith("Pengajuan") ? e.message : "Gagal diteruskan. Pastikan Firestore rules terbaru (v21) sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  // Pembatalan cuti yang sudah disetujui oleh Owner/direksi, paling lama 48 jam.
  const [batal, setBatal] = useState<PengajuanCuti | null>(null);
  const [alasanBatal, setAlasanBatal] = useState("");
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setSekarang(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  async function simpanBatal() {
    if (!batal || !alasanBatal.trim()) return;
    setSibuk(true);
    setSalah(null);
    try {
      await batalkanOlehDireksi(batal, alasanBatal.trim(), profile?.name || profile?.email || "");
      setBatal(null);
      setAlasanBatal("");
      setPesan(bolehCabutOwner(batal) ? "Izin dicabut." : "Cuti dibatalkan. Saldo cuti sudah dikembalikan.");
    } catch {
      setSalah(
        bolehCabutOwner(batal)
          ? "Pencabutan gagal. Pastikan Firestore rules terbaru (v23) sudah di-Publish."
          : `Pembatalan gagal. Batasnya ${BATAS_BATAL_CUTI_JAM} jam sesudah disetujui; pastikan juga rules terbaru sudah di-Publish.`
      );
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
        bypassOwner: ownerSendiri && status === "DISETUJUI",
        setujuSendiri: financeSendiri && status === "DISETUJUI",
        lewatiTahapOwner: isOwner && !sendiriPutus && status === "DISETUJUI",
        tandaiDiketahuiJuga: pendekPutus && !financeSendiri && bolehCadangan && tandaiJuga,
      });
      setPutus(null);
      setCatatan("");
      setTandaiJuga(false);
      setPesan(
        status === "DISETUJUI"
          ? "Pengajuan disetujui. Saldo cuti sudah dipotong bila jenisnya memotong."
          : "Pengajuan ditolak."
      );
    } catch (e) {
      setSalah(e instanceof Error && e.message.startsWith("Pengajuan") ? e.message : "Keputusan gagal disimpan. Pastikan Firestore rules terbaru (v21) sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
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
                      {teksJamPengajuan(p) && ` · ${teksJamPengajuan(p)}`}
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
                            {info.kurang && !!info.diuangkan && (
                              <span className="block text-[10px] font-semibold text-red-700">
                                sisa cuti sudah diuangkan: hanya Ko Freddy (keringanan)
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
                        <p className={`mt-1 text-[10px] ${tahapCuti(p) === "OWNER" ? "font-semibold text-allegro-700" : "text-muted"}`}>
                          {TEKS_TAHAP_CUTI[tahapCuti(p)]}
                        </p>
                      )}
                      {p.diketahuiOleh && <p className="text-[10px] text-muted">diketahui {p.diketahuiOleh}</p>}
                      {p.diperiksaOleh && <p className="text-[10px] text-muted">diperiksa {p.diperiksaOleh}</p>}
                      {p.setujuSendiri && <p className="text-[10px] text-muted">disetujui sendiri (Finance)</p>}
                      {p.lewatiTahapOwner && <p className="text-[10px] text-muted">disetujui langsung Owner (tahap dilewati)</p>}
                      {p.bypassOwner && <p className="text-[10px] text-muted">cuti Owner (bypass)</p>}
                      {p.dibatalkanOleh && <p className="text-[10px] text-muted">{p.dicabut ? "dicabut" : "dibatalkan"} {p.dibatalkanOleh}</p>}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {p.status === "DIAJUKAN" && (
                        <button className="btn-kuning" onClick={() => { setPutus(p); setTandaiJuga(false); setCatatanPeriksa(""); setCatatan(""); }}>
                          {isOwner || alurFinance(p.jenis) ? "Putuskan" : tahapCuti(p) === "OWNER" ? "Lihat" : "Periksa"}
                        </button>
                      )}
                      {isOwner && !milikSendiri(p) && (bolehCabutOwner(p) || bolehBatalDireksi(p, sekarang)) && (
                        <button className="btn-ringan text-bahaya" onClick={() => { setBatal(p); setAlasanBatal(""); }}>
                          {bolehCabutOwner(p) ? "Cabut" : "Batalkan"}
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
                {teksJamPengajuan(putus) && ` · ${teksJamPengajuan(putus)}`}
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

            {(() => {
              const info = infoSaldo(putus);
              if (!info?.kurang || !info.diuangkan) return null;
              return (
                <p className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-800">
                  Sisa cuti tahunan {tahun} orang ini ({info.diuangkan} hari) sudah diuangkan di gaji Desember.
                  Aturannya pengajuan ini <b>ditolak</b>, kecuali Ko Freddy memberi keringanan. Kalau Ko Freddy
                  menyetujui, upah hari cutinya dipotong manual di gaji Januari sebagai kasbon.
                </p>
              );
            })()}

            {JENIS_CUTI[putus.jenis]?.potongSaldo && (
              <p className="text-xs text-muted">
                Jenis ini memotong saldo cuti tahunan. Saldo dipotong begitu disetujui, dan
                dikembalikan bila nanti dibatalkan.
              </p>
            )}

            <div className="rounded-lg border border-line p-3 text-xs">
              <p className="font-semibold text-ink">Alur persetujuan</p>
              <ol className="mt-1 space-y-0.5 text-muted">
                <li>1. Diketahui atasan: {putus.diketahuiOleh || <span className="text-allegro-700">belum{putus.atasanId ? ` (${putus.atasanId})` : " - atasan belum diisi di Data Karyawan"}</span>}</li>
                {pendekPutus ? (
                  <li>2. Disetujui Finance (final): <span className="text-allegro-700">menunggu</span> · Ko Freddy bisa mencabut bila data tidak sesuai</li>
                ) : (
                  <>
                    <li>2. Diperiksa Finance: {putus.diperiksaOleh || <span className="text-allegro-700">belum</span>}{putus.catatanPeriksa ? ` · "${putus.catatanPeriksa}"` : ""}</li>
                    <li>3. Disetujui Ko Freddy: <span className="text-allegro-700">menunggu</span></li>
                  </>
                )}
              </ol>
            </div>

            {sendiriPutus && !ownerSendiri && !financeSendiri && (
              <Pesan jenis="gagal" isi="Ini pengajuan Anda sendiri. Tidak bisa diperiksa atau diputuskan sendiri." />
            )}
            {financeSendiri && (
              <Pesan jenis="berhasil" isi="Ini izin Anda sendiri. Sebagai Finance Anda bisa langsung menyetujuinya (tercatat disetujui sendiri; Ko Freddy bisa mencabut bila data tidak sesuai)." />
            )}

            {/* Izin & sakit: atasan belum menandai -> Finance/HR/Admin boleh menandai sekaligus sebagai cadangan. */}
            {pendekPutus && !sendiriPutus && tahapPutus === "ATASAN" && bolehCadangan && (
              <label className="flex items-start gap-2 rounded-lg border border-kuning-500 bg-kuning-400/20 px-3 py-2 text-xs text-allegro-800">
                <input type="checkbox" className="mt-0.5" checked={tandaiJuga} onChange={(e) => setTandaiJuga(e.target.checked)} />
                <span>Atasan belum menandai. Tandai diketahui sekarang sebagai cadangan, lalu setujui</span>
              </label>
            )}
            {ownerSendiri && (
              <Pesan jenis="berhasil" isi="Ini cuti Anda sendiri. Sebagai Owner/direksi Anda bisa langsung menyetujuinya tanpa menunggu atasan atau Finance (tercatat sebagai bypass)." />
            )}

            {/* Tahap 2: Finance memeriksa lalu meneruskan ke Ko Freddy. */}
            {!pendekPutus && !isOwner && !sendiriPutus && (tahapPutus === "ATASAN" || tahapPutus === "PERIKSA") && (
              <div className="space-y-2 rounded-lg border border-kuning-500 bg-kuning-400/20 px-3 py-2 text-xs text-allegro-800">
                {tahapPutus === "ATASAN" && bolehCadangan && (
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5" checked={tandaiJuga} onChange={(e) => setTandaiJuga(e.target.checked)} />
                    <span>Atasan belum menandai. Tandai diketahui sekarang sebagai cadangan</span>
                  </label>
                )}
                <input
                  className="input-dasar"
                  placeholder="Catatan pemeriksaan untuk Ko Freddy (opsional)"
                  value={catatanPeriksa}
                  onChange={(e) => setCatatanPeriksa(e.target.value)}
                />
                <button
                  className="btn-utama w-full"
                  disabled={sibuk || (tahapPutus === "ATASAN" && !(bolehCadangan && tandaiJuga))}
                  onClick={() => periksaDanTeruskan(putus)}
                >
                  Sudah diperiksa, teruskan ke Ko Freddy
                </button>
              </div>
            )}
            {!isOwner && tahapPutus === "OWNER" && (
              <p className="text-xs text-muted">Sudah diteruskan, menunggu keputusan Ko Freddy. Anda masih bisa menolak bila perlu.</p>
            )}
            {isOwner && !sendiriPutus && tahapPutus !== "OWNER" && (
              <p className="rounded-lg border border-kuning-500 bg-kuning-400/20 px-3 py-2 text-xs text-allegro-800">
                Tahap atasan/Finance belum lengkap. Anda tetap bisa <b>Setujui langsung</b>; tahap yang masih kosong
                tercatat atas nama Anda (dilewati Owner).
              </p>
            )}

            <Field label={isOwner || (pendekPutus && bolehCadangan) ? "Catatan keputusan" : "Alasan bila ditolak"}>
              <textarea
                className="input-dasar"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </Field>

            <div className="flex gap-2">
              {(isOwner || (pendekPutus && bolehCadangan)) && (
                <button
                  className="btn-utama flex-1"
                  disabled={
                    sibuk ||
                    !(
                      ownerSendiri ||
                      // Owner boleh menyetujui langsung di tahap mana pun (v24).
                      (isOwner && !sendiriPutus) ||
                      (pendekPutus ? bolehSetujuiPendek : tahapPutus === "OWNER" && !sendiriPutus)
                    )
                  }
                  onClick={() => simpanKeputusan("DISETUJUI")}
                >
                  {isOwner && !sendiriPutus && tahapPutus !== "OWNER" ? "Setujui langsung" : "Setujui"}
                </button>
              )}
              <button
                className="btn-ringan text-bahaya"
                disabled={sibuk || sendiriPutus}
                onClick={() => simpanKeputusan("DITOLAK")}
              >
                Tolak
              </button>
            </div>
            <p className="text-[10px] text-muted">
              Yang ditolak tidak bisa dihidupkan lagi. Kalau nanti berubah pikiran, karyawan mengajukan ulang dengan alur yang sama.
            </p>
          </div>
        )}
      </Modal>

      {/* Batalkan cuti yang sudah disetujui (Owner/direksi, maks 48 jam) */}
      <Modal
        judul={batal ? `${bolehCabutOwner(batal) ? "Cabut izin" : "Batalkan cuti"} · ${batal.employeeName}` : ""}
        terbuka={Boolean(batal)}
        onTutup={() => setBatal(null)}
      >
        {batal && (
          <div className="space-y-4">
            {salah && <Pesan jenis="gagal" isi={salah} />}
            <p className="text-sm text-ink">
              {JENIS_CUTI[batal.jenis]?.label || batal.jenis} · {tanggalPendek(batal.tanggalMulai)}
              {batal.tanggalSelesai !== batal.tanggalMulai && ` – ${tanggalPendek(batal.tanggalSelesai)}`} · {batal.jumlahHari || "—"} hari
            </p>
            {bolehCabutOwner(batal) ? (
              <p className="text-xs text-muted">
                Disetujui {batal.diputuskanOleh || "Finance"}. Izin/sakit bisa dicabut kapan saja bila datanya tidak sesuai;
                statusnya menjadi dibatalkan (dicabut) dan jatah sakit dikembalikan bila sempat terpotong. Beri tahu karyawannya langsung.
              </p>
            ) : (
              <p className="text-xs text-muted">
                Cuti yang sudah disetujui bisa dibatalkan paling lama {BATAS_BATAL_CUTI_JAM} jam sesudah disetujui
                {(() => {
                  const b = batasBatalDireksi(batal);
                  return b ? ` (sampai ${new Date(b).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} WIB)` : "";
                })()}
                . Saldo cuti dikembalikan otomatis. Beri tahu karyawannya langsung.
              </p>
            )}
            <Field label={bolehCabutOwner(batal) ? "Ketidaksesuaian data / alasan dicabut (wajib)" : "Alasan pembatalan (wajib)"}>
              <textarea className="input-dasar" rows={2} value={alasanBatal} onChange={(e) => setAlasanBatal(e.target.value)} />
            </Field>
            <button className="btn-utama w-full" disabled={sibuk || !alasanBatal.trim()} onClick={simpanBatal}>
              {bolehCabutOwner(batal) ? "Cabut izin ini" : "Batalkan cuti ini"}
            </button>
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
