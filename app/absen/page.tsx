"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import KameraBelakang from "@/components/KameraBelakang";
import AbsenLapanganSendiri from "@/components/AbsenLapanganSendiri";
import { Field, Pesan } from "@/components/Field";
import { jenisPekerja } from "@/lib/karyawan";
import { useAuth } from "@/lib/auth";
import { dbClient } from "@/lib/firebase";
import { ambilAbsenHariIni, ambilAbsenKemarinTerbuka, catatAbsenKantor, semuaKantor } from "@/lib/data-kantor";
import {
  cariTitikTerdekat,
  hitungKantor,
  jamEfektifKantor,
  titikAbsenKaryawan,
  ISTIRAHAT_BAKU_MENIT,
} from "@/lib/kantor";
import type { TitikTerdekat } from "@/lib/kantor";
import { ambilProyek } from "@/lib/data";
import { hariSabtu } from "@/lib/jadwal";
import type { JenisAbsenKantor } from "@/lib/data-kantor";
import { jadwalUntuk } from "@/lib/jadwal";
import { ambilPosisi, jarakMeter } from "@/lib/lokasi";
import { cloudinarySiap, unggahFoto } from "@/lib/cloudinary";
import type { TahapUnggah } from "@/lib/cloudinary";
import { GalatBatasWaktu, denganBatasWaktu } from "@/lib/batas-waktu";
import { BATAS_SIMPAN_FIRESTORE_MS } from "@/lib/constants";
import { jamDari, tanggalHariIni } from "@/lib/absensi";
import type { AbsenKantor, Employee, Kantor, Project, TitikAbsen } from "@/types";

const FOLDER = "allegro/absen-kantor";

const NAMA_SESI: Record<JenisAbsenKantor, string> = {
  masuk: "Absen masuk",
  istirahat: "Mulai istirahat",
  selesaiIstirahat: "Selesai istirahat",
  pulang: "Absen pulang",
};

const PESAN_BERHASIL: Record<JenisAbsenKantor, string> = {
  masuk: "Absen masuk tercatat. Selamat bekerja.",
  istirahat: "Istirahat tercatat. Jangan lupa absen selesai istirahat.",
  selesaiIstirahat: "Selesai istirahat tercatat. Selamat bekerja kembali.",
  pulang: "Absen pulang tercatat. Terima kasih.",
};

const TEKS_TAHAP: Record<TahapUnggah, string> = {
  memproses: "Memproses foto…",
  mengunggah: "Mengunggah foto…",
  mengulang: "Sinyal lambat, mengunggah ulang…",
};

