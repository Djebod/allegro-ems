"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { tanggalHariIni } from "@/lib/absensi";
import { bacaAngka, keRupiah, rupiahPenuh } from "@/lib/rupiah";
import { namaBulan } from "@/lib/rekap-kantor";
import { periodeGaji, teksPeriodeGaji } from "@/lib/periode-gaji";
import {
  NAMA_STATUS,
  SAMARAN_GAJI,
  bolehLihatGaji,
  hitungAngka,
  jumlahPerBagian,
  MAKS_PEMBAGIAN_BAYAR,
  periksaPembagian,
  rapikanPembagian,
  peringatanItem,
  warnaStatus,
  type IsianManual,
  teksJumlahSatuan,
} from "@/lib/payroll-bulanan";
import TombolLihatGaji from "@/components/TombolLihatGaji";
import {
  hapusPayrollBulanan,
  hitungUlangBulanan,
  kembalikanBulananKeDraft,
  majukanStatusBulanan,
  pantauItemBulanan,
  pantauSlipBulan,
  susunSlip,
  terbitkanSlipYangKurang,
  pantauPayrollBulanan,
  statusBerikutBulanan,
  ubahItemBulanan,
} from "@/lib/data-payroll-bulanan";
import { eksporPayrollBulananExcel, eksporPayrollBulananPdf } from "@/lib/ekspor-payroll-bulanan";
import { namaBerkasSlip, pratinjauSlipPdf, unduhSlipPdf } from "@/lib/slip-gaji";
import { ambilLemburDisetujui } from "@/lib/data-lembur";
import { totalJamLemburDisetujui, totalJamMasukLiburDisetujui } from "@/lib/lembur";
import { semuaKaryawan, semuaProyek } from "@/lib/data";
import { BULAN_MULAI_CUT_OFF_GAJI, REKENING_PEMBAYAR, TARIF_INSENTIF_PROYEK } from "@/lib/constants";
import type { ItemPayrollBulanan, PayrollBulanan, PembagianBayar, PengajuanLembur, Project, SlipGaji, StatusPayroll } from "@/types";

const TOMBOL_MAJU: Record<StatusPayroll, string> = {
  DRAFT: "Ajukan untuk diperiksa",
  REVIEW: "Setujui",
  APPROVED: "Tandai sudah dibayar",
  PAID: "Kunci payroll",
  LOCKED: "",
};

const r = (n: number) => keRupiah(n || 0);

/** Kotak isian rupiah: menampilkan titik ribuan, menyimpan angka. */
function IsianRupiah({
  nilai,
  ubah,
  mati,
}: {
  nilai: number;
  ubah: (n: number) => void;
  mati?: boolean;
}) {
  return (
    <input
      className="input-dasar"
      inputMode="numeric"
      disabled={mati}
      value={nilai ? keRupiah(nilai) : ""}
      placeholder="0"
      onChange={(e) => ubah(bacaAngka(e.target.value))}
    />
  );
}

