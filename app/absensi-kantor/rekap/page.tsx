"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { tanggalHariIni } from "@/lib/absensi";
import { ambilBahanRekap } from "@/lib/data-rekap";
import { buatDrafSPOtomatis, cekDrafSPOtomatis } from "@/lib/data-sp";
import { eksporRekapExcel, eksporRekapPdf } from "@/lib/ekspor-rekap";
import { eksporKartuAbsenExcel, namaBerkasKartu } from "@/lib/ekspor-kartu-absen";
import { susunKartuAbsen } from "@/lib/kartu-absen";
import { susunTeksWaRekap } from "@/lib/teks-wa-rekap";
import { bulanGajiUntuk, periodeGaji, teksPeriodeGaji } from "@/lib/periode-gaji";
import { BATAS_SKOR_SP } from "@/lib/denda-telat";
import { ARTI_KODE, hitungRekap, namaBulan, type BarisRekap, type HasilRekap, type KodeHari } from "@/lib/rekap-kantor";

const WARNA: Record<Exclude<KodeHari, "">, string> = {
  H: "bg-white text-ink",
  T: "bg-amber-100 text-amber-900",
  P: "bg-amber-100 text-amber-900",
  C: "bg-allegro-100 text-allegro-700",
  S: "bg-allegro-100 text-allegro-700",
  I: "bg-allegro-100 text-allegro-700",
  D: "bg-green-100 text-green-800",
  M: "bg-kuning-300/60 text-allegro-800",
  A: "bg-red-100 font-bold text-bahaya",
  L: "bg-surface text-muted",
};

const HARI = ["Mg", "Sn", "Sl", "Rb", "Km", "Jm", "Sb"];
function hariDari(t: string) {
  const [y, m, d] = t.split("-").map(Number);
  return HARI[new Date(y, m - 1, d).getDay()];
}

type Urutan = "nama" | "alpa" | "terlambatKali" | "persenHadir" | "dendaTelat";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

function Kotak({ label, nilai, keterangan, merah }: { label: string; nilai: string | number; keterangan?: string; merah?: boolean }) {
  return (
    <div className="kartu !p-4">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`text-2xl font-bold leading-tight ${merah ? "text-bahaya" : "text-ink"}`}>{nilai}</p>
      {keterangan && <p className="mt-0.5 text-[11px] text-muted">{keterangan}</p>}
    </div>
  );
}

