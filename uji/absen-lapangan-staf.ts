import { absenLapanganUntukRekap, PENANDA_ABSEN_LAPANGAN } from "@/lib/absen-proyek-staf";
import { lokasiAbsenHari } from "@/lib/kartu-absen";
import { hitungRekap } from "@/lib/rekap-kantor";
import type { AbsenKantor, Attendance, Employee, EventAbsen } from "@/types";

let lolos = 0, gagal = 0;
function cek(nama: string, dapat: unknown, harap: unknown) {
  const sama = JSON.stringify(dapat) === JSON.stringify(harap);
  console.log(`${sama ? "  OK  " : " GAGAL"} ${nama}${sama ? "" : ` → dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harap)}`}`);
  sama ? lolos++ : gagal++;
}

function kar(id: string, lain: Partial<Employee> = {}): Employee {
  return { id, employeeCode: id, nik: "", name: id, position: "STAF", status: "ACTIVE", ...lain };
}

/** Jam WIB "HH:MM" pada tanggal itu, sebagai ISO UTC. */
function ev(date: string, jam: string, lain: Partial<EventAbsen> = {}): EventAbsen {
  return {
    waktu: new Date(`${date}T${jam}:00+07:00`).toISOString(),
    recordedBy: "",
    location: {} as EventAbsen["location"],
    photoUrl: "",
    ...lain,
  };
}

function lapangan(employeeId: string, date: string, masuk: string, pulang?: string, lain: Partial<Attendance> = {}): Attendance {
  return {
    id: `${employeeId}_${date}`, employeeId, employeeName: employeeId,
    projectId: "BYD-MANADO", sectionId: "", mandorId: "", date,
    checkIn: ev(date, masuk), checkOut: pulang ? ev(date, pulang) : null,
    workHours: 0, overtimeHours: 0, status: pulang ? "SELESAI" : "HADIR", isOverridden: false,
    ...lain,
  } as Attendance;
}

function kantor(employeeId: string, date: string): AbsenKantor {
  return {
    id: `${employeeId}_${date}`, employeeId, employeeName: employeeId, divisi: "", date,
    masuk: { waktu: `${date}T01:00:00.000Z` } as AbsenKantor["masuk"],
    pulang: { waktu: `${date}T10:00:00.000Z` } as AbsenKantor["pulang"],
    jadwalMasuk: "08:00", jadwalPulang: "17:00", atasanId: "",
    workHours: 8, terlambatMenit: 0, pulangCepatMenit: 0, status: "SELESAI",
    perluValidasi: false, isOverridden: false,
  };
}

console.log("\n== Absen lapangan staf bulanan ikut rekap kantor ==");
const karyawan = [kar("WISNU"), kar("TKG", { position: "TUKANG", kantorId: "BDG" })];
const hasil = absenLapanganUntukRekap({
  karyawan,
  absenKantor: [kantor("WISNU", "2026-11-04")],
  absenLapangan: [
    lapangan("WISNU", "2026-11-02", "06:44", "17:13"), // Senin, tepat waktu
    lapangan("WISNU", "2026-11-03", "08:40", "16:30"), // telat 40, pulang cepat 30
    lapangan("WISNU", "2026-11-04", "07:00", "17:00"), // sudah ada absen kantor
    lapangan("WISNU", "2026-11-05", "07:00"),          // belum absen pulang
    lapangan("TKG", "2026-11-02", "07:00", "17:00"),   // tukang: tetap di payroll mingguan
    lapangan("WISNU", "2026-11-06", "07:00", "17:00", { checkIn: null }),
  ],
});
cek("hanya hari staf tanpa absen kantor yang ditambahkan", hasil.map((a) => a.date), ["2026-11-02", "2026-11-03", "2026-11-05"]);
const [h2, h3, h5] = hasil;
cek("jam kerja dipotong istirahat baku 1 jam", h2.workHours, 9.48);
cek("tidak telat, tidak pulang cepat", [h2.terlambatMenit, h2.pulangCepatMenit], [0, 0]);
cek("telat dan pulang cepat pakai jadwal kantor", [h3.terlambatMenit, h3.pulangCepatMenit], [40, 30]);
cek("belum absen pulang tetap tanpa pulang", [h5.pulang, h5.status], [null, "HADIR"]);
cek("lokasi di kartu absen menandai asal catatan", lokasiAbsenHari(h2), `Proyek BYD-MANADO ${PENANDA_ABSEN_LAPANGAN}`);

const koreksi = absenLapanganUntukRekap({
  karyawan,
  absenKantor: [],
  absenLapangan: [
    lapangan("WISNU", "2026-11-02", "09:00", "17:00", {
      checkIn: ev("2026-11-02", "09:00", { waktuAktual: new Date("2026-11-02T07:30:00+07:00").toISOString() }),
      isOverridden: true,
    }),
  ],
});
cek("jam koreksi Admin di absen lapangan yang dipakai", koreksi[0].terlambatMenit, 0);

console.log("\n== Masuk rekap ==");
const rekap = hitungRekap({
  bulan: "2026-11",
  hariIni: "2026-11-10",
  karyawan: [kar("WISNU")],
  absen: hasil,
  cuti: [],
  libur: [],
});
const w = rekap.baris.find((b) => b.employeeId === "WISNU")!;
cek("2 Nov hadir, 3 Nov telat, 5 Nov tidak absen pulang", [w.harian["2026-11-02"], w.harian["2026-11-03"], w.harian["2026-11-05"]], ["H", "T", "P"]);
cek("hari tanpa absen apa pun tetap alpa", w.harian["2026-11-04"], "A");
const rekapTukang = hitungRekap({
  bulan: "2026-11", hariIni: "2026-11-10",
  karyawan: [kar("TKG", { position: "TUKANG", kantorId: undefined })],
  absen: hasil, cuti: [], libur: [],
});
cek("tukang tidak masuk rekap kantor", rekapTukang.baris.some((b) => b.employeeId === "TKG"), false);

console.log(`\n${lolos} lolos, ${gagal} gagal`);
if (gagal) process.exit(1);