function Isi({ bulan }: { bulan: string }) {
  const { profile } = useAuth();
  const router = useRouter();
  const adalahOwner = profile?.role === "OWNER";
  const bolehGaji = bolehLihatGaji(profile?.role);
  // Kolom gaji pokok selalu mulai tersamar setiap halaman dibuka.
  const [tampilGaji, setTampilGaji] = useState(false);
  const gaji = (n: number) => (bolehGaji && tampilGaji ? r(n) : SAMARAN_GAJI);

  const [p, setP] = useState<PayrollBulanan | null | undefined>(undefined);
  const [items, setItems] = useState<ItemPayrollBulanan[]>([]);
  const [salah, setSalah] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [hanyaPeringatan, setHanyaPeringatan] = useState(false);

  const [ubah, setUbah] = useState<ItemPayrollBulanan | null>(null);
  const [isian, setIsian] = useState<IsianManual | null>(null);
  const [salahForm, setSalahForm] = useState<string | null>(null);
  /** Proyek untuk pembagian gaji ke beberapa rekening/proyek. */
  const [proyek, setProyek] = useState<Project[]>([]);
  useEffect(() => {
    semuaProyek()
      .then((d) => setProyek(d.sort((a, b) => a.name.localeCompare(b.name, "id"))))
      .catch(() => setProyek([]));
  }, []);
  const [slipTerbit, setSlipTerbit] = useState<SlipGaji[]>([]);

  const sudahDibayar = p?.status === "PAID" || p?.status === "LOCKED";
  useEffect(() => {
    // Hanya yang berhak melihat gaji yang membaca daftar slip.
    if (!sudahDibayar || !bolehLihatGaji(profile?.role)) return;
    return pantauSlipBulan(bulan, setSlipTerbit, () => setSlipTerbit([]));
  }, [bulan, sudahDibayar, profile?.role]);

  /** Slip dari halaman ini: slip resmi kalau sudah dibayar, draf kalau belum. */
  async function unduhSlip(kode?: string) {
    const dipilih = await susunSlip(bulan, profile?.name || "", kode);
    await unduhSlipPdf({ slip: dipilih, namaBerkas: namaBerkasSlip(bulan, kode), draf: !sudahDibayar });
  }

  /**
   * Pratinjau slip satu orang di layar (permintaan client, 30 Nov 2026):
   * Finance memeriksa slipnya dulu, baru mengunduh kalau sudah benar.
   */
  const [lihatSlip, setLihatSlip] = useState<{ url: string; nama: string; kode: string; berkas: string } | null>(null);
  async function bukaPratinjauSlip(i: ItemPayrollBulanan) {
    const slip = await susunSlip(bulan, profile?.name || "", i.employeeId);
    const berkas = namaBerkasSlip(bulan, i.employeeId);
    const url = await pratinjauSlipPdf({ slip, namaBerkas: berkas, draf: !sudahDibayar });
    setLihatSlip({ url, nama: i.employeeName, kode: i.employeeId, berkas });
  }
  function tutupPratinjauSlip() {
    // Alamat blob memegang PDF di memori sampai dilepas.
    if (lihatSlip) URL.revokeObjectURL(lihatSlip.url);
    setLihatSlip(null);
  }

  useEffect(() => {
    const gagal = () => setSalah("Data payroll tidak bisa dibaca. Pastikan Security Rules terbaru sudah di-publish.");
    const a = pantauPayrollBulanan(bulan, setP, gagal);
    const b = pantauItemBulanan(bulan, setItems, gagal);
    return () => {
      a();
      b();
    };
  }, [bulan]);

  /**
   * Lembur staf kantor dihitung otomatis saat payroll disusun (jam disetujui
   * x gaji pokok / 26 / 8). Daftar pengajuan dibaca lagi di sini untuk
   * menampilkan jam terbaru sebagai pembanding: kalau ada persetujuan baru
   * sesudah payroll disusun, HR tahu harus hitung ulang. Dibaca sekali per
   * bulan, bukan dipantau.
   */
  const [lemburDisetujui, setLemburDisetujui] = useState<PengajuanLembur[]>([]);
  useEffect(() => {
    // Rentangnya periode gaji (cut-off tanggal 26), sama dengan yang dipakai menghitung.
    const { mulai, selesai } = periodeGaji(bulan);
    ambilLemburDisetujui(mulai, selesai).then(setLemburDisetujui).catch(() => setLemburDisetujui([]));
  }, [bulan]);

  // Karyawan yang ditandai tidak dihitung lembur: kolom lemburnya dikunci nol.
  const [tanpaLembur, setTanpaLembur] = useState<Set<string>>(new Set());
  useEffect(() => {
    semuaKaryawan()
      .then((k) => setTanpaLembur(new Set(k.filter((e) => e.tanpaLembur).map((e) => e.id))))
      .catch(() => {});
  }, []);

  const bisaUbah = p?.status === "DRAFT" || p?.status === "REVIEW";
  const berikut = p ? statusBerikutBulanan(p.status) : null;
  // Menyetujui dan langkah sesudahnya hanya Owner (dijaga juga di Security Rules).
  /* Owner: Setujui dan Kunci. "Tandai sudah dibayar" boleh juga oleh
     Finance, yang tahu transfernya sudah jalan (27 Okt 2026). */
  const adalahFinance = profile?.role === "FINANCE";
  const bolehMaju =
    !!berikut && (p?.status === "DRAFT" || adalahOwner || (berikut === "PAID" && adalahFinance));

  const terlihat = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return items
      .filter((i) => !kata || `${i.employeeName} ${i.employeeId} ${i.divisi}`.toLowerCase().includes(kata))
      .filter((i) => !hanyaPeringatan || peringatanItem(i).length > 0);
  }, [items, cari, hanyaPeringatan]);

  const adaPeringatan = items.filter((i) => peringatanItem(i).length > 0).length;
  const periode = periodeGaji(bulan);
  const belumBulan = periode.selesai >= tanggalHariIni();
  // Payroll yang dihitung sebelum cut-off tanggal 26 dipasang masih memakai
  // absensi sampai akhir bulan; angkanya baru ikut periode baru sesudah
  // dihitung ulang.
  const periodeLama = !!p && (p.periodeSelesai ? p.periodeSelesai !== periode.selesai : bulan >= BULAN_MULAI_CUT_OFF_GAJI);

  async function jalankan(nama: string, kerja: () => Promise<string | void>) {
    setSibuk(nama);
    setSalah(null);
    setPesan(null);
    try {
      const hasil = await kerja();
      if (hasil) setPesan(hasil);
    } catch (e) {
      setSalah(e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setSibuk(null);
    }
  }

  function maju() {
    if (!p || !berikut) return;
    if (berikut === "APPROVED") {
      const bon = p.totalPotonganBon;
      if (
        !window.confirm(
          `Setujui payroll ${namaBulan(bulan)}?${bon ? ` Potongan bon ${rupiahPenuh(bon)} akan langsung dibukukan ke kasbon masing-masing.` : ""} Sesudah disetujui, angka tidak bisa diubah lagi.`
        )
      )
        return;
    }
    if (
      berikut === "PAID" &&
      !window.confirm(
        `Tandai payroll ${namaBulan(bulan)} sudah dibayar? Slip gaji akan langsung terbit dan bisa dibuka masing-masing karyawan di menu Slip Gaji.`
      )
    )
      return;
    if (berikut === "LOCKED" && !window.confirm("Kunci payroll ini? Sesudah dikunci tidak ada yang bisa mengubahnya.")) return;
    if (berikut === "REVIEW" && adaPeringatan && !window.confirm(`${adaPeringatan} karyawan masih punya peringatan. Tetap ajukan?`))
      return;
    jalankan("maju", async () => {
      const s = await majukanStatusBulanan(p, profile?.name || "");
      return `Status payroll menjadi ${NAMA_STATUS[s]}.`;
    });
  }

  function bukaUbah(i: ItemPayrollBulanan) {
    setUbah(i);
    setIsian({
      bonus: i.bonus || 0,
      lembur: i.lembur,
      lemburKet: i.lemburKet,
      potonganAlpa: i.potonganAlpa,
      uangKerajinan: i.uangKerajinan,
      tambahanLain: i.tambahanLain,
      tambahanLainKet: i.tambahanLainKet,
      insentifProyekJumlah: i.insentifProyekJumlah || 0,
      insentifProyekPengurang: i.insentifProyekPengurang || 0,
      insentifProyekTarif: i.insentifProyekTarif ?? TARIF_INSENTIF_PROYEK,
      insentifProyek: i.insentifProyek || 0,
      bonusAdmin: i.bonusAdmin || 0,
      bonusPengerjaanGaji: i.bonusPengerjaanGaji || 0,
      potonganLain: i.potonganLain,
      potonganLainKet: i.potonganLainKet,
      potonganBon: i.potonganBon,
      potonganBpjs: i.potonganBpjs || 0,
      // Baris lama belum dipisah: totalnya dibaca sebagai Ketenagakerjaan.
      potonganBpjsKesehatan: i.potonganBpjsKesehatan ?? 0,
      potonganBpjsKetenagakerjaan: i.potonganBpjsKetenagakerjaan ?? i.potonganBpjs ?? 0,
      rekeningPembayar: i.rekeningPembayar || "",
      pembagianBayar: rapikanPembagian(i.pembagianBayar),
      catatan: i.catatan,
      izinSetengahHari: i.izinSetengahHari || 0,
    });
    setSalahForm(null);
  }

  const pratinjau = ubah && isian ? hitungAngka({ ...ubah, ...isian }) : null;

  async function simpanUbah() {
    if (!ubah || !isian) return;
    const bagian = rapikanPembagian(isian.pembagianBayar);
    const bersihBaru = hitungAngka({ ...ubah, ...isian }).bersih;
    const salahBagi = periksaPembagian(bagian, bersihBaru);
    if (salahBagi.length) return setSalahForm(salahBagi.join(" "));
    setSibuk("simpan");
    setSalahForm(null);
    try {
      // Yang tidak dihitung lembur: kolom lembur selalu tersimpan nol, apa pun isinya.
      const kirim = { ...isian, pembagianBayar: bagian };
      await ubahItemBulanan(ubah, tanpaLembur.has(ubah.employeeId) ? { ...kirim, lembur: 0 } : kirim);
      setPesan(`Rincian ${ubah.employeeName} tersimpan.`);
      setUbah(null);
    } catch {
      setSalahForm("Gagal menyimpan. Periksa koneksi, atau payroll ini mungkin sudah disetujui.");
    } finally {
      setSibuk(null);
    }
  }

  if (p === undefined) return <p className="text-muted">Memuat payroll…</p>;
  if (p === null)
    return (
      <div className="kartu text-center">
        <p className="text-sm text-muted">Payroll {namaBulan(bulan)} belum dibuat.</p>
        <Link href="/payroll-bulanan" className="btn-utama mt-3">
          Kembali ke daftar
        </Link>
      </div>
    );

  const set = (k: keyof IsianManual) => (v: string | number) => setIsian((x) => (x ? { ...x, [k]: v } : x));
  const ubahBagian = (n: number, ubahan: Partial<PembagianBayar>) =>
    setIsian((x) =>
      x ? { ...x, pembagianBayar: (x.pembagianBayar || []).map((b, k) => (k === n ? { ...b, ...ubahan } : b)) } : x
    );

  return (
    <>
      {/* Status dan tindakan */}
      <div className="kartu">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className={`label-status ${warnaStatus(p.status)}`}>{NAMA_STATUS[p.status]}</span>
            <p className="mt-2 text-sm text-muted">
              Dibuat oleh {p.dibuatOleh}
              {p.disetujuiOleh ? ` · disetujui ${p.disetujuiOleh}` : ""}
            </p>
            <p className="text-sm text-muted">
              Periode absensi: <b className="text-ink">{teksPeriodeGaji(bulan)}</b>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Berkas ekspor memuat gaji pokok, jadi ikut dibatasi. */}
            {bolehGaji && (
              <>
                <button
                  className="btn-ringan"
                  disabled={!!sibuk}
                  onClick={() => jalankan("slip", () => unduhSlip())}
                  title={sudahDibayar ? undefined : "Belum dibayar: slip diberi cap DRAF"}
                >
                  {sibuk === "slip" ? "Menyusun…" : sudahDibayar ? "Slip gaji (semua)" : "Pratinjau slip (draf)"}
                </button>
            <button
              className="btn-ringan"
              disabled={!!sibuk}
              onClick={() =>
                jalankan("excel", () => eksporPayrollBulananExcel({ payroll: p, items, dibuatOleh: profile?.name || "" }))
              }
            >
              {sibuk === "excel" ? "Menyusun…" : "Ekspor Excel"}
            </button>
            <button
              className="btn-ringan"
              disabled={!!sibuk}
              onClick={() =>
                jalankan("pdf", () => eksporPayrollBulananPdf({ payroll: p, items, dibuatOleh: profile?.name || "" }))
              }
            >
              {sibuk === "pdf" ? "Menyusun…" : "Ekspor PDF"}
            </button>
              </>
            )}
            {p.status === "DRAFT" && (
              <>
                <button
                  className="btn-ringan"
                  disabled={!!sibuk}
                  onClick={() =>
                    jalankan("ulang", async () => {
                      const n = await hitungUlangBulanan(p, items);
                      return `Dihitung ulang: ${n} karyawan. Isian manual tetap dipertahankan.`;
                    })
                  }
                >
                  {sibuk === "ulang" ? "Menghitung…" : "Hitung ulang"}
                </button>
                <button
                  className="btn-ringan text-bahaya"
                  disabled={!!sibuk}
                  onClick={() => {
                    if (!window.confirm(`Hapus payroll ${namaBulan(bulan)}? Semua isian manual ikut hilang.`)) return;
                    jalankan("hapus", async () => {
                      await hapusPayrollBulanan(p, items);
                      router.push("/payroll-bulanan");
                    });
                  }}
                >
                  Hapus
                </button>
              </>
            )}
            {p.status === "REVIEW" && (
              <button
                className="btn-ringan"
                disabled={!!sibuk}
                onClick={() =>
                  jalankan("mundur", async () => {
                    await kembalikanBulananKeDraft(p);
                    return "Dikembalikan ke Draft.";
                  })
                }
              >
                Kembalikan ke draft
              </button>
            )}
            {berikut && (
              <button className="btn-utama" disabled={!!sibuk || !bolehMaju} onClick={maju}
                title={!bolehMaju ? (berikut === "PAID" ? "Hanya Finance atau Owner yang boleh melakukan langkah ini" : "Hanya Owner yang boleh melakukan langkah ini") : undefined}>
                {sibuk === "maju" ? "Memproses…" : TOMBOL_MAJU[p.status]}
              </button>
            )}
          </div>
        </div>

        {sudahDibayar && bolehGaji && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-allegro-50 px-3 py-2 text-xs text-allegro-700">
            <span>
              Slip gaji terbit ke karyawan: <b>{slipTerbit.length}</b> dari {items.length} orang.
            </span>
            {slipTerbit.length < items.length && (adalahOwner || adalahFinance) && (
              <button
                className="btn-kuning"
                disabled={!!sibuk}
                onClick={() =>
                  jalankan("terbit", async () => {
                    const n = await terbitkanSlipYangKurang(p, slipTerbit, profile?.name || "");
                    return n ? `${n} slip gaji diterbitkan.` : "Semua slip sudah terbit.";
                  })
                }
              >
                Terbitkan yang belum
              </button>
            )}
          </div>
        )}
        {!bolehMaju && berikut && (
          <p className="mt-3 text-xs text-muted">
            Menunggu Owner untuk {TOMBOL_MAJU[p.status].toLowerCase()}.
          </p>
        )}
        {belumBulan && p.status === "DRAFT" && (
          <p className="mt-3 rounded-lg bg-kuning-400/30 px-3 py-2 text-xs text-allegro-800">
            Periode gaji {namaBulan(bulan)} ({teksPeriodeGaji(bulan)}) belum selesai. Angka kehadiran baru sampai
            kemarin — tekan Hitung ulang sesudah tanggal cut-off sebelum diajukan.
          </p>
        )}
        {periodeLama && (
          <p className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-xs font-semibold text-bahaya">
            Payroll ini dihitung sebelum cut-off tanggal 26 berlaku, jadi angkanya masih memakai absensi sampai akhir
            bulan. {p.status === "DRAFT"
              ? "Tekan Hitung ulang supaya mengikuti periode di atas (isian manual tidak hilang)."
              : p.status === "REVIEW"
                ? "Kembalikan ke draft lalu tekan Hitung ulang supaya mengikuti periode di atas."
                : "Statusnya sudah tidak bisa dihitung ulang; lampiran absensi di slip mengikuti periode di atas."}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 md:grid-cols-5">
          {[
            ["Karyawan", String(p.totalKaryawan)],
            ["Kotor", rupiahPenuh(p.totalKotor)],
            ["Denda telat", rupiahPenuh(p.totalDendaTelat)],
            ["Total potongan", rupiahPenuh(p.totalPotongan)],
            ["Diterima", rupiahPenuh(p.totalBersih)],
          ].map(([l, v]) => (
            <div key={l}>
              <p className="text-[11px] text-muted">{l}</p>
              <p className="text-lg font-bold leading-tight text-ink">{v}</p>
            </div>
          ))}
        </div>

        {/* Rekening pembayar bisa berbeda tiap bulan (client A9, 10 Okt 2026): jumlah per rekening untuk transfer. */}
        {items.length > 0 && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="mb-1 text-[11px] text-muted">Diterima per rekening pembayar (termasuk gaji yang dibagi)</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {Object.entries(jumlahPerBagian(items, "rekening")).map(([rk, total]) => (
                <span key={rk} className={rk === "Belum dipilih" ? "text-bahaya" : "text-ink"}>
                  {rk}: <b>{bolehGaji && tampilGaji ? rupiahPenuh(total) : SAMARAN_GAJI}</b>
                </span>
              ))}
            </div>
            {/* Per proyek hanya berarti bila ada yang dibagi ke proyek (Reinaldo, 10 Des 2026). */}
            {items.some((i) => (i.pembagianBayar || []).some((b) => b.proyekId)) && (
              <>
                <p className="mb-1 mt-3 text-[11px] text-muted">Diterima per proyek</p>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {Object.entries(jumlahPerBagian(items, "proyek")).map(([pr, total]) => (
                    <span key={pr} className="text-ink">
                      {pr}: <b>{bolehGaji && tampilGaji ? rupiahPenuh(total) : SAMARAN_GAJI}</b>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {salah && (
        <div className="mt-4">
          <Pesan jenis="gagal" isi={salah} />
        </div>
      )}
      {pesan && !salah && (
        <div className="mt-4">
          <Pesan jenis="berhasil" isi={pesan} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          className="input-dasar max-w-xs"
          placeholder="Cari nama, kode, atau divisi"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={hanyaPeringatan} onChange={(e) => setHanyaPeringatan(e.target.checked)} />
          Hanya yang perlu dicek
          {adaPeringatan > 0 && <span className="label-status bg-red-100 text-bahaya">{adaPeringatan}</span>}
        </label>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="tabel-padat min-w-[1420px]">
          <thead>
            <tr>
              <th>Nama</th>
              <th className="text-right">Hadir</th>
              <th className="text-right">Alpa</th>
              <th className="text-right">Telat</th>
              <th className="whitespace-nowrap text-right">
                Gaji pokok
                <TombolLihatGaji tampil={tampilGaji} boleh={bolehGaji} ubah={setTampilGaji} />
              </th>
              <th className="text-right">Tunjangan</th>
              <th className="text-right">Bonus</th>
              <th className="text-right">Lembur</th>
              <th className="text-right">Kerajinan</th>
              <th className="text-right">Tambahan</th>
              <th className="whitespace-nowrap text-right">Insentif &amp; bonus</th>
              <th className="text-right">Kotor</th>
              <th className="text-right">Denda</th>
              <th className="text-right">Pot. tidak masuk</th>
              <th className="text-right">Pot. bon</th>
              <th className="text-right">BPJS</th>
              <th className="text-right">Pot. lain</th>
              <th className="text-right">Diterima</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {terlihat.map((i) => {
              const ingat = peringatanItem(i);
              return (
                <tr key={i.id}>
                  <td className="max-w-[200px]">
                    <p className="truncate font-semibold text-ink">{i.employeeName}</p>
                    <p className="text-[10px] text-muted">
                      {i.employeeId}
                      {i.divisi ? ` · ${i.divisi}` : ""}
                    </p>
                    {ingat.length > 0 && <p className="text-[10px] font-semibold text-bahaya">{ingat.join(" · ")}</p>}
                  </td>
                  <td className="text-right">
                    {i.hadir}/{i.hariKerja}
                  </td>
                  <td className={`text-right ${i.alpa ? "font-bold text-bahaya" : ""}`}>{i.alpa}</td>
                  <td className="text-right">
                    {i.terlambatKali}
                    {i.capaiSp && <span className="ml-1 rounded bg-red-100 px-1 text-[9px] text-bahaya">SP 1</span>}
                  </td>
                  <td className="text-right tracking-wider">{gaji(i.gajiPokok)}</td>
                  <td className="text-right">{r(i.totalTunjangan || 0)}</td>
                  <td className="text-right">{r(i.bonus || 0)}</td>
                  <td className="text-right">{r(i.lembur)}</td>
                  <td className="text-right">{r(i.uangKerajinan)}</td>
                  <td className="text-right">{r(i.tambahanLain)}</td>
                  <td className="text-right">{r((i.insentifProyek || 0) + (i.bonusAdmin || 0) + (i.bonusPengerjaanGaji || 0))}</td>
                  <td className="text-right font-semibold text-ink">{r(i.kotor)}</td>
                  <td className="text-right">{r(i.dendaTelat)}</td>
                  <td className="text-right">{r(i.potonganAlpa)}</td>
                  <td className="text-right">{r(i.potonganBon)}</td>
                  <td className="text-right">{r(i.potonganBpjs || 0)}</td>
                  <td className="text-right">{r(i.potonganLain)}</td>
                  <td className={`text-right font-bold ${i.bersih < 0 ? "text-bahaya" : "text-allegro-700"}`}>
                    {r(i.bersih)}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-kuning" onClick={() => bukaUbah(i)}>
                      {bisaUbah ? "Isi" : "Lihat"}
                    </button>
                    {bolehGaji && (
                      <button
                        className="btn-ringan ml-1 !px-2 !py-1 !text-xs"
                        disabled={!!sibuk}
                        onClick={() => jalankan(`slip-${i.employeeId}`, () => bukaPratinjauSlip(i))}
                        title={
                          sudahDibayar
                            ? `Lihat slip gaji ${i.employeeName} di layar`
                            : `Pratinjau slip ${i.employeeName} di layar (cap DRAF)`
                        }
                      >
                        {sibuk === `slip-${i.employeeId}` ? "Menyusun…" : "Pratinjau slip"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted">
        Hadir, alpa, telat, dan denda telat diambil dari Rekap Bulanan saat payroll dihitung, untuk periode{" "}
        {teksPeriodeGaji(bulan)} (cut-off tanggal 26) — kalau absensi atau cuti dibetulkan, tekan Hitung ulang (isian
        manual tidak hilang). Lembur dan potongan alpa terisi otomatis dan masih bisa dikoreksi. Uang kerajinan hanya bisa diisi Owner. Potongan bon tidak pernah membuat gaji minus dan dibukukan ke
        kasbon saat payroll disetujui.
      </p>

      {/* Pratinjau slip perorangan */}
      <Modal
        judul={lihatSlip ? `${sudahDibayar ? "Slip gaji" : "Pratinjau slip"} · ${lihatSlip.nama}` : ""}
        terbuka={!!lihatSlip}
        onTutup={tutupPratinjauSlip}
        lebar
      >
        {lihatSlip && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">
                {namaBulan(bulan)} · periode absensi {teksPeriodeGaji(bulan)}
                {!sudahDibayar && " · belum dibayar, slip bercap DRAF"}
              </p>
              <div className="flex flex-wrap gap-2">
                <a className="btn-ringan" href={lihatSlip.url} target="_blank" rel="noreferrer">
                  Buka di tab baru
                </a>
                <a className="btn-utama" href={lihatSlip.url} download={lihatSlip.berkas}>
                  Unduh PDF
                </a>
              </div>
            </div>
            {/* Di sebagian HP, PDF tidak bisa tampil di dalam halaman; dua tombol di atas tetap jalan. */}
            <iframe
              title={`Slip gaji ${lihatSlip.nama}`}
              src={lihatSlip.url}
              className="h-[72vh] w-full rounded-lg border border-line bg-surface"
            />
          </div>
        )}
      </Modal>

      {/* Form isian per karyawan */}
      <Modal judul={ubah ? ubah.employeeName : ""} terbuka={!!ubah} onTutup={() => setUbah(null)}>
        {ubah && isian && pratinjau && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface p-3 text-center text-xs">
              <div>
                <p className="text-muted">Hadir</p>
                <p className="font-bold text-ink">
                  {ubah.hadir}/{ubah.hariKerja}
                </p>
              </div>
              <div>
                <p className="text-muted">Alpa</p>
                <p className={`font-bold ${ubah.alpa ? "text-bahaya" : "text-ink"}`}>{ubah.alpa} hari</p>
              </div>
              <div>
                <p className="text-muted">Telat</p>
                <p className="font-bold text-ink">
                  {ubah.terlambatKali}× · skor {ubah.skorTelat}
                </p>
              </div>
              <div>
                <p className="text-muted">Cuti/sakit/izin</p>
                <p className="font-bold text-ink">
                  {ubah.cuti}/{ubah.sakit}/{ubah.izin}
                </p>
              </div>
              <div>
                <p className="text-muted">Tdk absen pulang</p>
                <p className="font-bold text-ink">{ubah.tidakAbsenPulang}</p>
              </div>
              <div>
                <p className="text-muted">Sisa bon</p>
                <p className="font-bold text-ink">{r(ubah.sisaBon)}</p>
              </div>
            </div>

            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Penerimaan</p>
            {(ubah.tunjangan || []).length > 0 && (
              <div className="rounded-lg border border-line p-3 text-xs">
                <p className="mb-1 font-semibold text-ink">Tunjangan tetap (dari data gaji, otomatis)</p>
                {(ubah.tunjangan || []).map((t) => (
                  <div key={t.jenisId} className="flex justify-between gap-2 py-0.5">
                    <span className="text-muted">
                      {t.nama}
                      {t.tarif ? ` · ${teksJumlahSatuan(t.jumlahSatuan)} ${{ HARI: "hari masuk", PRORATA: "(ikut gaji pokok)", BULAN: "bln", HARI_DINAS: "hari dinas luar", HARI_LEMBUR: "hari lembur", HARI_MINGGU: "hari Minggu/libur", RAJIN: "(bila layak)" }[t.satuan]} × ${bolehGaji && tampilGaji ? r(t.tarif) : "•••"}` : ""}
                    </span>
                    <span className="tracking-wider text-ink">{t.total ? (bolehGaji && tampilGaji ? r(t.total) : SAMARAN_GAJI) : "-"}</span>
                  </div>
                ))}
                <p className="mt-1 text-[11px] text-muted">
                  Untuk mengubah nominalnya, ubah data di tab Gaji pokok lalu tekan Hitung ulang.
                </p>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Gaji pokok">
                <input className="input-dasar tracking-wider" disabled value={gaji(ubah.gajiPokok)} />
              </Field>
              <Field label="Rekening pembayar" bantuan="Bawaan dari data karyawan; boleh diganti untuk bulan ini saja">
                <select
                  className="input-dasar"
                  disabled={!bisaUbah}
                  value={isian.rekeningPembayar || ""}
                  onChange={(e) => set("rekeningPembayar")(e.target.value)}
                >
                  <option value="">- belum dipilih -</option>
                  {REKENING_PEMBAYAR.map((rk) => (
                    <option key={rk} value={rk}>
                      {rk}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Bonus bulanan">
                <IsianRupiah nilai={isian.bonus || 0} ubah={set("bonus")} mati={!bisaUbah} />
              </Field>
              {/* Uang kerajinan manual Owner disembunyikan (Firda & Bang Syam, 10 Des 2026):
                  uang rajin kini otomatis lewat daftar tunjangan. Tetap tampil bila sudah
                  terisi, supaya Owner bisa menolkannya. */}
              {(ubah.uangKerajinan || 0) > 0 && (
              <Field
                label="Uang kerajinan (lama, isian Owner)"
                bantuan={[
                  adalahOwner ? "" : "Hanya Owner yang bisa mengisi",
                  ubah.layakUangRajin === true
                    ? "Layak: tidak ada alpa, izin, maupun sakit bulan ini (cuti dan telat tidak menggugurkan)"
                    : ubah.layakUangRajin === false
                      ? `Tidak layak: ${(ubah.penggugurUangRajin || []).join(", ")}`
                      : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined}
              >
                <IsianRupiah nilai={isian.uangKerajinan} ubah={set("uangKerajinan")} mati={!bisaUbah || !adalahOwner} />
              </Field>
              )}
              <Field
                label="Lembur"
                bantuan={
                  tanpaLembur.has(ubah.employeeId)
                    ? "Tidak dihitung lembur (ditetapkan di Data Karyawan)"
                    : [
                        ubah.tarifLembur
                          ? `Otomatis: ${ubah.lemburJam || 0} jam × ${r(ubah.tarifLembur)} (${ubah.tarifLemburTetap ? "tarif tetap" : "gaji pokok / 26 / 8"}) = ${r(ubah.lemburOtomatis || 0)}`
                          : "Payroll ini disusun sebelum rumus lembur otomatis; isi manual atau hitung ulang",
                        totalJamLemburDisetujui(lemburDisetujui, ubah.employeeId) !== (ubah.lemburJam || 0)
                          ? `jam disetujui sekarang ${totalJamLemburDisetujui(lemburDisetujui, ubah.employeeId)} jam, hitung ulang untuk memperbarui`
                          : "",
                        totalJamMasukLiburDisetujui(lemburDisetujui, ubah.employeeId) > 0
                          ? `masuk hari libur disetujui: ${totalJamMasukLiburDisetujui(lemburDisetujui, ubah.employeeId)} jam (dihitung hari kerja biasa, bukan lembur)`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                }
              >
                <IsianRupiah
                  nilai={tanpaLembur.has(ubah.employeeId) ? 0 : isian.lembur}
                  ubah={set("lembur")}
                  mati={!bisaUbah || tanpaLembur.has(ubah.employeeId)}
                />
              </Field>
              <Field label="Keterangan lembur">
                <input className="input-dasar" disabled={!bisaUbah} value={isian.lemburKet}
                  onChange={(e) => set("lemburKet")(e.target.value)} placeholder="mis. 6 jam" />
              </Field>
              <Field label="Tambahan lain">
                <IsianRupiah nilai={isian.tambahanLain} ubah={set("tambahanLain")} mati={!bisaUbah} />
              </Field>
              <Field label="Keterangan tambahan">
                <input className="input-dasar" disabled={!bisaUbah} value={isian.tambahanLainKet}
                  onChange={(e) => set("tambahanLainKet")(e.target.value)} />
              </Field>
            </div>

            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Insentif &amp; bonus (isi manual)</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Proyek yang ditangani">
                <input className="input-dasar" inputMode="numeric" disabled={!bisaUbah} placeholder="0"
                  value={isian.insentifProyekJumlah || ""}
                  onChange={(e) => set("insentifProyekJumlah")(Number(e.target.value.replace(/\D/g, "")) || 0)} />
              </Field>
              <Field label="Pengurang asisten">
                <input className="input-dasar" inputMode="numeric" disabled={!bisaUbah} placeholder="0"
                  value={isian.insentifProyekPengurang || ""}
                  onChange={(e) => set("insentifProyekPengurang")(Number(e.target.value.replace(/\D/g, "")) || 0)} />
              </Field>
              <Field label="Tarif per proyek">
                <IsianRupiah nilai={isian.insentifProyekTarif || 0} ubah={set("insentifProyekTarif")} mati={!bisaUbah} />
              </Field>
            </div>
            {pratinjau && (
              <p className={`text-xs ${(isian.insentifProyekPengurang || 0) > (isian.insentifProyekJumlah || 0) ? "font-semibold text-bahaya" : "text-muted"}`}>
                Insentif proyek = ({pratinjau.insentifProyekJumlah || 0} − {pratinjau.insentifProyekPengurang || 0}) × {r(pratinjau.insentifProyekTarif || 0)} ={" "}
                <b className="text-ink">{r(pratinjau.insentifProyek || 0)}</b>
                {(isian.insentifProyekPengurang || 0) > (isian.insentifProyekJumlah || 0) && " · pengurang melebihi jumlah proyek, dianggap sama dengan jumlah proyek"}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bonus admin">
                <IsianRupiah nilai={isian.bonusAdmin || 0} ubah={set("bonusAdmin")} mati={!bisaUbah} />
              </Field>
              <Field label="Bonus pengerjaan gajian">
                <IsianRupiah nilai={isian.bonusPengerjaanGaji || 0} ubah={set("bonusPengerjaanGaji")} mati={!bisaUbah} />
              </Field>
            </div>

            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Potongan</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Denda telat (otomatis)">
                <input className="input-dasar" disabled value={r(ubah.dendaTelat)} />
              </Field>
              <Field
                label="Izin setengah hari yang dipotong (kali)"
                bantuan={
                  (isian.izinSetengahHari || 0) !== (ubah.izinSetengahDihitung || 0)
                    ? "Angka ini berubah. Simpan, lalu tekan Hitung ulang supaya potongan (½ hari per kejadian) dan uang rajin menyesuaikan."
                    : "Isi hanya izin setengah hari yang diputuskan dipotong. Tiap kejadian memotong ½ hari gaji dan menggugurkan uang rajin. Yang dianggap masuk tidak perlu diisi."
                }
              >
                <input
                  className="input-dasar"
                  type="number"
                  min={0}
                  max={31}
                  step={1}
                  disabled={!bisaUbah}
                  value={isian.izinSetengahHari || 0}
                  onChange={(e) => set("izinSetengahHari")(Math.max(0, Math.min(31, Math.round(Number(e.target.value) || 0))))}
                />
                {/* Calon izin setengah hari: telat / pulang cepat lebih dari 2 jam (Firda, 10 Des 2026). */}
                {(ubah.kandidatSetengahHari || []).length > 0 ? (
                  <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
                    <li className="font-semibold text-ink">Calon izin setengah hari bulan ini:</li>
                    {(ubah.kandidatSetengahHari || []).map((k) => (
                      <li key={`${k.tanggal}-${k.jenis}`}>
                        {k.tanggal} · {k.jenis === "TELAT" ? "datang telat" : "pulang lebih awal"} {Math.floor(k.menit / 60)} jam {k.menit % 60} menit
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">Tidak ada hari telat atau pulang cepat lebih dari 2 jam.</p>
                )}
              </Field>
              <Field
                label="Potongan tidak masuk (alpa, izin, sakit tanpa surat / lewat jatah)"
                bantuan={
                  ubah.upahSehari
                    ? ubah.hariTidakDibayar === undefined
                      ? `Otomatis: ${ubah.alpa} hari alpa × ${r(ubah.upahSehari)} (gaji pokok / ${ubah.hariKerjaBulan} hari kerja) = ${r(ubah.potonganAlpaOtomatis || 0)}. Hitung ulang supaya izin dan sakit ikut dihitung.`
                      : `Otomatis: ${ubah.hariTidakDibayar} hari (alpa ${ubah.alpa}, izin ${ubah.izin}, sakit dipotong ${ubah.sakitDipotong || 0}: tanpa surat ${ubah.sakitTanpaSurat || 0} + lewat jatah ${(ubah.sakitDipotong || 0) - (ubah.sakitTanpaSurat || 0)}${ubah.izinSetengahDihitung ? `, izin setengah hari ${ubah.izinSetengahDihitung} × ½` : ""}${ubah.tanpaPulangAlpa ? `, tidak absen pulang ${ubah.tanpaPulangAlpa}` : ""}${ubah.hariLuarMasaKerja ? `, di luar masa kerja ${ubah.hariLuarMasaKerja}` : ""}) × ${r(ubah.upahSehari)} (gaji pokok / ${ubah.hariKerjaBulan} hari kerja) = ${r(ubah.potonganAlpaOtomatis || 0)}. Sakit bersurat tahun ini: ${(ubah.sakitSebelumnya || 0) + (ubah.sakitBersurat ?? ubah.sakit)} dari jatah 6 hari.`
                    : ubah.alpa
                      ? `${ubah.alpa} hari alpa bulan ini`
                      : undefined
                }
              >
                <IsianRupiah nilai={isian.potonganAlpa} ubah={set("potonganAlpa")} mati={!bisaUbah} />
              </Field>
              <Field label="Potongan bon" bantuan={`Sisa bon ${r(ubah.sisaBon)}`}>
                <IsianRupiah nilai={isian.potonganBon} ubah={set("potonganBon")} mati={!bisaUbah || !ubah.sisaBon} />
              </Field>
              <Field label="Potongan BPJS Kesehatan" bantuan="Terisi dari iuran di data karyawan, bisa dikoreksi">
                <IsianRupiah nilai={isian.potonganBpjsKesehatan || 0} ubah={set("potonganBpjsKesehatan")} mati={!bisaUbah} />
              </Field>
              <Field
                label="Potongan BPJS Ketenagakerjaan"
                bantuan={`Terisi dari iuran di data karyawan, bisa dikoreksi · total BPJS ${r((isian.potonganBpjsKesehatan || 0) + (isian.potonganBpjsKetenagakerjaan || 0))}`}
              >
                <IsianRupiah nilai={isian.potonganBpjsKetenagakerjaan || 0} ubah={set("potonganBpjsKetenagakerjaan")} mati={!bisaUbah} />
              </Field>
              <Field label="Potongan lain">
                <IsianRupiah nilai={isian.potonganLain} ubah={set("potonganLain")} mati={!bisaUbah} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Keterangan potongan lain">
                  <input className="input-dasar" disabled={!bisaUbah} value={isian.potonganLainKet}
                    onChange={(e) => set("potonganLainKet")(e.target.value)} />
                </Field>
              </div>
            </div>

            {/* Gaji bisa dibayar dari beberapa rekening/proyek (Reinaldo, 10 Des 2026). */}
            <div className="rounded-lg border border-line p-3">
              <p className="text-sm font-semibold text-ink">Dibagi ke</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Isi bila gaji orang ini dibayar dari beberapa rekening atau dibebankan ke beberapa proyek. Sisanya dibayar
                dari rekening pembayar di atas ({isian.rekeningPembayar || "belum dipilih"}).
              </p>
              {(isian.pembagianBayar || []).map((b, n) => (
                <div key={n} className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <select
                    className="input-dasar"
                    disabled={!bisaUbah}
                    value={b.proyekId}
                    onChange={(e) => {
                      const pr = proyek.find((x) => x.id === e.target.value);
                      ubahBagian(n, { proyekId: e.target.value, proyekNama: pr ? pr.name : "" });
                    }}
                  >
                    <option value="">- tanpa proyek -</option>
                    {proyek.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.code})
                      </option>
                    ))}
                  </select>
                  <select
                    className="input-dasar"
                    disabled={!bisaUbah}
                    value={b.rekening}
                    onChange={(e) => ubahBagian(n, { rekening: e.target.value })}
                  >
                    <option value="">- rekening -</option>
                    {REKENING_PEMBAYAR.map((rk) => (
                      <option key={rk} value={rk}>
                        {rk}
                      </option>
                    ))}
                  </select>
                  <IsianRupiah nilai={b.nominal} ubah={(v) => ubahBagian(n, { nominal: v })} mati={!bisaUbah} />
                  {bisaUbah && (
                    <button
                      type="button"
                      className="btn-ringan"
                      onClick={() =>
                        setIsian((x) =>
                          x ? { ...x, pembagianBayar: (x.pembagianBayar || []).filter((_, k) => k !== n) } : x
                        )
                      }
                    >
                      Hapus
                    </button>
                  )}
                </div>
              ))}
              {bisaUbah && (isian.pembagianBayar || []).length < MAKS_PEMBAGIAN_BAYAR && (
                <button
                  type="button"
                  className="btn-ringan mt-3"
                  onClick={() =>
                    setIsian((x) =>
                      x
                        ? {
                            ...x,
                            pembagianBayar: [
                              ...(x.pembagianBayar || []),
                              { proyekId: "", proyekNama: "", rekening: "", nominal: 0 },
                            ],
                          }
                        : x
                    )
                  }
                >
                  + Tambah bagian
                </button>
              )}
              {(isian.pembagianBayar || []).length > 0 && (() => {
                const dibagi = (isian.pembagianBayar || []).reduce((t, b) => t + (b.nominal || 0), 0);
                const sisa = pratinjau.bersih - dibagi;
                return (
                  <p className={`mt-2 text-[11px] ${sisa < 0 ? "font-semibold text-bahaya" : "text-muted"}`}>
                    Dibagi {r(dibagi)} · sisa {r(Math.max(0, sisa))} dari {isian.rekeningPembayar || "rekening pembayar"}
                    {sisa < 0 ? ` · melebihi gaji ${r(-sisa)}` : ""}
                  </p>
                );
              })()}
            </div>

            <Field label="Catatan">
              <input className="input-dasar" disabled={!bisaUbah} value={isian.catatan}
                onChange={(e) => set("catatan")(e.target.value)} />
            </Field>

            <div className="rounded-lg border border-line p-3 text-sm">
              <div className="flex justify-between"><span className="text-muted">Kotor</span><span>{rupiahPenuh(pratinjau.kotor)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Potongan</span><span>− {rupiahPenuh(pratinjau.totalPotongan)}</span></div>
              <div className="mt-1 flex justify-between border-t border-line pt-1 font-bold">
                <span>Diterima</span>
                <span className={pratinjau.bersih < 0 ? "text-bahaya" : "text-allegro-700"}>{rupiahPenuh(pratinjau.bersih)}</span>
              </div>
              {pratinjau.potonganBon !== isian.potonganBon && (
                <p className="mt-1 text-[11px] text-muted">
                  Potongan bon disesuaikan jadi {r(pratinjau.potonganBon)} supaya tidak melebihi sisa bon atau sisa gaji.
                </p>
              )}
            </div>

            {salahForm && <Pesan jenis="gagal" isi={salahForm} />}
            {bisaUbah && (
              <button className="btn-utama w-full" onClick={simpanUbah} disabled={sibuk === "simpan"}>
                {sibuk === "simpan" ? "Menyimpan…" : "Simpan"}
              </button>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

export default function HalamanRincianPayrollBulanan() {
  const params = useParams<{ bulan: string }>();
  const bulan = decodeURIComponent(String(params.bulan));
  const sah = /^\d{4}-\d{2}$/.test(bulan);
  return (
    <Guard izinkan={["OWNER", "FINANCE"]}>
      <Shell
        judul={sah ? `Payroll ${namaBulan(bulan)}` : "Payroll Bulanan"}
        keterangan="Gaji staf kantor. Isian manual bisa diubah selama Draft atau Diperiksa."
        lebar
        aksi={
          <Link href="/payroll-bulanan" className="btn-ringan">
            ← Semua bulan
          </Link>
        }
      >
        {sah ? <Isi bulan={bulan} /> : <Pesan jenis="gagal" isi="Alamat bulan tidak dikenali." />}
      </Shell>
    </Guard>
  );
}
