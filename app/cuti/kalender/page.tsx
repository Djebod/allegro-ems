"use client";

import { useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { pantauCutiBawahan, pantauHariLibur, pantauPengajuan } from "@/lib/data-cuti";
import { JENIS_CUTI, TEKS_TAHAP_CUTI, tahapCuti } from "@/lib/cuti";
import { keTanggal, tanggalPendek } from "@/lib/absensi";
import { cutiDalamRentang, cutiPadaTanggal, mingguBulan, tampilDiKalender, warnaJenisCuti } from "@/lib/kalender-cuti";
import type { HariLibur, PengajuanCuti } from "@/types";

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
/** Baris per sel sebelum diringkas "+N lagi", seperti kalender contoh. */
const MAKS_PER_SEL = 2;

// Pengelola melihat semua; selain itu miliknya sendiri + bawahannya
// (pilihan Bang Syam, 10 Des 2026). Rules leaveRequests sudah membatasi sama.
const PENGELOLA = ["ADMIN", "HR", "OWNER", "FINANCE"];

function Isi() {
  const { profile } = useAuth();
  const pengelola = PENGELOLA.includes(profile?.role || "");
  const saya = profile?.employeeId || "";

  const hariIni = keTanggal(new Date());
  const [tahun, setTahun] = useState(Number(hariIni.slice(0, 4)));
  const [bulan, setBulan] = useState(Number(hariIni.slice(5, 7)));
  const [mode, setMode] = useState<"BULAN" | "DAFTAR">("BULAN");
  const [divisi, setDivisi] = useState("");
  const [hanyaSaya, setHanyaSaya] = useState(false);
  const [tampilMenunggu, setTampilMenunggu] = useState(true);
  const [detail, setDetail] = useState<PengajuanCuti | null>(null);
  const [selTerbuka, setSelTerbuka] = useState<string | null>(null);
  const [salah, setSalah] = useState<string | null>(null);

  const [semua, setSemua] = useState<PengajuanCuti[]>([]);
  const [milikSaya, setMilikSaya] = useState<PengajuanCuti[]>([]);
  const [bawahan, setBawahan] = useState<PengajuanCuti[]>([]);
  const [libur, setLibur] = useState<HariLibur[]>([]);

  // Layar HP terlalu sempit untuk 7 kolom: mulai dari tampilan daftar.
  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setMode("DAFTAR");
  }, []);

  useEffect(() => {
    const gagal = () => setSalah("Data cuti tidak bisa dibaca. Pastikan Security Rules terbaru sudah di-publish.");
    if (pengelola) return pantauPengajuan(setSemua, gagal);
    if (!saya) return;
    const a = pantauPengajuan(setMilikSaya, gagal, saya);
    const b = pantauCutiBawahan(saya, setBawahan, () => setBawahan([]));
    return () => {
      a();
      b();
    };
  }, [pengelola, saya]);

  useEffect(() => pantauHariLibur(tahun, setLibur, () => {}), [tahun]);

  const sumber = useMemo(() => {
    if (pengelola) return semua;
    const peta = new Map<string, PengajuanCuti>();
    for (const p of [...milikSaya, ...bawahan]) peta.set(p.id, p);
    return [...peta.values()];
  }, [pengelola, semua, milikSaya, bawahan]);

  const daftarDivisi = useMemo(
    () => [...new Set(sumber.map((p) => p.divisi).filter(Boolean))].sort(),
    [sumber]
  );

  const terlihat = useMemo(
    () =>
      sumber.filter(
        (p) =>
          tampilDiKalender(p) &&
          (tampilMenunggu || p.status === "DISETUJUI") &&
          (!divisi || p.divisi === divisi) &&
          (!hanyaSaya || p.employeeId === saya)
      ),
    [sumber, tampilMenunggu, divisi, hanyaSaya, saya]
  );

  const minggu = useMemo(() => mingguBulan(tahun, bulan), [tahun, bulan]);
  const awalBulan = `${tahun}-${String(bulan).padStart(2, "0")}-01`;
  const akhirBulan = keTanggal(new Date(tahun, bulan, 0));
  const petaLibur = useMemo(() => new Map(libur.map((l) => [l.tanggal, l.nama])), [libur]);

  const dalamBulan = useMemo(
    () =>
      cutiDalamRentang(terlihat, awalBulan, akhirBulan).sort(
        (a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai) || a.employeeName.localeCompare(b.employeeName)
      ),
    [terlihat, awalBulan, akhirBulan]
  );

  function geser(n: number) {
    const d = new Date(tahun, bulan - 1 + n, 1);
    setTahun(d.getFullYear());
    setBulan(d.getMonth() + 1);
  }

  function Pita({ p }: { p: PengajuanCuti }) {
    const menunggu = p.status === "DIAJUKAN";
    return (
      <button
        type="button"
        onClick={() => setDetail(p)}
        className={`block w-full truncate rounded border-2 bg-white px-1 py-0.5 text-left text-[10px] leading-tight text-ink hover:bg-surface ${
          menunggu ? "border-dashed opacity-80" : ""
        }`}
        style={{ borderColor: warnaJenisCuti(p.jenis) }}
        title={`${p.employeeName} | ${JENIS_CUTI[p.jenis]?.label || p.jenis}${menunggu ? " (menunggu)" : ""}`}
      >
        {p.employeeName} | {JENIS_CUTI[p.jenis]?.label || p.jenis}
      </button>
    );
  }

  const isiSel = selTerbuka ? cutiPadaTanggal(terlihat, selTerbuka) : [];

  return (
    <>
      <div className="kartu mb-4 flex flex-wrap items-center gap-3">
        {pengelola && (
          <select className="input-dasar w-full sm:w-auto sm:min-w-[12rem]" value={divisi} onChange={(e) => setDivisi(e.target.value)}>
            <option value="">Semua divisi</option>
            {daftarDivisi.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}
        {saya && (
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={hanyaSaya} onChange={(e) => setHanyaSaya(e.target.checked)} />
            Hanya cuti saya
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={tampilMenunggu} onChange={(e) => setTampilMenunggu(e.target.checked)} />
          Tampilkan yang masih menunggu
        </label>
        {!pengelola && (
          <p className="w-full text-xs text-muted">Yang tampil: cuti Anda sendiri dan cuti bawahan langsung Anda.</p>
        )}
      </div>

      {salah && (
        <div className="mb-4">
          <Pesan jenis="gagal" isi={salah} />
        </div>
      )}

      <div className="kartu">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex">
            <button className={mode === "BULAN" ? "btn-utama rounded-r-none" : "btn-ringan rounded-r-none"} onClick={() => setMode("BULAN")}>
              Bulan
            </button>
            <button className={mode === "DAFTAR" ? "btn-utama rounded-l-none" : "btn-ringan rounded-l-none"} onClick={() => setMode("DAFTAR")}>
              Daftar
            </button>
          </div>
          <h2 className="w-full text-lg font-semibold text-ink sm:ml-auto sm:w-auto">
            {NAMA_BULAN[bulan - 1]} {tahun}
          </h2>
          <button
            className="btn-ringan"
            onClick={() => {
              setTahun(Number(hariIni.slice(0, 4)));
              setBulan(Number(hariIni.slice(5, 7)));
            }}
          >
            Hari ini
          </button>
          <button className="btn-ringan" onClick={() => geser(-1)} aria-label="Bulan sebelumnya">
            ‹
          </button>
          <button className="btn-ringan" onClick={() => geser(1)} aria-label="Bulan berikutnya">
            ›
          </button>
        </div>

        {mode === "BULAN" ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[700px] grid-cols-7 border-l border-t border-line text-xs">
              {NAMA_HARI.map((h) => (
                <div key={h} className="border-b border-r border-line bg-surface py-2 text-center font-semibold text-muted">
                  {h}
                </div>
              ))}
              {minggu.flat().map((t) => {
                const luar = t.slice(0, 7) !== awalBulan.slice(0, 7);
                const isi = cutiPadaTanggal(terlihat, t);
                const minggu0 = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8))).getDay() === 0;
                const namaLibur = petaLibur.get(t);
                return (
                  <div
                    key={t}
                    className={`min-h-[110px] border-b border-r border-line p-1 ${
                      minggu0 || namaLibur ? "bg-red-50/60" : ""
                    } ${t === hariIni ? "ring-2 ring-inset ring-allegro-500" : ""}`}
                  >
                    <div className="mb-1 flex items-start justify-between gap-1">
                      <span className="truncate text-[9px] text-red-700" title={namaLibur}>
                        {namaLibur || ""}
                      </span>
                      <span className={`text-sm ${luar ? "text-muted/50" : minggu0 || namaLibur ? "text-red-700" : "text-ink"}`}>
                        {Number(t.slice(8))}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {isi.slice(0, MAKS_PER_SEL).map((p) => (
                        <Pita key={p.id} p={p} />
                      ))}
                      {isi.length > MAKS_PER_SEL && (
                        <button className="text-[10px] text-muted hover:underline" onClick={() => setSelTerbuka(t)}>
                          +{isi.length - MAKS_PER_SEL} lagi
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : dalamBulan.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Tidak ada cuti di bulan ini.</p>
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
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {dalamBulan.map((p) => (
                  <tr key={p.id} className="cursor-pointer" onClick={() => setDetail(p)}>
                    <td className="font-semibold text-ink">{p.employeeName}</td>
                    <td className="text-muted">{p.divisi || "—"}</td>
                    <td>
                      <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: warnaJenisCuti(p.jenis) }} />
                      {JENIS_CUTI[p.jenis]?.label || p.jenis}
                    </td>
                    <td className="whitespace-nowrap">
                      {tanggalPendek(p.tanggalMulai)}
                      {p.tanggalSelesai !== p.tanggalMulai && ` – ${tanggalPendek(p.tanggalSelesai)}`}
                    </td>
                    <td className="text-right">{p.jumlahHari || "—"}</td>
                    <td className="text-xs">{p.status === "DISETUJUI" ? "Disetujui" : TEKS_TAHAP_CUTI[tahapCuti(p)]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-muted">
          {[
            ["TAHUNAN", "Cuti tahunan"],
            ["SAKIT", "Sakit"],
            ["MELAHIRKAN", "Cuti khusus"],
            ["TIDAK_MASUK_KERJA", "Izin"],
            ["CUTI_BERSAMA", "Cuti bersama"],
          ].map(([j, l]) => (
            <span key={j} className="flex items-center gap-1">
              <span className="inline-block h-3 w-5 rounded border-2" style={{ borderColor: warnaJenisCuti(j) }} />
              {l}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-5 rounded border-2 border-dashed border-muted" />
            masih menunggu persetujuan
          </span>
        </div>
      </div>

      <Modal judul={selTerbuka ? `Cuti ${tanggalPendek(selTerbuka)}` : ""} terbuka={Boolean(selTerbuka)} onTutup={() => setSelTerbuka(null)}>
        <div className="space-y-1">
          {isiSel.map((p) => (
            <Pita key={p.id} p={p} />
          ))}
        </div>
      </Modal>

      <Modal judul={detail ? detail.employeeName : ""} terbuka={Boolean(detail)} onTutup={() => setDetail(null)}>
        {detail && (
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-ink">
              {JENIS_CUTI[detail.jenis]?.label || detail.jenis} · {detail.jumlahHari || "—"} hari
            </p>
            <p className="text-muted">
              {tanggalPendek(detail.tanggalMulai)}
              {detail.tanggalSelesai !== detail.tanggalMulai && ` – ${tanggalPendek(detail.tanggalSelesai)}`} {detail.tanggalMulai.slice(0, 4)}
            </p>
            {detail.divisi && <p className="text-muted">Divisi: {detail.divisi}</p>}
            <p className="text-muted">
              Status: {detail.status === "DISETUJUI" ? `disetujui${detail.diputuskanOleh ? ` oleh ${detail.diputuskanOleh}` : ""}` : TEKS_TAHAP_CUTI[tahapCuti(detail)]}
            </p>
            {pengelola && detail.alasan && <p className="text-muted">Alasan: {detail.alasan}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}

export default function HalamanKalenderCuti() {
  return (
    <Guard izinkan={["ADMIN", "FINANCE", "HR", "OWNER", "KARYAWAN"]}>
      <Shell judul="Kalender Cuti" keterangan="Siapa yang cuti dan izin, per tanggal." lebar>
        <Isi />
      </Shell>
    </Guard>
  );
}
