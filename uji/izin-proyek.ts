import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  KATALOG_IZIN_PROYEK,
  SEMUA_HAK,
  aturHakOrang,
  aturHakPeran,
  aturKelompokPeran,
  hakOrangMati,
  hakPeranAktif,
  normalPengaturanProyek,
  orangBerpengecualian,
  rincianPerubahanProyek,
  ringkasPerubahanProyek,
} from "@/lib/izin-proyek";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

async function utama() {
  console.log("\n== Katalog ==");
  const izin = SEMUA_HAK.map((h) => h.izin);
  cek("tidak ada hak dobel", izin.length, new Set(izin).size);
  cek("Super Admin tidak dicantumkan (selalu boleh)", SEMUA_HAK.some((h) => (h.peran as string[]).includes("SUPER_ADMIN")), false);

  // Katalog adalah salinan IZIN di Allegro-Project/frontend/lib/roles.js.
  const roles = resolve(process.cwd(), "../Allegro-Project/frontend/lib/roles.js");
  if (existsSync(roles)) {
    const m = (await import(pathToFileURL(roles).href)) as { IZIN_BAWAAN: Record<string, string[]> };
    const asli = m.IZIN_BAWAAN;
    const tanpaSA = (d: string[]) => d.filter((p) => p !== "SUPER_ADMIN").sort();
    cek("daftar hak sama dengan roles.js", [...izin].sort(), Object.keys(asli).sort());
    const beda = SEMUA_HAK.filter((h) => JSON.stringify([...h.peran].sort()) !== JSON.stringify(tanpaSA(asli[h.izin] || []))).map((h) => h.izin);
    cek("peran bawaan sama dengan roles.js", beda, []);
  } else {
    console.log("  LEWAT  repo Allegro-Project tidak ada di sebelah; katalog tidak dibandingkan");
  }

  console.log("\n== Hanya mengurangi ==");
  const kosong = normalPengaturanProyek(null);
  const po = SEMUA_HAK.find((h) => h.izin === "po.lihat")!;
  cek("bawaan: Koordinator lihat PO", hakPeranAktif(kosong, po, "KOORDINATOR"), true);
  cek("bawaan: PIC tidak lihat PO", hakPeranAktif(kosong, po, "PIC"), false);
  const mati = aturHakPeran(kosong, "po.lihat", "KOORDINATOR", false);
  cek("dimatikan untuk Koordinator", hakPeranAktif(mati, po, "KOORDINATOR"), false);
  cek("peran lain tetap", hakPeranAktif(mati, po, "PURCHASING"), true);
  cek("dihidupkan lagi = bawaan", aturHakPeran(mati, "po.lihat", "KOORDINATOR", true), kosong);
  cek("menambah hak di luar bawaan dibuang", normalPengaturanProyek({ matiPeran: ["po.lihat|PIC", "x.y|HEAD_ADMIN"] }).matiPeran, []);

  const keuangan = KATALOG_IZIN_PROYEK.find((k) => k.id === "uang")!;
  const semuaMati = aturKelompokPeran(kosong, keuangan, false);
  cek("larang semua: tak satu pun hak keuangan aktif", keuangan.hak.some((h) => h.peran.some((p) => hakPeranAktif(semuaMati, h, p))), false);
  cek("izinkan semua kembali ke bawaan", aturKelompokPeran(semuaMati, keuangan, true), kosong);

  console.log("\n== Per orang ==");
  const orang = aturHakOrang(kosong, "uidA", "po.lihat", false);
  cek("dimatikan untuk satu akun", hakOrangMati(orang, "uidA", "po.lihat"), true);
  cek("akun lain tidak", hakOrangMati(orang, "uidB", "po.lihat"), false);
  cek("daftar orang berpengecualian", orangBerpengecualian(orang), ["uidA"]);
  cek("hak tak dikenal dibuang", normalPengaturanProyek({ matiOrang: ["uidA|ngarang", "rusak"] }).matiOrang, []);

  console.log("\n== Ringkasan log ==");
  cek("tanpa perubahan", ringkasPerubahanProyek(kosong, kosong), "Tidak ada perubahan");
  cek(
    "matikan peran & orang",
    ringkasPerubahanProyek(kosong, aturHakOrang(mati, "uidA", "po.tulis", false), (u) => (u === "uidA" ? "Andi" : u)),
    "Dimatikan: Lihat PO (Koordinator) · Dimatikan per orang: Buat/ubah PO untuk Andi"
  );

  cek(
    "rincian satu baris per hak",
    rincianPerubahanProyek(kosong, aturHakOrang(mati, "uidA", "po.tulis", false), (u) => (u === "uidA" ? "Andi" : u)),
    ["Dimatikan: Lihat PO — peran Koordinator", "Dimatikan: Buat/ubah PO — akun Andi"]
  );
  cek("rincian hidup lagi", rincianPerubahanProyek(mati, kosong), ["Dihidupkan lagi: Lihat PO — peran Koordinator"]);

  console.log(`\n${lolos} lolos, ${gagal} gagal`);
  if (gagal) process.exit(1);
}

utama();
