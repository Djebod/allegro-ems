"use client";

import { useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import {
  kolomAjuanTerkunci,
  labelKolomAjuan,
  nilaiAjuan,
  pantauSemuaAjuan,
  putuskanAjuanData,
  type AjuanData,
} from "@/lib/data-ajuan-data";
import { pantauPengaturanKaryawan } from "@/lib/data-pengaturan-fitur";
import { normalPengaturanKaryawan, type PengaturanKaryawan } from "@/lib/pengaturan-fitur";

/* Persetujuan perubahan data pribadi karyawan (5 Des 2026): Finance (Firda),
   Owner sebagai cadangan untuk ajuan milik Finance. Rules menolak menyetujui
   ajuan milik sendiri. */

const WARNA: Record<string, string> = {
  MENUNGGU: "bg-kuning-400/40 text-allegro-700",
  DISETUJUI: "bg-green-100 text-green-800",
  DITOLAK: "bg-red-100 text-bahaya",
  DIBATALKAN: "bg-surface text-muted",
};

function teksWaktu(w?: { toDate?: () => Date }): string {
  const d = w?.toDate?.();
  if (!d) return "—";
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Kolom yang ditampilkan (id foto disembunyikan; cukup gambarnya). */
function kolomTampil(a: AjuanData): string[] {
  return (a.berubah || Object.keys(a.baru || {})).filter((k) => k !== "profilePublicId");
}

function Nilai({ k, v }: { k: string; v?: string }) {
  if (!v) return <span className="text-muted">(kosong)</span>;
  if (k === "profilePhotoUrl")
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={v} alt="" className="h-16 w-16 rounded-lg object-cover" />;
  return <span className="whitespace-pre-wrap break-words">{v}</span>;
}

function Isi() {
  const { profile, user } = useAuth();
  const [ajuan, setAjuan] = useState<AjuanData[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [tab, setTab] = useState<"MENUNGGU" | "RIWAYAT">("MENUNGGU");
  const [cari, setCari] = useState("");
  const [pesan, setPesan] = useState<{ isi: string; jenis: "gagal" | "berhasil" } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [tolak, setTolak] = useState<AjuanData | null>(null);
  const [alasan, setAlasan] = useState("");
  const [pengaturan, setPengaturan] = useState<PengaturanKaryawan>(() => normalPengaturanKaryawan(null));

  useEffect(() => pantauPengaturanKaryawan(setPengaturan), []);

  useEffect(
    () =>
      pantauSemuaAjuan(
        (a) => {
          setAjuan(a);
          setMemuat(false);
        },
        () => {
          setPesan({ isi: "Ajuan tidak bisa dibaca. Pastikan Firestore rules terbaru sudah di-Publish.", jenis: "gagal" });
          setMemuat(false);
        }
      ),
    []
  );

  const tampil = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return ajuan
      .filter((a) => (tab === "MENUNGGU" ? a.status === "MENUNGGU" : a.status !== "MENUNGGU"))
      .filter((a) => !k || [a.employeeName, a.employeeId, a.diajukanOlehEmail, a.diputuskanOleh].join(" ").toLowerCase().includes(k));
  }, [ajuan, tab, cari]);

  const jumlahMenunggu = ajuan.filter((a) => a.status === "MENUNGGU").length;
  const milikSendiri = (a: AjuanData) => !!profile?.employeeId && a.employeeId === profile.employeeId;

  async function setujui(a: AjuanData) {
    if (!user || !profile) return;
    if (!window.confirm(`Setujui perubahan data ${a.employeeName}? Data karyawannya langsung diperbarui.`)) return;
    setSibuk(true);
    setPesan(null);
    try {
      await putuskanAjuanData({ ajuan: a, setuju: true, olehUid: user.uid, olehNama: profile.name || "" });
      setPesan({ isi: `Data ${a.employeeName} diperbarui.`, jenis: "berhasil" });
    } catch {
      setPesan({ isi: "Gagal disetujui. Periksa koneksi dan Security Rules.", jenis: "gagal" });
    } finally {
      setSibuk(false);
    }
  }

  async function kirimTolak() {
    if (!tolak || !user || !profile) return;
    setSibuk(true);
    setPesan(null);
    try {
      await putuskanAjuanData({ ajuan: tolak, setuju: false, alasan, olehUid: user.uid, olehNama: profile.name || "" });
      setPesan({ isi: `Ajuan ${tolak.employeeName} ditolak.`, jenis: "berhasil" });
      setTolak(null);
    } catch (e) {
      setPesan({ isi: e instanceof Error ? e.message : "Gagal ditolak.", jenis: "gagal" });
    } finally {
      setSibuk(false);
    }
  }

  if (memuat) return <p className="text-muted">Memuat…</p>;

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={tab === "MENUNGGU" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("MENUNGGU")}>
          Menunggu ({jumlahMenunggu})
        </button>
        <button className={tab === "RIWAYAT" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("RIWAYAT")}>
          Riwayat
        </button>
        <input
          className="input-dasar w-full sm:ml-auto sm:w-72"
          placeholder="Cari nama / kode karyawan"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      </div>

      {pesan && (
        <div className="mb-4">
          <Pesan jenis={pesan.jenis} isi={pesan.isi} />
        </div>
      )}

      {!tampil.length && (
        <div className="kartu text-center text-sm text-muted">
          {tab === "MENUNGGU" ? "Tidak ada ajuan yang menunggu." : "Belum ada riwayat."}
        </div>
      )}

      <div className="space-y-4">
        {tampil.map((a) => (
          <div key={a.id} className="kartu">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-ink">
                  {a.employeeName} <span className="text-xs text-muted">({a.employeeId})</span>
                </p>
                <p className="text-xs text-muted">
                  Diajukan {teksWaktu(a.diajukanPada)} oleh {a.diajukanOlehEmail}
                </p>
              </div>
              <span className={`label-status ${WARNA[a.status] || ""}`}>{a.status}</span>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="tabel-padat">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Lama</th>
                    <th>Baru</th>
                  </tr>
                </thead>
                <tbody>
                  {kolomTampil(a).map((k) => (
                    <tr key={k}>
                      <td className="font-semibold text-ink">{labelKolomAjuan(k, pengaturan)}</td>
                      <td>
                        <Nilai k={k} v={nilaiAjuan(a.lama, k)} />
                      </td>
                      <td className="font-semibold text-ink">
                        <Nilai k={k} v={nilaiAjuan(a.baru, k)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {a.status === "MENUNGGU" && kolomAjuanTerkunci(a, pengaturan).length > 0 && (
              <div className="mt-3">
                <Pesan
                  jenis="gagal"
                  isi={`Kolom ${kolomAjuanTerkunci(a, pengaturan)
                    .map((k) => labelKolomAjuan(k, pengaturan))
                    .join(", ")} sudah dikunci di Pengaturan fitur sejak ajuan ini dikirim. Ajuan ini tidak bisa disetujui; tolak dan minta karyawan mengajukan ulang, atau buka lagi kolomnya.`}
                />
              </div>
            )}
            {a.status === "MENUNGGU" ? (
              milikSendiri(a) ? (
                <p className="mt-3 text-xs text-muted">Ajuan data Anda sendiri — disetujui oleh Owner.</p>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn-ringan flex-1 text-bahaya"
                    disabled={sibuk}
                    onClick={() => {
                      setAlasan("");
                      setTolak(a);
                    }}
                  >
                    Tolak
                  </button>
                  <button
                    className="btn-utama flex-1"
                    disabled={sibuk || kolomAjuanTerkunci(a, pengaturan).length > 0}
                    onClick={() => setujui(a)}
                  >
                    Setujui
                  </button>
                </div>
              )
            ) : (
              <p className="mt-3 text-xs text-muted">
                {a.status === "DIBATALKAN"
                  ? "Dibatalkan oleh pengaju (diganti ajuan yang lebih baru atau ditarik)."
                  : `${a.status === "DISETUJUI" ? "Disetujui" : "Ditolak"} oleh ${a.diputuskanOleh || "—"} · ${teksWaktu(a.diputuskanPada)}`}
                {a.alasanTolak ? ` · Alasan: ${a.alasanTolak}` : ""}
              </p>
            )}
          </div>
        ))}
      </div>

      <Modal judul={tolak ? `Tolak ajuan ${tolak.employeeName}` : ""} terbuka={!!tolak} onTutup={() => setTolak(null)}>
        <div className="space-y-4">
          <Field label="Alasan penolakan" wajib bantuan="Terlihat oleh karyawannya di Beranda.">
            <textarea className="input-dasar" rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} />
          </Field>
          <button className="btn-utama w-full" disabled={sibuk || !alasan.trim()} onClick={kirimTolak}>
            {sibuk ? "Menyimpan…" : "Tolak ajuan"}
          </button>
        </div>
      </Modal>
    </>
  );
}

export default function HalamanAjuanData() {
  return (
    <Guard izinkan={["FINANCE", "OWNER"]}>
      <Shell
        judul="Ajuan Data Karyawan"
        keterangan="Perubahan data pribadi dari karyawan baru berlaku setelah disetujui. Kolom yang boleh diajukan diatur di Pengaturan fitur."
        lebar
      >
        <Isi />
      </Shell>
    </Guard>
  );
}
