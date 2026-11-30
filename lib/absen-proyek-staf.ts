import { jadwalUntuk } from "@/lib/jadwal";
import { hitungKantor, jamWIB } from "@/lib/kantor";
import { posisiLapangan } from "@/lib/karyawan";
import type { AbsenKantor, Attendance, Employee, EventAbsen, EventAbsenKantor } from "@/types";

/**
 * ABSEN LAPANGAN MILIK STAF BULANAN
 *
 * Menu Absen memilih jalurnya dari Jabatan: Mandor/Tukang/Kenek masuk
 * absen lapangan (`attendance`), selain itu absen kantor (`officeAttendance`).
 * Kalau Jabatan staf bulanan keliru diisi jabatan lapangan, absennya masuk
 * jalur lapangan dan tidak terbaca rekap kantor, sehingga di payroll bulanan
 * ia tampak alpa. Ini terjadi pada Wisnu, pengawas proyek BYD-MANADO,
 * sepanjang November 2026.
 *
 * Keputusan Bang Syam (30 Nov 2026, pilihan A): bagi staf, hari yang tidak
 * punya absen kantor tetapi punya absen lapangan dihitung hadir. Jamnya dari
 * absen lapangan, telat dan pulang cepat dihitung dengan jadwal KANTOR orang
 * itu (staf proyek tetap ikut aturan kantor, jawaban Firda). Absen kantor
 * selalu didahulukan bila keduanya ada.
 *
 * Yang diubah hanya orang berjabatan non-lapangan: tukang yang kebetulan
 * punya kantorId tidak ikut, supaya upahnya tidak terhitung di payroll
 * mingguan dan bulanan sekaligus. Artinya catatan lama Wisnu baru terbaca
 * setelah Jabatannya dibetulkan menjadi Staf.
 *
 * Murni menghitung, tanpa Firestore, supaya bisa diuji.
 */

/** Penanda di kantorNama, supaya kartu absen dan rekap menunjukkan asal catatannya. */
export const PENANDA_ABSEN_LAPANGAN = "(absen lapangan)";

function jamSesi(ev: EventAbsen | null | undefined): string | null {
  // waktuAktual = jam hasil koreksi Admin di absen lapangan.
  return jamWIB(ev?.waktuAktual || ev?.waktu);
}

function keEventKantor(ev: EventAbsen | null | undefined, a: Attendance): EventAbsenKantor | null {
  if (!ev) return null;
  return {
    waktu: ev.waktuAktual || ev.waktu,
    location: ev.location,
    photoUrl: ev.photoUrl,
    // Radius proyek sudah diperiksa saat absen lapangan dicatat.
    diLuarRadius: false,
    alasan: "",
    kantorId: a.projectId,
    kantorNama: `${a.projectId} ${PENANDA_ABSEN_LAPANGAN}`,
    jenisTitik: "PROYEK",
  };
}

export function absenLapanganUntukRekap(opsi: {
  karyawan: Employee[];
  absenKantor: AbsenKantor[];
  absenLapangan: Attendance[];
}): AbsenKantor[] {
  const staf = new Map(opsi.karyawan.filter((e) => !posisiLapangan(e.position)).map((e) => [e.id, e]));
  const sudahAda = new Set(opsi.absenKantor.map((a) => `${a.employeeId}_${a.date}`));

  const hasil: AbsenKantor[] = [];
  for (const a of opsi.absenLapangan) {
    const e = staf.get(a.employeeId);
    if (!e || !a.checkIn || sudahAda.has(`${a.employeeId}_${a.date}`)) continue;

    const jadwal = jadwalUntuk(e, a.date);
    const hitung = hitungKantor({
      masuk: jamSesi(a.checkIn),
      istirahat: jamSesi(a.breakStart),
      selesaiIstirahat: jamSesi(a.breakEnd),
      pulang: jamSesi(a.checkOut),
      jadwalMasuk: jadwal.masuk,
      jadwalPulang: jadwal.pulang,
    });

    hasil.push({
      id: `lapangan_${a.id}`,
      employeeId: a.employeeId,
      employeeName: a.employeeName || e.name,
      divisi: e.divisi || "",
      date: a.date,
      masuk: keEventKantor(a.checkIn, a),
      istirahat: keEventKantor(a.breakStart, a),
      selesaiIstirahat: keEventKantor(a.breakEnd, a),
      pulang: keEventKantor(a.checkOut, a),
      jadwalMasuk: jadwal.masuk,
      jadwalPulang: jadwal.pulang,
      atasanId: e.atasanId || "",
      workHours: hitung.workHours,
      terlambatMenit: hitung.terlambatMenit,
      pulangCepatMenit: hitung.pulangCepatMenit,
      istirahatMenit: hitung.istirahatMenit,
      istirahatLebihMenit: hitung.istirahatLebihMenit,
      istirahatTerbuka: hitung.istirahatTerbuka,
      status: hitung.status,
      perluValidasi: false,
      isOverridden: a.isOverridden,
    });
  }
  return hasil;
}
