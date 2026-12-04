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
import { Pesan } from "@/components/Field";
import { useAuth } from "@/lib/auth";
import { dbClient, SUPER_ADMIN_EMAIL } from "@/lib/firebase";
import { AKSES_TERKUNCI, labelMenu, menuBawaanPeran, normalAksesMati } from "@/lib/menu";
import type { AppUser, RoleOrPending } from "@/types";

/* =========================================================
   HAK AKSES PER ORANG (5 Des 2026, pola dari Fortress)
   ---------------------------------------------------------
   Admin mematikan menu tertentu dari bawaan peran seseorang; langsung
   berlaku (keputusan Bang Syam). Untuk mencegah fraud, setiap perubahan
   WAJIB disertai satu dokumen logHakAkses dalam batch yang sama: rules
   menolak perubahan aksesMati tanpa log, dan log tidak bisa diubah
   maupun dihapus. Log bisa dicari di tab "Log perubahan".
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

interface LogAkses {
  id: string;
  targetUid: string;
  targetNama: string;
  targetEmail: string;
  targetPeran: string;
  matiLama: string[];
  matiBaru: string[];
  dimatikan: string[];
  dinyalakan: string[];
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

/** Ringkasan manusiawi untuk log, mis. "dimatikan: Keuangan › Kasbon". */
function ringkasPerubahan(dimatikan: string[], dinyalakan: string[]): string {
  const p: string[] = [];
  if (dimatikan.length) p.push("dimatikan: " + dimatikan.map(labelMenu).join(", "));
  if (dinyalakan.length) p.push("dinyalakan: " + dinyalakan.map(labelMenu).join(", "));
  return p.join(" · ") || "tanpa perubahan";
}