function Isi() {
  const { profile } = useAuth();
  const employeeId = profile?.employeeId || "";
  const tanggal = tanggalHariIni();

  const [karyawan, setKaryawan] = useState<Employee | null>(null);
  const [kantor, setKantor] = useState<Kantor[]>([]);
  /** Proyek penugasan utama orang ini. Titik absennya ikut dipakai, bukan hanya kantor. */
  const [proyek, setProyek] = useState<Project | null>(null);
  /** Proyek tambahan yang dicentang Admin. Masuk di proyek A, pulang di proyek B sama-sama sah. */
  const [proyekTambahan, setProyekTambahan] = useState<Project[]>([]);
  const [absen, setAbsen] = useState<AbsenKantor | null>(null);
  /**
   * Catatan kemarin yang sudah masuk tapi belum pulang, hanya sebelum
   * BATAS_PULANG_KEMARIN_JAM WIB (pulang lewat tengah malam, 1 Des 2026).
   */
  const [kemarin, setKemarin] = useState<AbsenKantor | null>(null);
  /** Absen yang sedang diantre adalah absen pulang untuk catatan kemarin. */
  const [antreanKemarin, setAntreanKemarin] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const [salah, setSalah] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const [titik, setTitik] = useState<TitikAbsen | null>(null);
  const [terdekat, setTerdekat] = useState<TitikTerdekat | null>(null);
  const [mencari, setMencari] = useState(false);
  // Hitungan detik di tombol: tanda halaman masih hidup dan versi terbaru
  // (11 Des 2026, untuk melacak HP yang macet saat mengambil lokasi).
  const [detikCari, setDetikCari] = useState(0);
  useEffect(() => {
    if (!mencari) return setDetikCari(0);
    const mulaiCari = Date.now();
    const t = setInterval(() => setDetikCari(Math.floor((Date.now() - mulaiCari) / 1000)), 1000);
    return () => clearInterval(t);
  }, [mencari]);
  const [alasan, setAlasan] = useState("");
  const [antrean, setAntrean] = useState<JenisAbsenKantor | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [tahap, setTahap] = useState("");

  const muat = useCallback(async () => {
    if (!employeeId) return;
    const snap = await getDoc(doc(dbClient(), "employees", employeeId));
    const data = snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Employee, "id">) } as Employee) : null;
    if (data) setKaryawan(data);
    setKantor(await semuaKantor());
    // Kalau orang ini sedang ditugaskan ke proyek, titik proyeknya ikut
    // dipakai sebagai tempat absen yang sah. Kolom currentProjectId adalah
    // cerminan penugasan yang sedang berjalan; lokasiAbsenProyekIds adalah
    // proyek tambahan yang dicentang Admin. Dibaca serentak supaya tidak
    // menunggu satu per satu.
    const idTambahan = (data?.lokasiAbsenProyekIds || []).filter((id) => id !== data?.currentProjectId);
    const [utama, tambahan, absenHariIni, absenKemarin] = await Promise.all([
      data?.currentProjectId ? ambilProyek(data.currentProjectId).catch(() => null) : Promise.resolve(null),
      Promise.all(idTambahan.map((id) => ambilProyek(id).catch(() => null))),
      ambilAbsenHariIni(employeeId, tanggal),
      // Jam perangkat cukup untuk menampilkan tombolnya; batas jamnya
      // diperiksa lagi dengan jam server saat menyimpan dan di rules.
      ambilAbsenKemarinTerbuka(employeeId, new Date()).catch(() => null),
    ]);
    setProyek(utama);
    setProyekTambahan(tambahan.filter((p): p is Project => p !== null));
    setAbsen(absenHariIni);
    setKemarin(absenKemarin);
  }, [employeeId, tanggal]);

  useEffect(() => {
    muat()
      .catch(() => setSalah("Data tidak bisa dibaca. Pastikan Security Rules terbaru sudah di-publish."))
      .finally(() => setMemuat(false));
  }, [muat]);

  /** Semua tempat yang sah untuk orang ini: kantor aktif + proyek penugasan + proyek tambahan. */
  function titikSaya() {
    return titikAbsenKaryawan(kantor, proyek, proyekTambahan);
  }

  async function periksaLokasi(): Promise<TitikTerdekat | null> {
    setMencari(true);
    try {
      const pos = await ambilPosisi();
      const hasil = cariTitikTerdekat(titikSaya(), (t) =>
        jarakMeter(pos.coords.latitude, pos.coords.longitude, t.latitude, t.longitude)
      );
      setTitik({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
        distanceFromProjectMeter: hasil.jarakMeter,
      });
      setTerdekat(hasil);
      return hasil;
    } catch (e) {
      setSalah(e instanceof Error ? e.message : "Lokasi tidak bisa diambil.");
      return null;
    } finally {
      setMencari(false);
    }
  }

  async function mulai(jenis: JenisAbsenKantor, untukKemarin = false) {
    setSalah(null);
    setPesan(null);
    const sasaran = untukKemarin ? kemarin : absen;
    if (
      jenis === "pulang" &&
      sasaran?.istirahat &&
      !sasaran?.selesaiIstirahat &&
      !window.confirm("Anda belum absen selesai istirahat. Tetap absen pulang? Admin akan menentukan jam selesai istirahatnya.")
    )
      return;
    if (!cloudinarySiap()) return setSalah("Penyimpanan foto belum diatur. Hubungi Admin.");

    const hasil = await periksaLokasi();
    if (!hasil) return;
    if (!hasil.titik)
      return setSalah(
        "Belum ada kantor maupun proyek dengan titik koordinat. Hubungi Admin."
      );
    if (!hasil.diDalamRadius && !alasan.trim()) {
      const sebutan = hasil.titik.jenis === "PROYEK" ? "proyek" : "kantor";
      return setSalah(
        `Anda berada ${hasil.jarakMeter} meter dari ${sebutan} ${hasil.titik.nama}, di luar radius ${hasil.titik.radiusMeter} meter. Isi alasannya dulu di kolom bawah.`
      );
    }
    setAntreanKemarin(untukKemarin);
    setAntrean(jenis);
  }

  /** Membaca ulang absen hari ini (dan kemarin). Kalau koneksi masih tersangkut, tampilan lama dibiarkan. */
  async function segarkanAbsen() {
    try {
      const [hariIni, absenKemarin] = await denganBatasWaktu(
        Promise.all([ambilAbsenHariIni(employeeId, tanggal), ambilAbsenKemarinTerbuka(employeeId, new Date())]),
        BATAS_SIMPAN_FIRESTORE_MS,
        ""
      );
      setAbsen(hariIni);
      setKemarin(absenKemarin);
    } catch {
      // Dibiarkan: pemakai bisa menekan muat ulang sendiri.
    }
  }

  function tutupKamera() {
    setAntrean(null);
    setAntreanKemarin(false);
  }

  async function simpanFoto(file: File) {
    if (!antrean || !karyawan || !titik || !terdekat?.titik) {
      // Dulu diam saja, dan spinner kamera menyala selamanya tanpa ada
      // proses apa pun. Sekarang kamera ditutup dan sebabnya disebutkan.
      tutupKamera();
      setSalah("Data lokasi belum siap. Tekan tombol absen lagi.");
      return;
    }
    setMengirim(true);
    setSalah(null);
    setTahap(TEKS_TAHAP.memproses);
    const jenisTercatat = antrean;
    const untukKemarin = antreanKemarin;
    try {
      const foto = await unggahFoto(file, `${FOLDER}/${tanggal}`, (t) => setTahap(TEKS_TAHAP[t]));
      setTahap("Menyimpan absen…");
      // Janji tulis Firestore tidak pernah gagal sendiri bila koneksi
      // tersangkut; tanpa pagar ini spinner berputar tanpa batas.
      await denganBatasWaktu(
        catatAbsenKantor({
          karyawan,
          jenis: jenisTercatat,
          titik,
          photoUrl: foto.url,
          kantorId: terdekat.titik.id,
          kantorNama: terdekat.titik.nama,
          jenisTitik: terdekat.titik.jenis,
          diLuarRadius: !terdekat.diDalamRadius,
          alasan,
          untukKemarin,
        }),
        BATAS_SIMPAN_FIRESTORE_MS,
        "Koneksi ke server lambat. Foto sudah terkirim, tetapi absennya belum terkonfirmasi. Periksa sinyal, lalu muat ulang halaman ini untuk melihat apakah absen sudah tercatat. Kalau belum, ambil foto lagi."
      );
      // Tutup kamera langsung setelah simpan berhasil
      tutupKamera();
      setAlasan("");
      setPesan(
        untukKemarin
          ? `Absen pulang untuk ${kemarin?.date || "kemarin"} tercatat. Terima kasih.`
          : PESAN_BERHASIL[jenisTercatat]
      );
      // Cukup perbarui data absen hari ini, tidak perlu membaca ulang seluruh kantor dan proyek
      await segarkanAbsen();
    } catch (e) {
      setSalah(e instanceof Error ? e.message : "Absen gagal disimpan.");
      tutupKamera();
      // Tulisan yang lewat batas waktu mungkin tetap sampai ke server
      // beberapa saat kemudian; coba perlihatkan keadaan terbaru.
      if (e instanceof GalatBatasWaktu) await segarkanAbsen();
    } finally {
      setMengirim(false);
      setTahap("");
    }
  }

  if (memuat) return <p className="text-muted">Memuat…</p>;

  if (!employeeId)
    return (
      <Pesan
        jenis="gagal"
        isi="Akun ini belum disambungkan ke data karyawan. Minta Admin membuka Pengguna & Peran, lalu memilih nama Anda."
      />
    );

  if (!karyawan) return <Pesan jenis="gagal" isi="Data karyawan Anda tidak ditemukan." />;

  // Mandor, tukang, dan kenek yang punya akun absen di titik proyek dengan
  // aturan lapangan (sesi masuk/istirahat/pulang/lembur), bukan aturan kantor.
  // Caranya sama dengan staf kantor: swafoto + GPS, jam dari server.
  if (jenisPekerja(karyawan) === "LAPANGAN") return <AbsenLapanganSendiri karyawan={karyawan} />;

  if (karyawan.tidakWajibAbsen)
    return (
      <div className="kartu text-center">
        <p className="font-semibold text-ink">Anda tidak wajib absen.</p>
        <p className="mt-1 text-sm text-muted">
          Data karyawan Anda ditandai tidak wajib absen, jadi tidak ada catatan kehadiran yang perlu diisi.
        </p>
      </div>
    );

  const jadwal = jadwalUntuk(karyawan, tanggal);
  const efektif = absen ? jamEfektifKantor(absen) : null;
  const hitung = efektif
    ? hitungKantor({ ...efektif, jadwalMasuk: jadwal.masuk, jadwalPulang: jadwal.pulang })
    : null;
  const sabtu = hariSabtu(tanggal);
  const sedangIstirahat = !!absen?.istirahat && !absen?.selesaiIstirahat;
  // Tombol utama mengikuti urutan hari kerja. Absen pulang tetap tersedia
  // kapan saja sesudah masuk, karena orang tidak bisa ditahan pulang.
  const utama: JenisAbsenKantor | null = !absen?.masuk
    ? "masuk"
    : absen?.pulang
    ? null
    : sedangIstirahat
    ? "selesaiIstirahat"
    : !absen?.istirahat && !sabtu
    ? "istirahat"
    : "pulang";

  return (
    <>
      <div className="kartu">
        <p className="text-xs font-semibold text-muted">{tanggal}</p>
        <h2 className="font-bold text-ink">{karyawan.name}</h2>
        <p className="mt-1 text-sm text-muted">
          Jadwal hari ini {jadwal.masuk}–{jadwal.pulang}
          {karyawan.divisi ? ` · ${karyawan.divisi}` : ""}
        </p>
        {(proyek || proyekTambahan.length > 0) && (
          <p className="mt-1 text-xs text-muted">
            Boleh absen di kantor dan proyek{" "}
            {[proyek, ...proyekTambahan]
              .filter((p): p is Project => !!p && p.status === "ACTIVE")
              .map((p) => p.name)
              .join(", ")}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-5">
          <div>
            <p className="text-[11px] text-muted">Masuk</p>
            <p className="text-lg font-bold leading-tight text-ink">
              {jamDari(absen?.masuk?.waktu)}
            </p>
            {absen && absen.terlambatMenit > 0 && (
              <p className="text-[11px] font-semibold text-bahaya">
                telat {absen.terlambatMenit} menit
              </p>
            )}
          </div>
          <div>
            <p className="text-[11px] text-muted">Istirahat</p>
            <p className="text-lg font-bold leading-tight text-ink">
              {sabtu && !absen?.istirahat ? "—" : jamDari(absen?.istirahat?.waktu)}
            </p>
            {sabtu && <p className="text-[11px] text-muted">Sabtu tanpa istirahat</p>}
          </div>
          <div>
            <p className="text-[11px] text-muted">Selesai istirahat</p>
            <p className="text-lg font-bold leading-tight text-ink">{jamDari(absen?.selesaiIstirahat?.waktu)}</p>
            {hitung && hitung.istirahatMenit > 0 && (
              <p
                className={`text-[11px] ${
                  hitung.istirahatMenit > ISTIRAHAT_BAKU_MENIT ? "font-semibold text-amber-800" : "text-muted"
                }`}
              >
                {hitung.istirahatMenit} menit
              </p>
            )}
            {sedangIstirahat && <p className="text-[11px] font-semibold text-amber-800">sedang istirahat</p>}
          </div>
          <div>
            <p className="text-[11px] text-muted">Pulang</p>
            <p className="text-lg font-bold leading-tight text-ink">
              {jamDari(absen?.pulang?.waktu)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted">Jam kerja</p>
            <p className="text-lg font-bold leading-tight text-ink">{hitung?.workHours ?? 0}</p>
          </div>
        </div>
      </div>

      {(salah || pesan) && (
        <div className="mt-4">
          {salah ? <Pesan jenis="gagal" isi={salah} /> : <Pesan jenis="berhasil" isi={pesan!} />}
        </div>
      )}

      {terdekat?.titik && (
        <div className="mt-4 kartu">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`label-status ${
                terdekat.diDalamRadius ? "bg-green-100 text-green-800" : "bg-red-100 text-bahaya"
              }`}
            >
              {terdekat.diDalamRadius ? "Di dalam jangkauan" : "Di luar jangkauan"}
            </span>
            <span className="text-sm text-muted">
              {terdekat.jarakMeter} m dari{" "}
              {terdekat.titik.jenis === "PROYEK" ? "proyek " : ""}
              {terdekat.titik.nama} · batas {terdekat.titik.radiusMeter} m
            </span>
            {titik && (
              <span className="text-xs text-muted">ketelitian GPS ±{titik.accuracy} m</span>
            )}
          </div>
        </div>
      )}

      {(!terdekat || !terdekat.diDalamRadius) && (
        <div className="mt-4 kartu">
          <Field
            label="Alasan bila absen dari luar jangkauan"
            bantuan="Dinas luar, langsung ke lapangan, atau kerja dari rumah. Wajib diisi bila di luar jangkauan, dan akan diperiksa Admin."
          >
            <textarea
              className="input-dasar"
              rows={2}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
            />
          </Field>
        </div>
      )}

      {kemarin && (
        <div className="mt-4 kartu border-amber-300 bg-amber-50">
          <p className="font-semibold text-ink">Belum absen pulang untuk {kemarin.date}</p>
          <p className="mt-1 text-sm text-muted">
            Masuk {jamDari(kemarin.masuk?.waktu)}, belum ada jam pulang. Kalau Anda baru pulang dari kerja kemarin
            (lewat tengah malam), absen pulangnya di sini. Hanya bisa sampai jam 06.00; lewat dari itu minta Admin
            mengoreksi.
          </p>
          <button
            className="btn-lapangan mt-3"
            disabled={mencari || mengirim}
            onClick={() => mulai("pulang", true)}
          >
            {mencari && antreanKemarin ? `Mengambil lokasi… ${detikCari} dtk` : `Absen pulang untuk ${kemarin.date}`}
          </button>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {utama ? (
          <>
            <button className="btn-lapangan" disabled={mencari || mengirim} onClick={() => mulai(utama)}>
              {mencari ? `Mengambil lokasi… ${detikCari} dtk` : NAMA_SESI[utama]}
            </button>
            {utama !== "masuk" && utama !== "pulang" && (
              <button className="btn-ringan w-full" disabled={mencari || mengirim} onClick={() => mulai("pulang")}>
                Absen pulang
              </button>
            )}
          </>
        ) : (
          <div className="kartu text-center">
            <p className="text-sm text-muted">
              Absen hari ini sudah lengkap. Kalau ada yang keliru, hubungi Admin untuk dikoreksi.
            </p>
          </div>
        )}

        <button className="btn-ringan w-full" disabled={mencari} onClick={() => periksaLokasi()}>
          Periksa lokasi saya
        </button>

        <Link href="/beranda" className="btn-ringan block w-full text-center">
          Kembali ke beranda
        </Link>
      </div>

      {absen?.perluValidasi && (
        <p className="mt-3 text-xs text-muted">
          Ada absen dari luar jangkauan kantor hari ini. Menunggu diperiksa Admin.
        </p>
      )}

      <p className="mt-4 text-xs text-muted">
        Absen istirahat dan selesai istirahat memakai swafoto dan lokasi, sama seperti masuk dan pulang. Istirahat
        lebih dari satu jam akan tercatat. Kalau lupa absen istirahat sama sekali, satu jam tetap dipotong otomatis;
        kalau lupa absen selesai istirahat, Admin yang menentukan jamnya. Hari Sabtu tidak ada absen istirahat.
        Lembur tetap lewat formulir pengajuan.
      </p>

      <KameraBelakang
        terbuka={Boolean(antrean)}
        arah="depan"
        judul={
          antrean
            ? `Swafoto ${NAMA_SESI[antrean].toLowerCase()}${antreanKemarin && kemarin ? ` untuk ${kemarin.date}` : ""}`
            : ""
        }
        onFoto={simpanFoto}
        onBatal={tutupKamera}
        memproses={mengirim}
        tahap={tahap}
      />
    </>
  );
}

export default function HalamanAbsenSaya() {
  return (
    // Mandor ikut: ia absen sendiri di sini seperti staf kantor (15 Okt 2026).
    <Guard izinkan={["ADMIN", "FINANCE", "HR", "OWNER", "KARYAWAN", "MANDOR"]}>
      <Shell judul="Absen Saya" keterangan="Absen masuk, istirahat, dan pulang dari lokasi kantor atau proyek.">
        <Isi />
      </Shell>
    </Guard>
  );
}