function Isi() {
  const { profile } = useAuth();
  const hariIni = tanggalHariIni();
  const [bulan, setBulan] = useState(hariIni.slice(0, 7));
  const [hasil, setHasil] = useState<HasilRekap | null>(null);
  // Bahan mentahnya disimpan juga: Excel per karyawan butuh jam tiap sesi,
  // dan membacanya lagi dari Firestore berarti ratusan bacaan tambahan.
  const [bahan, setBahan] = useState<Awaited<ReturnType<typeof ambilBahanRekap>> | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [salah, setSalah] = useState<string | null>(null);
  const [mengekspor, setMengekspor] = useState<string | null>(null);

  const [cari, setCari] = useState("");
  const [divisi, setDivisi] = useState("SEMUA");
  const [hanyaMasalah, setHanyaMasalah] = useState(false);
  const [tampilan, setTampilan] = useState<"ringkasan" | "harian">("ringkasan");
  const [urutan, setUrutan] = useState<Urutan>("nama");
  const [naik, setNaik] = useState(true);
  const [buka, setBuka] = useState<string | null>(null);
  /** Teks rangkuman untuk grup WhatsApp (Kak Firda, 24 Des 2026). */
  const [teksWa, setTeksWa] = useState<{ teks: string; jumlahOrang: number; jumlahKejadian: number } | null>(null);
  const [tersalin, setTersalin] = useState(false);

  /** Draf SP otomatis bulan ini: kode karyawan yang drafnya sudah ada di warningLetters. */
  const [drafAda, setDrafAda] = useState<Set<string>>(new Set());
  const [membuatDraf, setMembuatDraf] = useState<string | null>(null);
  const [pesanDraf, setPesanDraf] = useState<{ jenis: "berhasil" | "gagal"; isi: string } | null>(null);

  const bolehBuatDraf = profile?.role === "ADMIN" || profile?.role === "HR" || profile?.role === "OWNER";

  const muat = useCallback(async () => {
    setMemuat(true);
    setSalah(null);
    setPesanDraf(null);
    try {
      const bahan = await ambilBahanRekap(bulan);
      const ringkasan = hitungRekap({ bulan, hariIni, ...bahan });
      setBahan(bahan);
      setHasil(ringkasan);
      // Draf SP tidak lagi dibuat otomatis di sini (15 Okt 2026, usul Bang
      // Syam): kegagalannya pernah tampil sebagai "data rekap tidak bisa
      // dibaca". Sekarang hanya dicek mana yang sudah punya draf; membuatnya
      // lewat tombol di kolom Skor.
      if (bolehBuatDraf) {
        const ada = await cekDrafSPOtomatis(
          ringkasan.baris.filter((b) => b.capaiSp).map((b) => b.employeeId),
          bulan
        ).catch(() => new Set<string>());
        setDrafAda(ada);
      }
    } catch (e) {
      // Pesan galat aslinya ikut ditampilkan: "insufficient permissions"
      // berarti rules, "requires an index" berarti composite index, selain
      // itu kemungkinan data yang bentuknya tidak terduga.
      const sebab = e instanceof Error && e.message ? ` (${e.message})` : "";
      setSalah(`Data rekap tidak bisa dibaca${sebab}. Periksa koneksi, lalu pastikan Security Rules terbaru sudah di-publish.`);
      setHasil(null);
      setBahan(null);
    } finally {
      setMemuat(false);
    }
  }, [bulan, hariIni, bolehBuatDraf]);

  useEffect(() => {
    muat();
  }, [muat]);

  /** Membuat draf SP 1 untuk satu baris; pesannya menyebut nama orangnya. */
  async function buatDraf(b: BarisRekap) {
    if (!profile?.email || membuatDraf) return;
    setMembuatDraf(b.employeeId);
    setPesanDraf(null);
    try {
      const hasilBuat = await buatDrafSPOtomatis({
        employeeId: b.employeeId,
        employeeName: b.nama,
        divisi: b.divisi,
        bulan,
        // Hari terakhir periode gaji (cut-off), bukan akhir bulan kalender.
        tanggalTerbit: periodeGaji(bulan).selesai,
        uraian: `Skor keterlambatan mencapai ${BATAS_SKOR_SP} pada rekap ${namaBulan(bulan)}. Menunggu penerbitan Owner.`,
        oleh: profile.email,
      });
      setDrafAda((lama) => new Set([...lama, b.employeeId]));
      setPesanDraf({
        jenis: "berhasil",
        isi:
          hasilBuat === "DIBUAT"
            ? `Draf SP 1 untuk ${b.nama} dibuat. Owner menerbitkannya dari menu Surat peringatan.`
            : `Draf SP 1 untuk ${b.nama} sudah ada sebelumnya.`,
      });
    } catch (e) {
      const sebab = e instanceof Error && e.message ? e.message : "galat tidak dikenal";
      setPesanDraf({ jenis: "gagal", isi: `Draf SP untuk ${b.nama} gagal dibuat: ${sebab}` });
    } finally {
      setMembuatDraf(null);
    }
  }

  const daftarDivisi = useMemo(
    () => [...new Set((hasil?.baris || []).map((b) => b.divisi).filter(Boolean))].sort(),
    [hasil]
  );

  const baris = useMemo(() => {
    if (!hasil) return [];
    const kata = cari.trim().toLowerCase();
    const arah = naik ? 1 : -1;
    return hasil.baris
      .filter((b) => divisi === "SEMUA" || b.divisi === divisi)
      .filter((b) => !hanyaMasalah || b.alpa > 0 || b.terlambatKali > 0 || b.tidakAbsenPulang > 0 || b.menunggu > 0 || b.capaiSp || b.istirahatTerbuka > 0)
      .filter((b) => !kata || `${b.nama} ${b.employeeId} ${b.divisi}`.toLowerCase().includes(kata))
      .sort((a, b) => {
        const nama = a.nama.localeCompare(b.nama, "id");
        if (urutan === "nama") return nama * arah;
        return ((a[urutan] as number) - (b[urutan] as number)) * arah || nama;
      });
  }, [hasil, cari, divisi, hanyaMasalah, urutan, naik]);

  const total = useMemo(
    () => ({
      orang: baris.length,
      alpa: baris.reduce((t, b) => t + b.alpa, 0),
      orangAlpa: baris.filter((b) => b.alpa > 0).length,
      telat: baris.reduce((t, b) => t + b.terlambatKali, 0),
      menitTelat: baris.reduce((t, b) => t + b.terlambatMenit, 0),
      tidakPulang: baris.reduce((t, b) => t + b.tidakAbsenPulang, 0),
      menunggu: baris.reduce((t, b) => t + b.menunggu, 0),
      denda: baris.reduce((t, b) => t + b.dendaTelat, 0),
      orangSp: baris.filter((b) => b.capaiSp).length,
      rataHadir: baris.length
        ? Math.round((baris.reduce((t, b) => t + b.persenHadir, 0) / baris.length) * 10) / 10
        : 0,
    }),
    [baris]
  );

  const keteranganSaringan = [
    divisi !== "SEMUA" ? `Divisi ${divisi}` : "",
    hanyaMasalah ? "hanya yang bermasalah" : "",
    cari.trim() ? `pencarian "${cari.trim()}"` : "",
  ]
    .filter(Boolean)
    .join(", ");

  async function ekspor(jenis: "excel" | "pdf") {
    if (!hasil) return;
    setMengekspor(jenis);
    setSalah(null);
    try {
      const opsi = { hasil, baris, dibuatOleh: profile?.name || "", keteranganSaringan };
      if (jenis === "excel") await eksporRekapExcel(opsi);
      else await eksporRekapPdf(opsi);
    } catch {
      setSalah(`Berkas ${jenis === "excel" ? "Excel" : "PDF"} gagal dibuat. Coba lagi.`);
    } finally {
      setMengekspor(null);
    }
  }

  /**
   * Excel absensi per karyawan (jam tiap sesi per tanggal), untuk dicek
   * sebelum gajian. Tanpa argumen: semua yang lolos saringan, satu lembar
   * per orang. Dengan satu baris: berkas untuk orang itu saja.
   */
  async function eksporKartu(satu?: BarisRekap) {
    if (!hasil || !bahan) return;
    setMengekspor(satu ? `kartu-${satu.employeeId}` : "kartu");
    setSalah(null);
    try {
      const kartu = (satu ? [satu] : baris).map((b) =>
        susunKartuAbsen({ hasil, baris: b, absen: bahan.absen, cuti: bahan.cuti, lembur: bahan.masukLibur })
      );
      await eksporKartuAbsenExcel({
        kartu,
        dibuatOleh: profile?.name || "",
        namaBerkas: namaBerkasKartu(bulan, satu ? { employeeId: satu.employeeId, nama: satu.nama } : undefined),
      });
    } catch {
      setSalah("Berkas Excel absensi per karyawan gagal dibuat. Coba lagi.");
    } finally {
      setMengekspor(null);
    }
  }

  function bukaTeksWa() {
    if (!hasil || !bahan) return;
    setTersalin(false);
    setTeksWa(
      susunTeksWaRekap({
        hasil,
        baris,
        cuti: bahan.cuti,
        lembur: bahan.masukLibur,
        judul: keteranganSaringan ? `(${keteranganSaringan})` : undefined,
      })
    );
  }

  async function salinTeksWa() {
    if (!teksWa) return;
    try {
      await navigator.clipboard.writeText(teksWa.teks);
      setTersalin(true);
    } catch {
      // Peramban lama / izin ditolak: pilih isi kotak supaya bisa disalin manual.
      const el = document.getElementById("teks-wa-rekap") as HTMLTextAreaElement | null;
      el?.select();
    }
  }

  function aturUrutan(u: Urutan) {
    if (urutan === u) setNaik(!naik);
    else {
      setUrutan(u);
      // Angka masalah paling berguna dimulai dari yang terbesar.
      setNaik(u === "nama");
    }
  }

  function Kepala({ label, kolom, kanan }: { label: string; kolom: Urutan; kanan?: boolean }) {
    const aktif = urutan === kolom;
    return (
      <th className={kanan ? "text-right" : ""}>
        <button className="inline-flex items-center gap-1 font-semibold" onClick={() => aturUrutan(kolom)}>
          {label}
          <span className={aktif ? "text-kuning-400" : "text-allegro-100/50"}>{aktif ? (naik ? "▲" : "▼") : "↕"}</span>
        </button>
      </th>
    );
  }

  const Harian = ({ b }: { b: BarisRekap }) => (
    <div className="flex flex-wrap gap-1">
      {hasil!.tanggal.map((t) => {
        const k = b.harian[t];
        return (
          <div
            key={t}
            title={`${t}${hasil!.libur[t] ? ` · ${hasil!.libur[t]}` : ""}${k ? ` · ${ARTI_KODE[k]}` : ""}`}
            className={`w-8 rounded border border-line py-0.5 text-center text-[10px] leading-tight ${
              k ? WARNA[k] : "bg-white text-line"
            }`}
          >
            <div className="text-[9px] opacity-70">{Number(t.slice(8))}</div>
            <div className="font-semibold">{k || "·"}</div>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Kendali */}
      <div className="kartu !p-4">
        <div className="grid gap-3 md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_auto]">
          <input
            type="month"
            className="input-dasar"
            value={bulan}
            // Sesudah cut-off, periode gaji bulan berikutnya sudah berjalan.
            max={bulanGajiUntuk(hariIni)}
            onChange={(e) => e.target.value && setBulan(e.target.value)}
            aria-label="Bulan gaji"
          />
          <input
            className="input-dasar"
            placeholder="Cari nama, kode, atau divisi"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label="Cari karyawan"
          />
          <select className="input-dasar" value={divisi} onChange={(e) => setDivisi(e.target.value)} aria-label="Divisi">
            <option value="SEMUA">Semua divisi</option>
            {daftarDivisi.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 whitespace-nowrap text-sm text-muted">
            <input type="checkbox" checked={hanyaMasalah} onChange={(e) => setHanyaMasalah(e.target.checked)} />
            Hanya yang bermasalah
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-line p-0.5">
            {(["ringkasan", "harian"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTampilan(t)}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  tampilan === t ? "bg-allegro-700 font-semibold text-white" : "text-muted hover:text-ink"
                }`}
              >
                {t === "ringkasan" ? "Ringkasan" : "Rincian harian"}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ringan" onClick={muat} disabled={memuat}>
              {memuat ? "Memuat…" : "Muat ulang"}
            </button>
            <button className="btn-ringan" onClick={() => ekspor("excel")} disabled={!hasil || !baris.length || !!mengekspor}>
              {mengekspor === "excel" ? "Menyusun…" : "Ekspor Excel"}
            </button>
            <button
              className="btn-ringan"
              onClick={() => eksporKartu()}
              disabled={!hasil || !bahan || !baris.length || !!mengekspor}
              title="Satu lembar per karyawan: jam masuk, istirahat, pulang, dan lembur tiap tanggal"
            >
              {mengekspor === "kartu" ? "Menyusun…" : "Excel per karyawan"}
            </button>
            <button
              className="btn-ringan"
              onClick={bukaTeksWa}
              disabled={!hasil || !bahan || !baris.length}
              title="Rangkuman izin, sakit, cuti, lembur, dan absen terlewat per karyawan, siap ditempel di grup WhatsApp"
            >
              Teks WA
            </button>
            <button className="btn-utama" onClick={() => ekspor("pdf")} disabled={!hasil || !baris.length || !!mengekspor}>
              {mengekspor === "pdf" ? "Menyusun…" : "Ekspor PDF"}
            </button>
          </div>
        </div>
      </div>

      {salah && (
        <div className="mt-4">
          <Pesan jenis="gagal" isi={salah} />
        </div>
      )}

      <Modal judul="Teks rekap untuk WhatsApp" terbuka={!!teksWa} onTutup={() => setTeksWa(null)}>
        {teksWa && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              {teksWa.jumlahOrang} karyawan · {teksWa.jumlahKejadian} catatan. Mengikuti saringan yang sedang aktif.
              Boleh disunting dulu sebelum disalin.
            </p>
            <textarea
              id="teks-wa-rekap"
              className="input-dasar h-80 w-full font-mono text-xs"
              value={teksWa.teks}
              onChange={(e) => setTeksWa({ ...teksWa, teks: e.target.value })}
            />
            <div className="flex flex-wrap gap-2">
              <button className="btn-utama" onClick={salinTeksWa}>
                {tersalin ? "Tersalin ✓" : "Salin teks"}
              </button>
              <a
                className="btn-ringan"
                href={`https://wa.me/?text=${encodeURIComponent(teksWa.teks)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Buka WhatsApp
              </a>
            </div>
            <p className="text-[11px] text-muted">
              Tag nama (@) tidak bisa dibuat otomatis; tambahkan sendiri di WhatsApp bila perlu.
            </p>
          </div>
        )}
      </Modal>
      {pesanDraf && (
        <div className="mt-4">
          <Pesan jenis={pesanDraf.jenis} isi={pesanDraf.isi} />
        </div>
      )}

      {memuat && !hasil ? (
        <p className="mt-6 text-muted">Menghitung rekap {namaBulan(bulan)}…</p>
      ) : hasil && hasil.baris.length === 0 ? (
        <div className="kartu mt-4 text-center">
          <p className="text-sm text-muted">
            Belum ada staf kantor yang terdaftar. Rekap ini berisi karyawan aktif yang berposisi Staf/PIC atau punya
            kantor penempatan.
          </p>
        </div>
      ) : hasil ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
            <Kotak label="Rata-rata kehadiran" nilai={`${total.rataHadir}%`} keterangan={`${total.orang} karyawan`} />
            <Kotak label="Alpa" nilai={total.alpa} keterangan={`${total.orangAlpa} orang`} merah={total.alpa > 0} />
            <Kotak label="Terlambat" nilai={total.telat} keterangan={`${total.menitTelat} menit seluruhnya`} />
            <Kotak
              label="Denda telat"
              nilai={rupiah(total.denda)}
              keterangan={total.orangSp ? `${total.orangSp} orang capai SP 1` : "belum ada yang capai SP 1"}
              merah={total.orangSp > 0}
            />
            <Kotak label="Tidak absen pulang" nilai={total.tidakPulang} merah={total.tidakPulang > 0} />
            <Kotak label="Pengajuan menunggu" nilai={total.menunggu} keterangan="belum diputuskan" />
          </div>

          <p className="mt-4 text-xs text-muted">
            Gaji {namaBulan(bulan)} · periode <b className="text-ink">{teksPeriodeGaji(bulan)}</b> · menampilkan{" "}
            {baris.length} dari {hasil.baris.length} karyawan
            {periodeGaji(bulan).selesai >= hariIni && " · periode berjalan, dinilai sampai kemarin"}
          </p>

          {baris.length === 0 ? (
            <div className="kartu mt-2 text-center">
              <p className="text-sm text-muted">Tidak ada karyawan yang cocok dengan saringan.</p>
            </div>
          ) : tampilan === "ringkasan" ? (
            <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-white">
              <table className="tabel-padat min-w-[1180px]">
                <thead>
                  <tr>
                    <th className="w-8">No</th>
                    <Kepala label="Nama" kolom="nama" />
                    <th className="text-right">Hari kerja</th>
                    <th className="text-right">Hadir</th>
                    <Kepala label="Telat" kolom="terlambatKali" kanan />
                    <th className="text-right">Menit telat</th>
                    <th className="text-right">Skor</th>
                    <Kepala label="Denda" kolom="dendaTelat" kanan />
                    <th className="text-right">Tdk pulang</th>
                    <th className="text-right">Cuti</th>
                    <th className="text-right">Sakit</th>
                    <th className="text-right">Izin</th>
                    <th className="text-right">Dinas</th>
                    <th className="text-right">Menunggu</th>
                    <Kepala label="Alpa" kolom="alpa" kanan />
                    <th className="text-right">Jam kerja</th>
                    <Kepala label="% Hadir" kolom="persenHadir" kanan />
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((b, i) => (
                    <Fragment key={b.employeeId}>
                      <tr className="cursor-pointer" onClick={() => setBuka(buka === b.employeeId ? null : b.employeeId)}>
                        <td className="text-muted">{i + 1}</td>
                        <td className="max-w-[220px]">
                          <p className="truncate font-semibold text-ink">
                            <span className="mr-1 text-muted">{buka === b.employeeId ? "▾" : "▸"}</span>
                            {b.nama}
                          </p>
                          <p className="text-[10px] text-muted">
                            {b.employeeId}
                            {b.divisi ? ` · ${b.divisi}` : ""}
                          </p>
                        </td>
                        <td className="text-right">{b.hariKerja}</td>
                        <td className="text-right font-semibold text-ink">{b.hadir}</td>
                        <td className={`text-right ${b.terlambatKali ? "font-semibold text-amber-800" : ""}`}>{b.terlambatKali}</td>
                        <td className="text-right">{b.terlambatMenit}</td>
                        <td className={`text-right ${b.capaiSp ? "font-bold text-bahaya" : ""}`}>
                          {b.skorTelat}
                          {b.capaiSp && <span className="ml-1 rounded bg-red-100 px-1 text-[9px]">SP 1</span>}
                          {b.capaiSp && bolehBuatDraf && (
                            <div className="mt-1">
                              {drafAda.has(b.employeeId) ? (
                                <span className="text-[10px] font-normal text-muted">draf SP ada</span>
                              ) : (
                                <button
                                  className="btn-kuning !px-2 !py-0.5 text-[11px]"
                                  disabled={membuatDraf !== null}
                                  onClick={(e) => {
                                    // Klik baris membuka rincian harian; tombol ini jangan ikut.
                                    e.stopPropagation();
                                    buatDraf(b);
                                  }}
                                >
                                  {membuatDraf === b.employeeId ? "Membuat…" : "Buat draf SP"}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-right">{b.dendaTelat ? rupiah(b.dendaTelat) : "-"}</td>
                        <td className={`text-right ${b.tidakAbsenPulang ? "font-semibold text-amber-800" : ""}`}>
                          {b.tidakAbsenPulang}
                        </td>
                        <td className="text-right">{b.cuti}</td>
                        <td className="text-right">{b.sakit}</td>
                        <td className="text-right">{b.izin}</td>
                        <td className="text-right">{b.dinas}</td>
                        <td className="text-right">{b.menunggu}</td>
                        <td className={`text-right ${b.alpa ? "font-bold text-bahaya" : ""}`}>{b.alpa}</td>
                        <td className="text-right">{b.jamKerja}</td>
                        <td className="text-right font-semibold text-ink">{b.persenHadir}%</td>
                        <td className="text-right">
                          <button
                            className="btn-ringan !px-2 !py-1 !text-xs"
                            disabled={!bahan || !!mengekspor}
                            title={`Unduh Excel absensi ${b.nama}`}
                            onClick={(e) => {
                              // Klik baris membuka rincian harian; tombol ini jangan ikut.
                              e.stopPropagation();
                              eksporKartu(b);
                            }}
                          >
                            {mengekspor === `kartu-${b.employeeId}` ? "…" : "Excel"}
                          </button>
                        </td>
                      </tr>
                      {buka === b.employeeId && (
                        <tr>
                          <td colSpan={18} className="!bg-allegro-50 !py-3">
                            <Harian b={b} />
                            {(b.terlambatBerizin > 0 || b.terlambatMenungguIzin > 0) && (
                              <p className="mt-2 text-[11px] text-muted">
                                {b.terlambatBerizin > 0 && `${b.terlambatBerizin} kali telat berizin (bebas denda). `}
                                {b.terlambatMenungguIzin > 0 &&
                                  `${b.terlambatMenungguIzin} kali telat izinnya masih diajukan — denda ditahan sampai diputuskan.`}
                              </p>
                            )}
                            {(b.istirahatLebihKali > 0 || b.istirahatTerbuka > 0) && (
                              <p className="mt-2 text-[11px] text-muted">
                                {b.istirahatLebihKali > 0 &&
                                  `Istirahat lebih dari 1 jam ${b.istirahatLebihKali} kali (total lebih ${b.istirahatLebihMenit} menit) — dicatat saja. `}
                                {b.istirahatTerbuka > 0 &&
                                  `${b.istirahatTerbuka} kali istirahat tidak ditutup — tentukan jamnya di Absensi Kantor.`}
                              </p>
                            )}
                            {b.masukHariLibur > 0 && (
                              <p className="mt-2 text-[11px] text-muted">
                                Masuk di hari libur {b.masukHariLibur} kali — tidak dihitung sebagai hari kerja.
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-white">
              <table className="tabel-padat tetap-tabel">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 min-w-[180px]">Nama</th>
                    {hasil.tanggal.map((t) => (
                      <th
                        key={t}
                        className={`!px-0 text-center ${t in hasil.libur ? "!bg-muted" : ""}`}
                        title={hasil.libur[t] || ""}
                      >
                        <div>{Number(t.slice(8))}</div>
                        <div className="text-[9px] font-normal opacity-80">{hariDari(t)}</div>
                      </th>
                    ))}
                    <th className="text-right">Alpa</th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((b) => (
                    <tr key={b.employeeId}>
                      <td className="sticky left-0 z-10 max-w-[180px] truncate bg-inherit font-semibold text-ink">
                        {b.nama}
                      </td>
                      {hasil.tanggal.map((t) => {
                        const k = b.harian[t];
                        return (
                          <td key={t} className={`!px-0 text-center text-[10px] ${k ? WARNA[k] : ""}`} title={k ? ARTI_KODE[k] : ""}>
                            {k}
                          </td>
                        );
                      })}
                      <td className={`text-right ${b.alpa ? "font-bold text-bahaya" : ""}`}>{b.alpa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Legenda */}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted">
            {Object.entries(ARTI_KODE).map(([k, arti]) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className={`grid h-4 w-5 place-items-center rounded border border-line text-[10px] ${WARNA[k as Exclude<KodeHari, "">]}`}>
                  {k}
                </span>
                {arti}
              </span>
            ))}
          </div>

          <div className="mt-4 grid gap-4 text-xs leading-relaxed text-muted md:grid-cols-2">
            <div>
              <p className="mb-1 font-semibold text-ink">Cara menghitung alpa</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>Alpa = hari kerja yang sudah lewat (Senin–Sabtu, bukan hari libur) tanpa absen dan tanpa cuti/izin yang disetujui.</li>
                <li>
                  Pengajuan yang belum diputuskan masuk kolom <b>Menunggu</b>, bukan alpa. Putuskan dulu di Kelola Cuti
                  supaya rekapnya final.
                </li>
                <li>Izin per jam (datang terlambat, pulang awal) tidak menghapus catatan telatnya.</li>
                <li>Hari sebelum tanggal masuk karyawan tidak dinilai.</li>
                <li>
                  Rekap mengikuti periode gaji: cut-off tanggal 26, jadi satu bulan gaji dihitung dari tanggal 27 bulan
                  sebelumnya sampai tanggal 26.
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-1 font-semibold text-ink">Denda telat (pengumuman 1 April 2025)</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>1–15 menit: Rp15.000</li>
                <li>16–30 menit: Rp30.000</li>
                <li>31–60 menit: Rp60.000</li>
                <li>Lebih dari 60 menit: Rp75.000</li>
                <li>Telat dengan izin &quot;Datang terlambat&quot; yang disetujui bebas denda.</li>
                <li>
                  Skor {BATAS_SKOR_SP} dalam sebulan berarti SP 1 — terbitkan lewat menu Surat Peringatan.
                </li>
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}

export default function RekapBulanan() {
  return (
    <Guard izinkan={["ADMIN", "HR", "OWNER", "FINANCE"]}>
      <Shell judul="Rekap Bulanan Absensi Kantor" keterangan="Kehadiran, keterlambatan, cuti, dan alpa per karyawan." lebar>
        <Isi />
      </Shell>
    </Guard>
  );
}
