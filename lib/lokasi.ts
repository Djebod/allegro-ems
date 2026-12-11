/** Perhitungan jarak dua titik koordinat (meter), rumus haversine. */
export function jarakMeter(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Pesan untuk tiap jenis kegagalan GPS. Dulu semuanya "Nyalakan GPS dan
 * izinkan akses lokasi", padahal yang paling sering terjadi adalah GPS
 * menyala tapi belum dapat titik (2 Nov 2026) — user bingung karena GPS-nya
 * memang sudah aktif.
 */
export function pesanGagalLokasi(kode: number | null): string {
  if (kode === 1)
    return "Izin lokasi untuk browser ditolak. Buka pengaturan situs di Chrome (ikon gembok di alamat) → Lokasi → Izinkan, lalu coba lagi.";
  if (kode === 3)
    return "Sinyal GPS belum didapat. Matikan mode hemat baterai, pindah dekat jendela/ruang terbuka, lalu tekan lagi.";
  return "Lokasi tidak bisa diambil. Pastikan GPS menyala dan Akurasi Lokasi Google aktif, lalu coba lagi.";
}

/**
 * Mengambil posisi dalam dua tahap. Tahap pertama akurasi tinggi (GPS satelit)
 * dibatasi 10 detik; HP yang GPS-nya baru menyala atau dalam mode hemat baterai
 * sering belum dapat titik dalam waktu itu. Kalau kehabisan waktu atau posisi
 * tidak tersedia, dicoba sekali lagi tanpa akurasi tinggi (dibantu Wi-Fi dan
 * BTS) dengan waktu lebih panjang. Akurasinya tetap disimpan di sesi absen,
 * dan radius tetap diperiksa seperti biasa.
 *
 * Izin yang ditolak (kode 1) tidak dicoba ulang karena hasilnya pasti sama.
 * Gagal → Error berisi pesan yang sudah siap ditampilkan.
 *
 * Batas keseluruhan (10 Des 2026, HP Firda macet di "Mengambil lokasi…"):
 * timeout bawaan browser baru berjalan SETELAH izin lokasi dijawab. Kalau
 * pertanyaan izinnya tertutup/tersembunyi, atau Chrome belum diberi izin
 * lokasi oleh Android, browser tidak pernah memanggil balik dan tombol diam
 * selamanya. Sekarang dihentikan paling lama BATAS_TOTAL_MS dengan pesan
 * langkah perbaikan.
 */
const BATAS_TOTAL_MS = 25000;

const PESAN_MACET =
  "Lokasi belum diberikan oleh HP. Ketuk ikon di kiri alamat situs → Izin → Lokasi → Izinkan. " +
  "Kalau tidak ada: Setelan HP → Aplikasi → Chrome → Izin → Lokasi → Izinkan, dan nyalakan Lokasi/GPS. " +
  "Lalu tutup tab ini, buka lagi, dan coba absen lagi.";

/** Status izin lokasi situs ini bila browser mendukung; null bila tidak diketahui. */
async function statusIzinLokasi(): Promise<PermissionState | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return null;
    // Di sebagian HP pertanyaan status izin pun bisa tidak pernah dijawab
    // (11 Des 2026, Firda masih macet); dibatasi 1,5 detik.
    const s = await Promise.race([
      navigator.permissions.query({ name: "geolocation" as PermissionName }),
      new Promise<null>((r) => setTimeout(() => r(null), 1500)),
    ]);
    return s ? s.state : null;
  } catch {
    return null;
  }
}

export function ambilPosisi(): Promise<GeolocationPosition> {
  return new Promise((selesai, gagal) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      gagal(new Error("Perangkat ini tidak mendukung GPS."));
      return;
    }
    let beres = false;
    let pantau: number | null = null;
    const bersihkan = () => {
      clearTimeout(jaga);
      clearTimeout(cadangan);
      if (pantau !== null) navigator.geolocation.clearWatch(pantau);
    };
    const ok = (p: GeolocationPosition) => {
      if (beres) return;
      beres = true;
      bersihkan();
      selesai(p);
    };
    const tolak = (pesan: string) => {
      if (beres) return;
      beres = true;
      bersihkan();
      gagal(new Error(pesan));
    };
    // Jalur cadangan (11 Des 2026): di sebagian HP Android getCurrentPosition
    // tidak pernah memanggil balik, sementara watchPosition tetap jalan.
    // Kalau 6 detik belum ada titik, ikut dipantau; mana yang dapat duluan dipakai.
    const cadangan = setTimeout(() => {
      if (beres) return;
      try {
        pantau = navigator.geolocation.watchPosition(ok, () => {}, {
          enableHighAccuracy: true,
          maximumAge: 30000,
        });
      } catch {
        // dibiarkan; batas total tetap berjalan
      }
    }, 6000);
    const jaga = setTimeout(() => {
      // Status izin hanya untuk memilih pesan; kalau tidak dijawab pun
      // tombol tetap kembali aktif paling lambat 2 detik kemudian.
      statusIzinLokasi().then((izin) =>
        tolak(izin === "denied" ? pesanGagalLokasi(1) : izin === "granted" ? pesanGagalLokasi(3) : PESAN_MACET)
      );
      setTimeout(() => tolak(PESAN_MACET), 2000);
    }, BATAS_TOTAL_MS);

    // Izin yang sudah ditolak langsung diberi tahu, tanpa menunggu.
    statusIzinLokasi().then((izin) => {
      if (izin === "denied") tolak(pesanGagalLokasi(1));
    });

    navigator.geolocation.getCurrentPosition(
      ok,
      (e1) => {
        if (e1.code === 1) {
          tolak(pesanGagalLokasi(1));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          ok,
          (e2) => tolak(pesanGagalLokasi(e2.code)),
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
}

/**
 * Menerima "-6.7320, 108.5523" atau tautan Google Maps yang mengandung
 * "@-6.7320,108.5523" maupun "?q=-6.7320,108.5523".
 */
export function bacaKoordinat(teks: string): { lat: number; lng: number } | null {
  const cocok = teks.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  if (!cocok) return null;
  const lat = Number(cocok[1]);
  const lng = Number(cocok[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
