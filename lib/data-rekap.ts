"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import { dbClient } from "@/lib/firebase";
import { periodeGaji, tanggalPembagiUpah } from "@/lib/periode-gaji";
import type { AbsenKantor, Employee, HariLibur, PengajuanCuti, PengajuanLembur } from "@/types";

/**
 * Bahan rekap satu periode gaji. Dibaca SEKALI per pilihan bulan (getDocs), bukan
 * dipantau terus, karena satu bulan bisa berisi ratusan catatan dan kuota
 * Spark dibatasi 50.000 bacaan sehari.
 *
 * Setiap query hanya menyaring satu kolom, sehingga tidak perlu membuat
 * composite index di Firebase Console.
 */
export async function ambilBahanRekap(bulan: string) {
  const db = dbClient();
  // Rentangnya periode gaji (cut-off tanggal 26), sama dengan hitungRekap.
  const { mulai: awal, selesai: akhir } = periodeGaji(bulan);
  // Hari libur dibaca selebar rentang pembagi upah sehari, yang pada bulan
  // peralihan lebih panjang dari periodenya. hitungRekap membuang sendiri
  // hari libur di luar periode.
  const pembagi = tanggalPembagiUpah(bulan);
  const liburAwal = pembagi[0] < awal ? pembagi[0] : awal;
  const liburAkhir = pembagi[pembagi.length - 1] > akhir ? pembagi[pembagi.length - 1] : akhir;

  const [absenSnap, cutiSnap, karyawanSnap, liburSnap, lemburSnap] = await Promise.all([
    getDocs(
      query(collection(db, "officeAttendance"), where("date", ">=", awal), where("date", "<=", akhir))
    ),
    // Cuti yang dimulai paling lambat akhir bulan; yang sudah selesai
    // sebelum awal bulan dibuang di bawah.
    getDocs(query(collection(db, "leaveRequests"), where("tanggalMulai", "<=", akhir))),
    getDocs(collection(db, "employees")),
    getDocs(
      query(collection(db, "holidays"), where("tanggal", ">=", liburAwal), where("tanggal", "<=", liburAkhir))
    ),
    // Pengajuan masuk hari libur yang disetujui: hari itu dihitung hari kerja
    // biasa (client, 10 Okt 2026). Status dan jenisnya disaring di hitungRekap.
    getDocs(
      query(collection(db, "overtimeRequests"), where("tanggal", ">=", awal), where("tanggal", "<=", akhir))
    ).catch(() => null),
  ]);

  return {
    masukLibur: (lemburSnap?.docs || []).map((d) => ({ id: d.id, ...(d.data() as Omit<PengajuanLembur, "id">) })),
    absen: absenSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AbsenKantor, "id">) })),
    cuti: cutiSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PengajuanCuti, "id">) }))
      .filter((c) => c.tanggalSelesai >= awal),
    karyawan: karyawanSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, "id">) })),
    libur: liburSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HariLibur, "id">) })),
  };
}
