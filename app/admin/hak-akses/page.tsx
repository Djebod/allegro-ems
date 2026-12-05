"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import Guard from "@/components/Guard";
import Shell from "@/components/Shell";
import Modal from "@/components/Modal";
import { Field, Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { dbClient, SUPER_ADMIN_EMAIL } from "@/lib/firebase";
import {
  AKSES_TERKUNCI,
  MENU,
  MODUL_SIAP_TAMBAH,
  MODUL_TERKUNCI_TAMBAH,
  bawaanPeran,
  labelMenu,
  normalAksesMati,
  normalModul,
} from "@/lib/menu";
import type { AppUser, RoleOrPending } from "@/types";

/* =========================================================
   HAK AKSES PER ORANG
   ---------------------------------------------------------
   Tahap 1 (5 Des 2026): Admin mematikan menu dari bawaan peran.
   Hak per modul penuh (pilihan B Reinaldo, 5 Des 2026): daftar JABATAN
   berisi set modul; tiap akun diberi jabatan + tambahan pribadi.
   Akses akhir = bawaan peran ∪ modul jabatan ∪ tambahan − dimatikan.
   Modul di luar peran baru berlaku bila sudah ada di MODUL_SIAP_TAMBAH
   (rules datanya sudah membaca modul), lihat lib/menu.ts.

   Langsung berlaku (keputusan Bang Syam), tetapi setiap perubahan WAJIB
   disertai satu dokumen logHakAkses dalam batch yang sama — rules menolak
   tanpa log, dan log tidak bisa diubah maupun dihapus.
========================================================= */

const NAMA_PERAN: Record<RoleOrPending, string> = {
  PENDING: "Belum diberi peran",
  ADMIN: "Admin",
  HR: "HR",
  OWNER: "Owner",
  FINANCE: "Finance",
  MANDOR: "Mandor",
  KARYAWAN: "Karyawan",
};

interface Jabatan {
  id: string;
  nama: string;
  modul: string[];
  keterangan?: string;
}

interface LogAkses {
  id: string;
  jenis?: "AKUN" | "JABATAN";
  targetUid?: string;
  targetNama?: string;
  targetEmail?: string;
  targetPeran?: string;
  jabatanId?: string;
  jabatanNama?: string;
  ringkasan: string;
  olehNama: string;
  olehEmail: string;
  waktu?: { toDate?: () => Date };
}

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

function daftarLabel(x: string[]): string {
  return x.map(labelMenu).join(", ");
}

/** Modul yang bisa dipilih untuk jabatan / tambahan: semua menu kecuali yang selalu ikut peran. */
const MODUL_PILIHAN = MENU.map((g) => ({
  ...g,
  item: g.item.filter((i) => !AKSES_TERKUNCI.includes(i.href) && !MODUL_TERKUNCI_TAMBAH.includes(i.href)),
})).filter((g) => g.item.length > 0);

function HakAkses() {
  const { profile, user } = useAuth();
  const [tab, setTab] = useState<"akun" | "jabatan" | "log">("akun");
  const [users, setUsers] = useState<AppUser[]>([]);
  const [jabatan, setJabatan] = useState<Jabatan[]>([]);
  const [log, setLog] = useState<LogAkses[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState<{ isi: string; jenis: "gagal" | "berhasil" } | null>(null);
  const [cari, setCari] = useState("");
  const [cariLog, setCariLog] = useState("");
  const [hanyaKhusus, setHanyaKhusus] = useState(false);

  // Form akun
  const [target, setTarget] = useState<AppUser | null>(null);
  const [fJabatan, setFJabatan] = useState("");
  const [mati, setMati] = useState<Set<string>>(new Set());
  const [tambah, setTambah] = useState<Set<string>>(new Set());
  const [sibuk, setSibuk] = useState(false);
  const [salah, setSalah] = useState<string | null>(null);

  // Form jabatan
  const [jForm, setJForm] = useState<{ id: string | null; nama: string; keterangan: string; modul: Set<string> } | null>(
    null
  );

  useEffect(() => {
    const db = dbClient();
    const lepasUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        setUsers(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<AppUser, "uid">) })));
        setMemuat(false);
      },
      () => {
        setPesan({ isi: "Data pengguna tidak bisa dibaca. Periksa Security Rules.", jenis: "gagal" });
        setMemuat(false);
      }
    );
    const lepasJabatan = onSnapshot(
      collection(db, "jabatanAkses"),
      (snap) =>
        setJabatan(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Jabatan, "id">) }))
            .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
        ),
      () => setJabatan([])
    );
    // 500 log terakhir cukup untuk pencarian di layar; log lama tetap tersimpan.
    const lepasLog = onSnapshot(
      query(collection(db, "logHakAkses"), orderBy("waktu", "desc"), limit(500)),
      (snap) => setLog(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LogAkses, "id">) }))),
      () => setLog([])
    );
    return () => {
      lepasUsers();
      lepasJabatan();
      lepasLog();
    };
  }, []);

  const petaJabatan = useMemo(() => new Map(jabatan.map((j) => [j.id, j])), [jabatan]);

  function khusus(u: AppUser): boolean {
    return (
      normalAksesMati(u.aksesMati).length > 0 || normalModul(u.aksesTambah).length > 0 || !!u.jabatanId
    );
  }

  const daftar = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return users
      .filter((u) => u.role !== "PENDING")
      .filter((u) => !hanyaKhusus || khusus(u))
      .filter(
        (u) =>
          !k ||
          [u.name, u.email, NAMA_PERAN[u.role], u.employeeId, u.jabatanNama]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(k)
      )
      .sort((a, b) => String(a.name || a.email).localeCompare(String(b.name || b.email), "id"));
  }, [users, cari, hanyaKhusus]);

  const logTersaring = useMemo(() => {
    const kata = cariLog.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!kata.length) return log;
    return log.filter((r) => {
      const teks = [
        r.targetNama,
        r.targetEmail,
        r.targetPeran,
        r.jabatanNama,
        r.olehNama,
        r.olehEmail,
        r.ringkasan,
        teksWaktu(r.waktu),
      ]
        .join(" ")
        .toLowerCase();
      return kata.every((x) => teks.includes(x));
    });
  }, [log, cariLog]);

  const jumlahKhusus = useMemo(() => users.filter((u) => u.role !== "PENDING" && khusus(u)).length, [users]);

  function bisaDiatur(u: AppUser): boolean {
    // Rules menolak Admin lain mengubah akun super admin
    return u.email !== SUPER_ADMIN_EMAIL || profile?.email === SUPER_ADMIN_EMAIL;
  }

  /* ---------------- Akun ---------------- */

  function bukaForm(u: AppUser) {
    setTarget(u);
    setFJabatan(u.jabatanId && petaJabatan.has(u.jabatanId) ? u.jabatanId : "");
    setMati(new Set(normalAksesMati(u.aksesMati)));
    setTambah(new Set(normalModul(u.aksesTambah)));
    setSalah(null);
  }

  const modulJabatanForm = useMemo(
    () => new Set(normalModul(fJabatan ? petaJabatan.get(fJabatan)?.modul : [])),
    [fJabatan, petaJabatan]
  );

  /** Keadaan satu menu di form akun. */
  function keadaan(href: string): {
    nyala: boolean;
    bisaDiubah: boolean;
    asal: string;
  } {
    if (!target) return { nyala: false, bisaDiubah: false, asal: "" };
    const role = target.role;
    if (bawaanPeran(role, href)) {
      if (AKSES_TERKUNCI.includes(href)) return { nyala: true, bisaDiubah: false, asal: "selalu aktif" };
      return { nyala: !mati.has(href), bisaDiubah: true, asal: "bawaan peran" };
    }
    if (MODUL_TERKUNCI_TAMBAH.includes(href) || AKSES_TERKUNCI.includes(href))
      return { nyala: false, bisaDiubah: false, asal: "khusus peran tertentu" };
    const siap = MODUL_SIAP_TAMBAH.includes(href);
    if (modulJabatanForm.has(href)) {
      if (!siap) return { nyala: false, bisaDiubah: false, asal: "dari jabatan · aktif setelah modul siap" };
      return { nyala: !mati.has(href), bisaDiubah: true, asal: "dari jabatan" };
    }
    if (!siap) return { nyala: false, bisaDiubah: false, asal: "belum bisa ditambahkan" };
    return { nyala: tambah.has(href), bisaDiubah: true, asal: tambah.has(href) ? "tambahan" : "" };
  }

  function toggle(href: string, nyala: boolean) {
    if (!target) return;
    const dariAtas = bawaanPeran(target.role, href) || modulJabatanForm.has(href);
    if (dariAtas) {
      setMati((lama) => {
        const b = new Set(lama);
        if (nyala) b.delete(href);
        else b.add(href);
        return b;
      });
    } else {
      setTambah((lama) => {
        const b = new Set(lama);
        if (nyala) b.add(href);
        else b.delete(href);
        return b;
      });
    }
  }

  function kembalikanBawaan() {
    setMati(new Set());
    setTambah(new Set());
  }

  async function simpanAkun() {
    if (!target || !user || !profile) return;
    setSalah(null);
    const jab = fJabatan ? petaJabatan.get(fJabatan) : undefined;
    const modulJabatan = normalModul(jab?.modul);
    const dariAtas = (h: string) => bawaanPeran(target.role, h) || modulJabatan.includes(h);
    const matiBaru = normalAksesMati(Array.from(mati).filter(dariAtas));
    const tambahBaru = normalModul(Array.from(tambah).filter((h) => !dariAtas(h)));

    const matiLama = normalAksesMati(target.aksesMati);
    const tambahLama = normalModul(target.aksesTambah);
    const jabatanLama = target.jabatanId || "";
    const modulJabatanLama = normalModul(target.modulJabatan);
    const jabatanBaru = jab?.id || "";

    const p: string[] = [];
    if (jabatanLama !== jabatanBaru)
      p.push(`jabatan: ${target.jabatanNama || "—"} → ${jab?.nama || "—"}`);
    const dimatikan = matiBaru.filter((h) => !matiLama.includes(h));
    const dinyalakan = matiLama.filter((h) => !matiBaru.includes(h));
    const ditambah = tambahBaru.filter((h) => !tambahLama.includes(h));
    const dicabut = tambahLama.filter((h) => !tambahBaru.includes(h));
    if (dimatikan.length) p.push("dimatikan: " + daftarLabel(dimatikan));
    if (dinyalakan.length) p.push("dinyalakan lagi: " + daftarLabel(dinyalakan));
    if (ditambah.length) p.push("ditambah: " + daftarLabel(ditambah));
    if (dicabut.length) p.push("tambahan dicabut: " + daftarLabel(dicabut));
    const modulJabatanBerubah = JSON.stringify(modulJabatanLama) !== JSON.stringify(modulJabatan);
    if (!p.length && !modulJabatanBerubah) {
      setTarget(null);
      return;
    }
    if (!p.length) p.push("modul jabatan diselaraskan");
    const ringkasan = p.join(" · ");
    if (
      !window.confirm(
        `Simpan hak akses ${target.name || target.email}?\n\n${ringkasan}\n\nPerubahan ini tercatat di log dan tidak bisa dihapus.`
      )
    )
      return;

    setSibuk(true);
    try {
      const db = dbClient();
      const refLog = doc(collection(db, "logHakAkses"));
      const batch = writeBatch(db);
      batch.set(refLog, {
        jenis: "AKUN",
        targetUid: target.uid,
        targetNama: target.name || "",
        targetEmail: target.email || "",
        targetPeran: target.role,
        matiLama,
        matiBaru,
        tambahLama,
        tambahBaru,
        jabatanLama,
        jabatanBaru,
        jabatanNama: jab?.nama || "",
        modulJabatanBaru: modulJabatan,
        ringkasan,
        olehUid: user.uid,
        olehNama: profile.name || "",
        olehEmail: (user.email || "").toLowerCase(),
        waktu: serverTimestamp(),
      });
      batch.update(doc(db, "users", target.uid), {
        aksesMati: matiBaru,
        aksesTambah: tambahBaru,
        jabatanId: jabatanBaru,
        jabatanNama: jab?.nama || "",
        modulJabatan,
        aksesLogId: refLog.id,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setPesan({
        isi: `Hak akses ${target.name || target.email} disimpan. Berlaku setelah ia memuat ulang aplikasi atau login lagi.`,
        jenis: "berhasil",
      });
      setTarget(null);
    } catch {
      setSalah("Gagal disimpan. Periksa koneksi, dan pastikan Firestore rules versi terbaru sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  /* ---------------- Jabatan ---------------- */

  function bukaJabatan(j?: Jabatan) {
    setSalah(null);
    setJForm({
      id: j?.id || null,
      nama: j?.nama || "",
      keterangan: j?.keterangan || "",
      modul: new Set(normalModul(j?.modul)),
    });
  }

  async function simpanJabatan() {
    if (!jForm || !user || !profile) return;
    setSalah(null);
    const nama = jForm.nama.trim();
    if (!nama) return setSalah("Nama jabatan wajib diisi.");
    if (nama.length > 60) return setSalah("Nama jabatan paling panjang 60 huruf.");
    if (jabatan.some((j) => j.id !== jForm.id && j.nama.toLowerCase() === nama.toLowerCase()))
      return setSalah("Nama jabatan ini sudah ada.");
    const modul = normalModul(Array.from(jForm.modul));
    const lama = jForm.id ? petaJabatan.get(jForm.id) : undefined;
    const modulLama = normalModul(lama?.modul);
    const ditambah = modul.filter((h) => !modulLama.includes(h));
    const dicabut = modulLama.filter((h) => !modul.includes(h));
    const p: string[] = [];
    if (!lama) p.push(`jabatan baru "${nama}" dengan modul: ${daftarLabel(modul) || "—"}`);
    else {
      if (lama.nama !== nama) p.push(`nama: ${lama.nama} → ${nama}`);
      if (ditambah.length) p.push("modul ditambah: " + daftarLabel(ditambah));
      if (dicabut.length) p.push("modul dicabut: " + daftarLabel(dicabut));
    }
    if (lama && !p.length && (lama.keterangan || "") === jForm.keterangan.trim()) {
      setJForm(null);
      return;
    }
    if (!p.length) p.push("keterangan diubah");
    const pemegang = lama ? users.filter((u) => u.jabatanId === lama.id) : [];
    const ringkasan = p.join(" · ");
    if (
      !window.confirm(
        `Simpan jabatan "${nama}"?\n\n${ringkasan}` +
          (pemegang.length ? `\n\nIkut berubah untuk ${pemegang.length} akun berjabatan ini.` : "") +
          "\n\nPerubahan ini tercatat di log dan tidak bisa dihapus."
      )
    )
      return;

    setSibuk(true);
    try {
      const db = dbClient();
      const refJab = jForm.id ? doc(db, "jabatanAkses", jForm.id) : doc(collection(db, "jabatanAkses"));
      const refLog = doc(collection(db, "logHakAkses"));
      const oleh = {
        olehUid: user.uid,
        olehNama: profile.name || "",
        olehEmail: (user.email || "").toLowerCase(),
        waktu: serverTimestamp(),
      };
      const batch = writeBatch(db);
      batch.set(refLog, {
        jenis: "JABATAN",
        jabatanId: refJab.id,
        jabatanNama: nama,
        modulLama,
        modulBaru: modul,
        ringkasan,
        ...oleh,
      });
      batch.set(refJab, {
        nama,
        keterangan: jForm.keterangan.trim(),
        modul,
        aksesLogId: refLog.id,
        diubahOleh: profile.name || "",
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      // Salin modul baru ke tiap akun berjabatan ini — satu batch per akun,
      // karena rules membaca log masing-masing (batas get() per batch).
      let gagal = 0;
      for (const u of pemegang) {
        try {
          const b = writeBatch(db);
          const rLog = doc(collection(db, "logHakAkses"));
          const matiLama = normalAksesMati(u.aksesMati);
          const tambahLama = normalModul(u.aksesTambah);
          b.set(rLog, {
            jenis: "AKUN",
            targetUid: u.uid,
            targetNama: u.name || "",
            targetEmail: u.email || "",
            targetPeran: u.role,
            matiLama,
            matiBaru: matiLama,
            tambahLama,
            tambahBaru: tambahLama,
            jabatanLama: refJab.id,
            jabatanBaru: refJab.id,
            jabatanNama: nama,
            modulJabatanBaru: modul,
            ringkasan: `ikut perubahan jabatan "${nama}": ${ringkasan}`,
            ...oleh,
          });
          b.update(doc(db, "users", u.uid), {
            jabatanNama: nama,
            modulJabatan: modul,
            aksesLogId: rLog.id,
            updatedAt: serverTimestamp(),
          });
          await b.commit();
        } catch {
          gagal++;
        }
      }
      setPesan({
        isi:
          `Jabatan "${nama}" disimpan.` +
          (pemegang.length ? ` ${pemegang.length - gagal} dari ${pemegang.length} akun ikut diperbarui.` : "") +
          (gagal ? " Sebagian gagal; buka akun itu lalu Simpan untuk menyelaraskan." : ""),
        jenis: gagal ? "gagal" : "berhasil",
      });
      setJForm(null);
    } catch {
      setSalah("Gagal disimpan. Periksa koneksi, dan pastikan Firestore rules versi terbaru sudah di-Publish.");
    } finally {
      setSibuk(false);
    }
  }

  if (memuat) return <p className="text-muted">Memuat…</p>;

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={tab === "akun" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("akun")}>
          Pengaturan per akun
        </button>
        <button className={tab === "jabatan" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("jabatan")}>
          Jabatan ({jabatan.length})
        </button>
        <button className={tab === "log" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("log")}>
          Log perubahan ({log.length})
        </button>
      </div>

      {pesan && (
        <div className="mb-4">
          <Pesan jenis={pesan.jenis} isi={pesan.isi} />
        </div>
      )}

      {tab === "akun" && (
        <>
          <div className="kartu mb-4 !p-4">
            <p className="text-sm text-muted">
              Akses tiap orang = bawaan perannya + modul jabatannya + tambahan pribadi − menu yang dimatikan.
              Modul di luar peran hanya bisa ditambahkan bila modulnya sudah siap (pengamanan datanya sudah
              disesuaikan); yang belum siap bertanda &quot;belum bisa ditambahkan&quot;. Beranda, Catatan update,
              Pengguna dan peran, dan Hak akses selalu mengikuti peran. Setiap perubahan tercatat di Log perubahan.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,2fr)_auto]">
              <input
                className="input-dasar"
                placeholder="Cari nama, email, peran, jabatan, atau kode karyawan"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                aria-label="Cari akun"
              />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={hanyaKhusus} onChange={(e) => setHanyaKhusus(e.target.checked)} />
                Hanya yang berjabatan / berakses khusus ({jumlahKhusus})
              </label>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="tabel-padat min-w-[720px]">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Peran</th>
                  <th>Jabatan</th>
                  <th>Hak akses</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {daftar.map((u) => {
                  const m = normalAksesMati(u.aksesMati);
                  const t = normalModul(u.aksesTambah);
                  return (
                    <tr key={u.uid}>
                      <td className="font-semibold text-ink">{u.name || "—"}</td>
                      <td>{u.email}</td>
                      <td>{NAMA_PERAN[u.role] || u.role}</td>
                      <td>{u.jabatanNama || <span className="text-muted">—</span>}</td>
                      <td>
                        {m.length || t.length ? (
                          <span className="label-status bg-kuning-400/40 text-allegro-700">
                            {[t.length ? `+${t.length} tambahan` : "", m.length ? `${m.length} dimatikan` : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : (
                          <span className="text-muted">{u.jabatanId ? "Sesuai jabatan" : "Bawaan peran"}</span>
                        )}
                      </td>
                      <td className="text-right">
                        {bisaDiatur(u) ? (
                          <button className="btn-ringan !px-2 !py-1 !text-xs" onClick={() => bukaForm(u)}>
                            Atur
                          </button>
                        ) : (
                          <span className="text-xs text-muted">super admin</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!daftar.length && (
                  <tr>
                    <td colSpan={6} className="text-center text-muted">
                      Tidak ada akun yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "jabatan" && (
        <>
          <div className="kartu mb-4 !p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Jabatan = kumpulan modul bawaan. Pilih jabatan di akun seseorang (tab Pengaturan per akun), lalu
                modulnya ikut. Mengubah modul jabatan langsung berlaku untuk semua akun berjabatan itu. Modul yang
                belum siap disimpan dulu dan aktif sendiri begitu modulnya siap.
              </p>
              <button className="btn-utama" onClick={() => bukaJabatan()}>
                + Jabatan baru
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="tabel-padat min-w-[640px]">
              <thead>
                <tr>
                  <th>Jabatan</th>
                  <th>Modul</th>
                  <th>Akun</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {jabatan.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <span className="font-semibold text-ink">{j.nama}</span>
                      {j.keterangan && (
                        <>
                          <br />
                          <small className="text-muted">{j.keterangan}</small>
                        </>
                      )}
                    </td>
                    <td className="max-w-[360px]">
                      <small>{daftarLabel(normalModul(j.modul)) || "—"}</small>
                    </td>
                    <td>{users.filter((u) => u.jabatanId === j.id).length}</td>
                    <td className="text-right">
                      <button className="btn-ringan !px-2 !py-1 !text-xs" onClick={() => bukaJabatan(j)}>
                        Ubah
                      </button>
                    </td>
                  </tr>
                ))}
                {!jabatan.length && (
                  <tr>
                    <td colSpan={4} className="text-center text-muted">
                      Belum ada jabatan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "log" && (
        <>
          <div className="kartu mb-4 !p-4">
            <input
              className="input-dasar"
              placeholder="Cari di log: nama, email, jabatan, menu, siapa yang mengubah, atau tanggal"
              value={cariLog}
              onChange={(e) => setCariLog(e.target.value)}
              aria-label="Cari log"
            />
            <p className="mt-2 text-xs text-muted">
              Log tidak bisa diubah atau dihapus oleh siapa pun. Menampilkan 500 perubahan terakhir.
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="tabel-padat min-w-[720px]">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Akun / Jabatan</th>
                  <th>Perubahan</th>
                  <th>Diubah oleh</th>
                </tr>
              </thead>
              <tbody>
                {logTersaring.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{teksWaktu(r.waktu)}</td>
                    <td>
                      {r.jenis === "JABATAN" ? (
                        <span className="font-semibold text-ink">Jabatan: {r.jabatanNama}</span>
                      ) : (
                        <>
                          <span className="font-semibold text-ink">{r.targetNama || r.targetEmail}</span>
                          <br />
                          <small className="text-muted">
                            {r.targetEmail} · {NAMA_PERAN[r.targetPeran as RoleOrPending] || r.targetPeran}
                          </small>
                        </>
                      )}
                    </td>
                    <td>{r.ringkasan}</td>
                    <td>
                      {r.olehNama}
                      <br />
                      <small className="text-muted">{r.olehEmail}</small>
                    </td>
                  </tr>
                ))}
                {!logTersaring.length && (
                  <tr>
                    <td colSpan={4} className="text-center text-muted">
                      {log.length ? "Tidak ada log yang cocok." : "Belum ada perubahan hak akses."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Form akun */}
      <Modal
        judul={target ? `Hak akses — ${target.name || target.email}` : "Hak akses"}
        terbuka={!!target}
        onTutup={() => setTarget(null)}
      >
        {target && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Peran: <b className="text-ink">{NAMA_PERAN[target.role]}</b> (diubah di Pengguna dan peran)
            </p>
            <Field label="Jabatan" bantuan="Modul jabatan ikut otomatis. Kosongkan bila tidak berjabatan.">
              <select className="input-dasar" value={fJabatan} onChange={(e) => setFJabatan(e.target.value)}>
                <option value="">— tanpa jabatan —</option>
                {jabatan.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </select>
            </Field>
            {MENU.map((g) => (
              <div key={g.judul}>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">{g.judul}</p>
                <div className="divide-y divide-line rounded-lg border border-line">
                  {g.item.map((i) => {
                    const k = keadaan(i.href);
                    return (
                      <label key={i.href} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className={k.nyala ? "text-ink" : "text-muted"}>
                          {i.label}
                          {k.asal && <small className="ml-2 text-muted">({k.asal})</small>}
                        </span>
                        <input
                          type="checkbox"
                          className="h-5 w-5"
                          checked={k.nyala}
                          disabled={!k.bisaDiubah}
                          onChange={(e) => toggle(i.href, e.target.checked)}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
            {salah && <Pesan jenis="gagal" isi={salah} />}
            <div className="flex gap-2">
              <button className="btn-ringan flex-1" onClick={kembalikanBawaan} disabled={sibuk}>
                Hapus tambahan &amp; yang dimatikan
              </button>
              <button className="btn-utama flex-1" onClick={simpanAkun} disabled={sibuk}>
                {sibuk ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Form jabatan */}
      <Modal judul={jForm?.id ? "Ubah jabatan" : "Jabatan baru"} terbuka={!!jForm} onTutup={() => setJForm(null)}>
        {jForm && (
          <div className="space-y-4">
            <Field label="Nama jabatan" wajib>
              <input
                className="input-dasar"
                value={jForm.nama}
                onChange={(e) => setJForm({ ...jForm, nama: e.target.value })}
                placeholder="mis. Staf Admin, Supervisor"
              />
            </Field>
            <Field label="Keterangan">
              <input
                className="input-dasar"
                value={jForm.keterangan}
                onChange={(e) => setJForm({ ...jForm, keterangan: e.target.value })}
              />
            </Field>
            <p className="text-xs text-muted">
              Centang modul bawaan jabatan ini. Modul yang sudah jadi bawaan peran orangnya tidak perlu dicentang.
              Pengguna dan peran, Hak akses, Proyek dan section, dan Payroll bulanan tidak bisa diberikan lewat
              jabatan.
            </p>
            {MODUL_PILIHAN.map((g) => (
              <div key={g.judul}>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">{g.judul}</p>
                <div className="divide-y divide-line rounded-lg border border-line">
                  {g.item.map((i) => (
                    <label key={i.href} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="text-ink">
                        {i.label}
                        {!MODUL_SIAP_TAMBAH.includes(i.href) && (
                          <small className="ml-2 text-muted">(untuk peran lain: aktif setelah modul siap)</small>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={jForm.modul.has(i.href)}
                        onChange={(e) => {
                          const b = new Set(jForm.modul);
                          if (e.target.checked) b.add(i.href);
                          else b.delete(i.href);
                          setJForm({ ...jForm, modul: b });
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {salah && <Pesan jenis="gagal" isi={salah} />}
            <button className="btn-utama w-full" onClick={simpanJabatan} disabled={sibuk}>
              {sibuk ? "Menyimpan…" : "Simpan jabatan"}
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function HalamanHakAkses() {
  return (
    <Guard izinkan={["ADMIN"]}>
      <Shell
        judul="Hak Akses"
        keterangan="Atur jabatan dan modul yang boleh dibuka tiap orang. Semua perubahan tercatat."
        lebar
      >
        <HakAkses />
      </Shell>
    </Guard>
  );
}