function HakAkses() {
  const { profile, user } = useAuth();
  const [tab, setTab] = useState<"akun" | "log">("akun");
  const [users, setUsers] = useState<AppUser[]>([]);
  const [log, setLog] = useState<LogAkses[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState<{ isi: string; jenis: "gagal" | "berhasil" } | null>(null);
  const [cari, setCari] = useState("");
  const [cariLog, setCariLog] = useState("");
  const [hanyaKhusus, setHanyaKhusus] = useState(false);

  // Form pengaturan satu orang
  const [target, setTarget] = useState<AppUser | null>(null);
  const [mati, setMati] = useState<Set<string>>(new Set());
  const [sibuk, setSibuk] = useState(false);
  const [salah, setSalah] = useState<string | null>(null);

  useEffect(() => {
    const lepasUsers = onSnapshot(
      collection(dbClient(), "users"),
      (snap) => {
        setUsers(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<AppUser, "uid">) })));
        setMemuat(false);
      },
      () => {
        setPesan({ isi: "Data pengguna tidak bisa dibaca. Periksa Security Rules.", jenis: "gagal" });
        setMemuat(false);
      }
    );
    // 500 log terakhir cukup untuk pencarian di layar; log lama tetap tersimpan.
    const lepasLog = onSnapshot(
      query(collection(dbClient(), "logHakAkses"), orderBy("waktu", "desc"), limit(500)),
      (snap) => setLog(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LogAkses, "id">) }))),
      () => setLog([])
    );
    return () => {
      lepasUsers();
      lepasLog();
    };
  }, []);

  const daftar = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return users
      .filter((u) => u.role !== "PENDING")
      .filter((u) => !hanyaKhusus || normalAksesMati(u.aksesMati).length > 0)
      .filter(
        (u) =>
          !k ||
          [u.name, u.email, NAMA_PERAN[u.role], u.employeeId].filter(Boolean).join(" ").toLowerCase().includes(k)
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

  const jumlahKhusus = useMemo(
    () => users.filter((u) => u.role !== "PENDING" && normalAksesMati(u.aksesMati).length > 0).length,
    [users]
  );

  function bisaDiatur(u: AppUser): boolean {
    // Rules menolak Admin lain mengubah akun super admin
    return u.email !== SUPER_ADMIN_EMAIL || profile?.email === SUPER_ADMIN_EMAIL;
  }

  function bukaForm(u: AppUser) {
    setTarget(u);
    setMati(new Set(normalAksesMati(u.aksesMati)));
    setSalah(null);
  }

  function toggle(href: string, nyala: boolean) {
    setMati((lama) => {
      const baru = new Set(lama);
      if (nyala) baru.delete(href);
      else baru.add(href);
      return baru;
    });
  }

  async function simpan() {
    if (!target || !user || !profile) return;
    setSalah(null);
    const bawaan = new Set(menuBawaanPeran(target.role).flatMap((g) => g.item.map((i) => i.href)));
    const lama = normalAksesMati(target.aksesMati);
    // Hanya menu yang memang bawaan perannya yang disimpan sebagai "mati"
    const baru = normalAksesMati(Array.from(mati).filter((h) => bawaan.has(h)));
    const dimatikan = baru.filter((h) => !lama.includes(h));
    const dinyalakan = lama.filter((h) => !baru.includes(h));
    if (!dimatikan.length && !dinyalakan.length) {
      setTarget(null);
      return;
    }
    const ringkasan = ringkasPerubahan(dimatikan, dinyalakan);
    if (!window.confirm(`Simpan hak akses ${target.name || target.email}?\n\n${ringkasan}\n\nPerubahan ini tercatat di log dan tidak bisa dihapus.`))
      return;

    setSibuk(true);
    try {
      const db = dbClient();
      const refLog = doc(collection(db, "logHakAkses"));
      const batch = writeBatch(db);
      batch.set(refLog, {
        targetUid: target.uid,
        targetNama: target.name || "",
        targetEmail: target.email || "",
        targetPeran: target.role,
        matiLama: lama,
        matiBaru: baru,
        dimatikan,
        dinyalakan,
        ringkasan,
        olehUid: user.uid,
        olehNama: profile.name || "",
        olehEmail: (user.email || "").toLowerCase(),
        waktu: serverTimestamp(),
      });
      batch.update(doc(db, "users", target.uid), {
        aksesMati: baru,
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

  if (memuat) return <p className="text-muted">Memuat…</p>;

  const grupForm = target ? menuBawaanPeran(target.role) : [];
  const jumlahMatiForm = grupForm.reduce(
    (n, g) => n + g.item.filter((i) => !AKSES_TERKUNCI.includes(i.href) && mati.has(i.href)).length,
    0
  );

  return (
    <>
      <div className="mb-4 flex gap-2">
        <button className={tab === "akun" ? "btn-utama" : "btn-ringan"} onClick={() => setTab("akun")}>
          Pengaturan per akun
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
              Bawaan tiap orang mengikuti perannya. Di sini Admin bisa <b>mematikan</b> menu tertentu untuk satu
              orang. Menu di luar perannya belum bisa dinyalakan; kalau perlu, naikkan perannya di Pengguna dan
              peran. Beranda, Catatan update, Pengguna dan peran, dan Hak akses selalu mengikuti peran. Setiap
              perubahan tercatat di Log perubahan.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,2fr)_auto]">
              <input
                className="input-dasar"
                placeholder="Cari nama, email, peran, atau kode karyawan"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                aria-label="Cari akun"
              />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={hanyaKhusus} onChange={(e) => setHanyaKhusus(e.target.checked)} />
                Hanya yang berakses khusus ({jumlahKhusus})
              </label>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="tabel-padat min-w-[640px]">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Peran</th>
                  <th>Hak akses</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {daftar.map((u) => {
                  const m = normalAksesMati(u.aksesMati);
                  return (
                    <tr key={u.uid}>
                      <td className="font-semibold text-ink">{u.name || "—"}</td>
                      <td>{u.email}</td>
                      <td>{NAMA_PERAN[u.role] || u.role}</td>
                      <td>
                        {m.length ? (
                          <span className="label-status bg-kuning-400/40 text-allegro-700">
                            Akses khusus · {m.length} menu mati
                          </span>
                        ) : (
                          <span className="text-muted">Bawaan peran</span>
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
                    <td colSpan={5} className="text-center text-muted">
                      Tidak ada akun yang cocok.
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
              placeholder="Cari di log: nama, email, menu, siapa yang mengubah, atau tanggal (mis. kasbon des)"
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
                  <th>Akun</th>
                  <th>Perubahan</th>
                  <th>Diubah oleh</th>
                </tr>
              </thead>
              <tbody>
                {logTersaring.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{teksWaktu(r.waktu)}</td>
                    <td>
                      <span className="font-semibold text-ink">{r.targetNama || r.targetEmail}</span>
                      <br />
                      <small className="text-muted">
                        {r.targetEmail} · {NAMA_PERAN[r.targetPeran as RoleOrPending] || r.targetPeran}
                      </small>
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

      <Modal
        judul={target ? `Hak akses — ${target.name || target.email}` : "Hak akses"}
        terbuka={!!target}
        onTutup={() => setTarget(null)}
      >
        {target && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Peran: <b className="text-ink">{NAMA_PERAN[target.role]}</b> ·{" "}
              {jumlahMatiForm ? `${jumlahMatiForm} menu dimatikan` : "persis bawaan peran"}
            </p>
            {grupForm.map((g) => (
              <div key={g.judul}>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">{g.judul}</p>
                <div className="divide-y divide-line rounded-lg border border-line">
                  {g.item.map((i) => {
                    const kunci = AKSES_TERKUNCI.includes(i.href);
                    const nyala = kunci || !mati.has(i.href);
                    return (
                      <label key={i.href} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className={nyala ? "text-ink" : "text-muted line-through"}>
                          {i.label}
                          {kunci && <small className="ml-2 text-muted">(selalu aktif)</small>}
                        </span>
                        <input
                          type="checkbox"
                          className="h-5 w-5"
                          checked={nyala}
                          disabled={kunci}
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
              <button className="btn-ringan flex-1" onClick={() => setMati(new Set())} disabled={sibuk}>
                Kembalikan ke bawaan peran
              </button>
              <button className="btn-utama flex-1" onClick={simpan} disabled={sibuk}>
                {sibuk ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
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
        keterangan="Atur menu yang boleh dibuka tiap orang, di dalam batas perannya. Semua perubahan tercatat."
        lebar
      >
        <HakAkses />
      </Shell>
    </Guard>
  );
}
