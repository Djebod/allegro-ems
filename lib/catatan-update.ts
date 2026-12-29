import type { Role } from "@/types";

/**
 * Catatan update sistem untuk pengguna. Ditulis dengan bahasa pengguna,
 * bukan pesan commit: yang dicatat hanya perubahan yang terasa di layar.
 * Perubahan rules untuk aplikasi Allegro Project tidak dimasukkan.
 *
 * Tiap poin boleh dibatasi peran supaya karyawan biasa tidak membaca
 * hal yang menyangkut payroll atau hak pengelola. Poin tanpa `peran`
 * tampil untuk semua. Entri terbaru di paling atas.
 */
export interface PoinUpdate {
  teks: string;
  peran?: Role[];
}

export interface CatatanUpdate {
  /** YYYY-MM-DD */
  tanggal: string;
  judul: string;
  poin: PoinUpdate[];
}

const PENGELOLA: Role[] = ["ADMIN", "HR", "OWNER", "FINANCE"];
const KEPEGAWAIAN: Role[] = ["ADMIN", "HR", "OWNER"];
const GAJI_STAF: Role[] = ["OWNER", "FINANCE"];

export const CATATAN_UPDATE: CatatanUpdate[] = [
  {
    tanggal: "2026-12-29",
    judul: "Lembur: foto mulai dan selesai lembur",
    poin: [
      { teks: "Pengakuan Lembur → Ajukan kini punya dua kotak foto: foto mulai lembur dan foto selesai lembur (untuk masuk hari libur: foto saat masuk dan saat pulang). Sifatnya opsional, boleh diambil dari kamera atau galeri." },
      { teks: "Fotonya tampil di riwayat pengajuan sebagai tautan 'foto mulai' dan 'foto selesai'." },
      {
        teks: "Kelola Lembur: foto mulai dan selesai tampil langsung di kotak keputusan, jadi bisa dicek sebelum menyetujui.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-12-26",
    judul: "Jenis izin baru: WFH (kerja dari rumah)",
    poin: [
      { teks: "Cuti & Izin → Ajukan → bagian Izin kini ada pilihan WFH (kerja dari rumah). Isi tanggal dan pekerjaan yang dikerjakan dari rumah. Alurnya sama dengan izin lain: diketahui atasan, lalu disetujui Finance." },
      { teks: "Hari WFH yang disetujui dihitung bekerja seperti di kantor: gaji dan tunjangan harian tidak dipotong, dan tidak dianggap alpa walaupun tidak absen di kantor." },
      {
        teks: "Rekap bulanan menampilkan WFH dengan kode D, dan Teks WA kini ikut menuliskan WFH beserta keterangannya.",
        peran: KEPEGAWAIAN,
      },
    ],
  },
  {
    tanggal: "2026-12-24",
    judul: "Rekap bulanan: teks rangkuman untuk grup WhatsApp",
    poin: [
      {
        teks: "Kehadiran → Rekap bulanan → tombol Teks WA: menyusun rangkuman per karyawan (izin, sakit dengan/tanpa surat dokter, izin terlambat, lembur, cuti, tidak ada absen masuk, tidak ada absen pulang) lengkap dengan tanggalnya. Tinggal Salin teks atau Buka WhatsApp, lalu tempel di grup.",
        peran: KEPEGAWAIAN,
      },
      {
        teks: "Isinya mengikuti saringan yang sedang aktif (divisi / pencarian) dan boleh disunting dulu sebelum disalin. Pengajuan yang ditolak tidak ditulis; yang belum diputuskan ditandai (menunggu persetujuan).",
        peran: KEPEGAWAIAN,
      },
      {
        teks: "Periodenya mengikuti bulan gaji (tanggal 27 bulan sebelumnya s.d. 26), sama dengan rekap dan payroll. Tag @nama perlu ditambahkan sendiri di WhatsApp. WFH belum tercantum karena belum ada jenis pengajuan WFH di aplikasi.",
        peran: KEPEGAWAIAN,
      },
    ],
  },
  {
    tanggal: "2026-12-21",
    judul: "Slip gaji lebih ringkas, insentif proyek & bonus manual",
    poin: [
      { teks: "Slip gaji kini hanya menampilkan baris yang ada angkanya. Tunjangan, lembur, atau potongan yang bernilai 0 tidak dicetak lagi." },
      { teks: "Slip bisa memuat Insentif Proyek, Bonus Admin, dan Bonus Pengerjaan Gajian bila Anda mendapatkannya bulan itu." },
      {
        teks: "Payroll bulanan → tombol Isi per orang → bagian \"Insentif & bonus\": isi Proyek yang ditangani, Pengurang asisten, dan Tarif per proyek (bawaan Rp100.000). Insentif = (proyek - pengurang) x tarif, misalnya (18 - 5) x 100.000 = Rp1.300.000.",
        peran: GAJI_STAF,
      },
      {
        teks: "Bonus admin dan bonus pengerjaan gajian diisi nominalnya per bulan di tempat yang sama. Ketiganya ikut total gaji, tabel, ekspor Excel/PDF, dan slip. Nonaktifkan jenis tunjangan \"Bonus Admin\" dan \"Bonus Pengerjaan Gajian\" di tab Tunjangan supaya tidak dobel.",
        peran: GAJI_STAF,
      },
    ],
  },
  {
    tanggal: "2026-12-21",
    judul: "Sisa cuti 2026 diuangkan di gaji Desember",
    poin: [
      { teks: "Sisa cuti tahunan 2026 yang belum terpakai dibayarkan di gaji Desember dan tampil di slip sebagai \"Uang Sisa Cuti 2026\"." },
      { teks: "Sesudah gaji Desember disetujui, sisa cuti 2026 menjadi 0. Pengajuan cuti tahunan untuk sisa hari di bulan Desember ditolak, kecuali mendapat keringanan dari Ko Freddy." },
      {
        teks: "Payroll Desember otomatis menambah baris Uang Sisa Cuti: sisa hari x gaji pokok / 26, tanpa tunjangan. Cuti yang masih menunggu persetujuan dianggap terpakai. Untuk mengoreksi, betulkan kartu saldo cuti lalu Hitung ulang.",
        peran: GAJI_STAF,
      },
      {
        teks: "Saat Ko Freddy menyetujui payroll Desember, sisa cuti 2026 tiap staf dicatat \"diuangkan\". Pengajuan cuti sesudahnya diberi tanda merah di Kelola cuti; kalau Ko Freddy menyetujui sebagai keringanan, upahnya dipotong manual di gaji Januari sebagai kasbon.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-12-19",
    judul: "Cuti tahun depan bisa diajukan dari sekarang",
    poin: [
      { teks: "Cuti untuk tahun depan (misalnya Januari 2027) kini dicek terhadap saldo cuti tahun itu, bukan sisa tahun ini. Saldo tahun baru mulai dari jatah baru; sisa tahun lalu tidak dibawa." },
      { teks: "Form menampilkan sisa cuti tahun yang akan dipotong. Bila kartu cuti tahun itu belum dibuat, sisanya diperkirakan dari tanggal masuk." },
      { teks: "Cuti yang melewati pergantian tahun (misalnya 30 Des sampai 2 Jan) dipisah jadi dua pengajuan: sampai 31 Des, lalu mulai 1 Jan." },
      { teks: "Hari kerja di bulan Januari kini dihitung dengan daftar hari libur tahun yang benar." },
      {
        teks: "Menyetujui cuti tahun depan langsung membuat kartu saldo tahun itu (jatah dari tanggal masuk) dan memotongnya. Sebelumnya potongan terlewat bila kartunya belum disiapkan.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-12-17",
    judul: "Form cuti & izin menyesuaikan jenisnya",
    poin: [
      { teks: "Datang terlambat: isiannya kini 'Jam masuk kerja seharusnya' (terisi otomatis dari jadwal) dan 'Perkiraan jam datang', dengan keterangan lama terlambatnya." },
      { teks: "Pulang lebih awal: isiannya 'Jam pulang' dan 'Jam pulang seharusnya' (otomatis 17:00, Sabtu sesuai jadwal)." },
      { teks: "Langsung ke lapangan, Meeting di luar, dan Lupa absen cukup satu tanggal. Dinas luar memakai tanggal berangkat dan tanggal kembali." },
      { teks: "Lupa absen: pilih yang terlupa (masuk, pulang, atau keduanya) dan isi jam sebenarnya. Foto sedang bekerja tetap wajib." },
      { teks: "Kolom alasan dan lampiran ikut menyesuaikan, misalnya 'Nama proyek / lokasi lapangan' atau 'Surat dokter' untuk sakit. Riwayat dan layar persetujuan juga menampilkan jamnya dengan kalimat yang jelas." },
    ],
  },
  {
    tanggal: "2026-12-16",
    judul: "Foto profil tanpa persetujuan, NIK bisa diajukan sendiri",
    poin: [
      { teks: "Foto profil bisa diganti sendiri dan langsung berlaku, tanpa menunggu persetujuan: Beranda → Data pribadi → Ganti foto profil." },
      { teks: "NIK bisa diajukan sendiri di Beranda → Data pribadi (16 angka sesuai KTP). Berlaku setelah disetujui Finance; NIK lama tetap tercatat." },
      {
        teks: "Admin, Finance, HR, dan Owner bisa membantu mengganti foto profil karyawan lain di Data karyawan, termasuk karyawan yang NIK-nya masih sementara.",
        peran: PENGELOLA,
      },
      { teks: "Lonceng 🔔 di kepala halaman: Owner melihat jumlah ajuan NIK yang menunggu, Finance melihat jumlah semua ajuan data yang menunggu.", peran: ["OWNER", "FINANCE"] },
      { teks: "Kelola izin pulang: Finance kini bisa menyetujui atau menolak izin pulang (kecuali izin miliknya sendiri, yang tetap diputuskan Owner).", peran: ["OWNER", "FINANCE", "ADMIN", "HR"] },
    ],
  },
  {
    tanggal: "2026-12-11",
    judul: "Pengaturan fitur: kolom data karyawan dan hak Allegro Project",
    poin: [
      { teks: "Menu kiri tidak lagi melompat ke atas setiap kali memilih menu: posisi gulir dan grup yang ditutup tetap seperti terakhir." },
      {
        teks: "Riwayat Pengaturan fitur dipisah jadi dua sub-menu: Log EMS (kolom data karyawan) dan Log Allegro Project (hak di Allegro Project). Keduanya bisa dicari (nama, email, kolom, hak, peran, tanggal), disaring rentang tanggal, dibuka rinciannya, dan diunduh sebagai Excel. Setiap perubahan tercatat siapa yang mengubah dan kapan.",
        peran: ["ADMIN", "FINANCE"],
      },
      {
        teks: "Pengaturan fitur → tab Allegro Project: matikan hak di aplikasi Allegro Project per peran (tabel hak × peran) atau per orang. Hanya bisa mengurangi dari bawaan peran; yang dimatikan tidak tampil lagi di menu dan tombol Allegro Project.",
        peran: ["ADMIN", "FINANCE"],
      },
      {
        teks: "Menu baru Sistem → Pengaturan fitur: atur kolom data mana yang boleh diajukan karyawan sendiri (centang = boleh, merah = terkunci), dengan Izinkan semua / Larang semua per kelompok dan tombol Kembalikan ke bawaan. Setiap perubahan tercatat di riwayat.",
        peran: ["ADMIN", "FINANCE"],
      },
      {
        teks: "Kolom tambahan (mis. golongan darah, ukuran seragam): dibuat di Pengaturan fitur, diisi di Data karyawan → Ubah data, dan bisa ditampilkan atau dibuka untuk diajukan karyawan.",
        peran: ["ADMIN", "FINANCE"],
      },
      {
        teks: "Ajuan data yang memuat kolom yang sudah dikunci tidak bisa disetujui; tolak dan minta karyawan mengajukan ulang.",
        peran: ["FINANCE", "OWNER"],
      },
      {
        teks: "Beranda → Data pribadi kini menampilkan kolom yang boleh Anda ajukan; yang terkunci tampil sebagai keterangan saja. Semua perubahan tetap menunggu persetujuan Finance.",
      },
    ],
  },
  {
    tanggal: "2026-12-10",
    judul: "Tanggal lahir dan foto NPWP di data karyawan",
    poin: [
      {
        teks: "Persetujuan cuti dan izin kini tiga tahap: diketahui atasan, diperiksa Finance (Firda), lalu disetujui atau ditolak Ko Freddy. Status tahapnya tampil di riwayat pengajuan.",
      },
      {
        teks: "Cuti yang ditolak tidak bisa dihidupkan lagi. Kalau ternyata boleh, ajukan ulang dengan alur yang sama.",
      },
      {
        teks: "Menu baru Cuti dan izin → Kalender cuti: siapa yang cuti per tanggal (tampilan bulan atau daftar). Karyawan melihat cutinya sendiri dan bawahannya.",
      },
      {
        teks: "Finance memeriksa lalu meneruskan pengajuan ke Ko Freddy (tombol Sudah diperiksa, teruskan). Hanya Ko Freddy yang menyetujui; batas kewenangan cuti tidak dipakai lagi.",
        peran: PENGELOLA,
      },
      {
        teks: "Ko Freddy/direksi bisa membatalkan cuti yang sudah disetujui paling lama 48 jam sesudah disetujui (tombol Batalkan di Kelola cuti). Saldo cuti kembali otomatis.",
        peran: PENGELOLA,
      },
      {
        teks: "Cuti sakit: surat dokter boleh menyusul. Unggah dari riwayat pengajuan (tombol Unggah surat) paling lambat 3 hari setelah masuk kembali. Tanpa surat, hari sakit memotong gaji.",
      },
      {
        teks: "Kelola cuti: pengajuan sakit tanpa surat ditandai merah, dan bisa ditandai \"surat diterima\" bila suratnya diserahkan langsung.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Data karyawan: isian Tanggal keluar. Sesudah tanggal itu tidak dihitung alpa, dan gaji pokok bulan itu proporsional (begitu juga karyawan yang masuk di tengah bulan).",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Payroll bulanan (jawaban Firda): tarif lembur tanpa tarif tetap kini gaji pokok / 26 / 8 per jam; lupa absen pulang dihitung alpa mulai gaji Desember 2026; masuk Minggu/libur yang tidak penuh dihitung per jam di pengali; uang makan lembur hanya untuk lembur lewat 22.00; daftar calon izin setengah hari (telat/pulang cepat lebih dari 2 jam) tampil di samping isiannya; isian Uang kerajinan lama milik Owner disembunyikan karena uang rajin sudah otomatis.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Ubah baris: bagian baru \"Dibagi ke\" untuk membayar gaji satu orang dari beberapa rekening atau membebankannya ke beberapa proyek (proyek, rekening, nominal). Sisanya dibayar dari rekening pembayar utama. Ringkasan per rekening ikut menghitungnya, ada ringkasan per proyek, dan Excel punya lembar Transfer.",
        peran: GAJI_STAF,
      },
      {
        teks: "Rekening pembayar: pilihan OCTO ditambahkan (di Data karyawan, payroll mingguan, dan payroll bulanan).",
        peran: ["ADMIN", "OWNER", "FINANCE"],
      },
      {
        teks: "Kelola cuti: tiap pengajuan cuti tahunan dan sakit kini menampilkan cuti yang sudah diambil, sisa cuti, dan sisa bila disetujui (merah bila tidak cukup). Di jendela Putuskan tampil jatah, sudah diambil, dan sisa.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Detail karyawan → Ubah data: NIK kini bisa dibetulkan oleh Admin dan Finance (kecuali NIK miliknya sendiri). Sistem menolak NIK yang bukan 16 angka atau sudah dipakai orang lain, dan NIK lama tetap tercatat.",
        peran: ["ADMIN", "FINANCE"],
      },
      {
        teks: "Data karyawan: ada isian Tanggal lahir saat menambah karyawan dan di Ubah data. Di halaman detail tampil tanggal lahir beserta umurnya.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Detail karyawan: di samping Foto KTP kini ada Foto NPWP. Sama seperti KTP, fotonya disimpan terpisah dan hanya bisa dibuka pengelola.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Payroll bulanan → Gaji pokok → Ubah: cara hitung kini dipilih PER TUNJANGAN untuk tiap orang, di bawah isian angkanya: Per bulan (penuh), Per hari masuk, atau Per bulan ikut gaji pokok (berkurang sebanding bila gaji pokok dipotong). Jadi satu orang boleh campur, misalnya uang makan ikut gaji pokok tetapi tunjangan lain per hari. Yang belum diubah tetap dihitung seperti sebelumnya.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan: potongan tidak masuk kini menghitung alpa, izin tidak masuk, dan sakit. Sakit yang melampirkan surat sakit tidak dipotong sampai 6 hari setahun (hari ke-7 dan seterusnya dipotong); sakit tanpa lampiran surat langsung dipotong dan tidak mengurangi jatah 6 hari itu. Cuti tidak memotong. Berlaku untuk semua staf saat payroll dihitung atau dihitung ulang; angkanya masih bisa dikoreksi, misalnya untuk izin setengah hari.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Isi: ada isian 'Izin setengah hari yang dipotong (kali)'. Isi hanya izin setengah hari yang diputuskan dipotong; tiap kejadian memotong setengah hari gaji dan menggugurkan uang rajin. Setelah disimpan, tekan Hitung ulang supaya angkanya menyesuaikan. Yang dianggap masuk tidak perlu diisi.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Gaji pokok → Ubah: untuk orang tertentu bisa dicentang 'Gaji pokok memakai pengali'. Pengalinya = total masuk kerja ÷ hari kerja sebulan + (jam lembur ÷ 8) ÷ 26, jadi masuk hari Minggu atau libur menambah gaji. Bisa dipilih lemburnya ikut masuk pengali atau tetap dibayar per jam, dan bisa diberi batas (misalnya 1,3; kelebihannya hangus, atau 1 bila gajinya tetap). Tambahannya tampil di slip sebagai baris sendiri.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Gaji pokok → Ubah: cara hitung tunjangan bertambah dua lagi. Per hari masuk Minggu/libur (untuk uang Minggu yang dipisah dari gaji pokok) dan Uang rajin (dibayar penuh otomatis hanya bila bulan itu tanpa alpa, izin, dan sakit). Jadi Uang Rajin di daftar tunjangan boleh diisi lagi asal cara hitungnya dipilih 'Uang rajin'.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Gaji pokok → Ubah: ada dua cara hitung tunjangan baru. Per hari dinas luar = angka per hari dikali jumlah hari izin Dinas luar yang sudah disetujui (untuk uang luar kota). Per hari lembur = angka per hari dikali jumlah hari yang lemburnya disetujui (untuk uang makan lembur).",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan: cuti dan telat tidak lagi menggugurkan tanda layak uang kerajinan, karena uang kerajinan dilihat dari kehadiran. Alpa, izin, dan sakit tetap menggugurkan.",
        peran: GAJI_STAF,
      },
      {
        teks: "Payroll bulanan → Gaji pokok → Ubah: ada isian Tarif lembur per jam untuk orang yang tarifnya sudah disepakati. Kalau dikosongkan, lembur tetap dihitung otomatis dari gaji pokok seperti biasa.",
        peran: GAJI_STAF,
      },
      {
        teks: "Kalau cara hitung sebuah tunjangan diganti, periksa lagi angkanya (per hari atau per bulan), lalu tekan Hitung ulang di payroll bulan itu. Slip gaji menampilkan pengalinya, misalnya 0,88.",
        peran: GAJI_STAF,
      },
    ],
  },
  {
    tanggal: "2026-12-05",
    judul: "Finance menyetujui lembur, dan batas kewenangan persetujuan",
    poin: [
      {
        teks: "Kelola lembur: Finance kini bisa menyetujui dan menolak pengakuan lembur, sama seperti cuti (arahan Ko Freddy: approve oleh Finance, Owner mengetahui).",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Batas kewenangan: di Kelola cuti dan Kelola lembur ada kartu \"Batas kewenangan persetujuan\" yang diisi Finance/Owner, yaitu maksimal hari cuti/izin/sakit dan maksimal jam lembur per pengajuan. Pengajuan di atas batas bertanda \"perlu Owner\" dan hanya bisa disetujui Owner; Finance/pengelola bisa menolak atau menekan \"Teruskan ke Owner\". Selama batas kosong, tidak ada strata.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
      {
        teks: "Tidak ada yang bisa menyetujui, menolak, atau menandai diketahui cuti dan lembur miliknya sendiri; pengajuan milik pengelola diputuskan pengelola lain atau Owner.",
        peran: ["ADMIN", "HR", "OWNER", "FINANCE"],
      },
    ],
  },
  {
    tanggal: "2026-12-05",
    judul: "Perubahan data pribadi perlu disetujui Finance",
    poin: [
      {
        teks: "Beranda → Data pribadi: perubahan nama panggilan, nomor HP, alamat, rekening gaji, dan foto profil kini dikirim sebagai ajuan dan baru berlaku setelah disetujui Finance. Sampai itu data lama tetap dipakai, termasuk rekening untuk gaji. Ajuan yang masih menunggu bisa ditarik, dan alasan bila ditolak tampil di Beranda.",
      },
      {
        teks: "Menu baru Kepegawaian → Ajuan data karyawan: daftar ajuan berisi data lama → baru, tombol Setujui / Tolak (wajib alasan), dan riwayatnya. Muncul juga di kotak Perlu tindakan. Ajuan milik sendiri tidak bisa disetujui sendiri; ajuan Finance disetujui Owner.",
        peran: ["FINANCE", "OWNER"],
      },
      {
        teks: "Data karyawan: nominal iuran BPJS Kesehatan dan Ketenagakerjaan kini hanya bisa diubah Finance. Data pribadi milik sendiri (HP, alamat, rekening) juga tidak bisa diubah langsung dari Data karyawan, tetapi lewat ajuan.",
        peran: ["ADMIN", "FINANCE", "HR", "OWNER"],
      },
    ],
  },
  {
    tanggal: "2026-12-05",
    judul: "Hak akses: jabatan dan tambahan modul (tahap 1)",
    poin: [
      {
        teks: "Sistem → Hak akses punya tab baru \"Jabatan\": buat jabatan (mis. Staf Admin, Supervisor) beserta modul bawaannya, lalu pilih jabatan itu di akun seseorang. Mengubah modul jabatan langsung berlaku untuk semua akun berjabatan itu.",
        peran: ["ADMIN"],
      },
      {
        teks: "Di Pengaturan per akun kini bisa memilih jabatan, menambah modul satu per satu di luar perannya, atau mematikannya. Modul di luar peran dibuka bertahap: yang pengamanan datanya belum selesai bertanda \"belum bisa ditambahkan\" (atau \"aktif setelah modul siap\" bila dari jabatan). Pengguna dan peran, Hak akses, Proyek dan section, dan Payroll bulanan tidak bisa ditambahkan.",
        peran: ["ADMIN"],
      },
      {
        teks: "Perubahan jabatan dan tambahan modul ikut tercatat di Log perubahan dan tidak bisa dihapus.",
        peran: ["ADMIN", "OWNER"],
      },
    ],
  },
  {
    tanggal: "2026-12-05",
    judul: "Jatah cuti ikut tanggal masuk yang diisi belakangan",
    poin: [
      {
        teks: "Mengisi atau mengubah Tanggal masuk di Data karyawan kini langsung menghitung ulang jatah cuti tahun berjalan (0 di tahun masuk, prorata di tahun kedua, 12 sesudahnya). Dulu jatah hanya dihitung sekali saat kartu cuti dibuat, sehingga tetap 0 walau tanggal masuk sudah diisi.",
        peran: PENGELOLA,
      },
      {
        teks: "Kelola cuti → Saldo: bila ada kartu yang jatahnya belum sesuai tanggal masuk, muncul tombol \"Hitung ulang jatah dari tanggal masuk\" untuk membetulkan semuanya sekaligus. Cuti terpakai dan penyesuaian tidak berubah.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-12-05",
    judul: "Hak akses per orang",
    poin: [
      {
        teks: "Menu baru Sistem → Hak akses: Admin bisa mematikan menu tertentu untuk satu orang, di dalam batas perannya (misalnya seorang Finance tidak membuka Kasbon). Bawaan tetap mengikuti peran; akun yang belum diatur tidak berubah. Beranda, Catatan update, Pengguna dan peran, dan Hak akses selalu aktif. Perubahan berlaku setelah orangnya memuat ulang aplikasi atau login lagi.",
        peran: ["ADMIN"],
      },
      {
        teks: "Setiap perubahan hak akses tercatat di tab Log perubahan: siapa yang diubah, menu apa yang dimatikan/dinyalakan, oleh siapa, dan kapan. Log bisa dicari dan tidak bisa diubah atau dihapus oleh siapa pun. Owner juga bisa membaca log ini.",
        peran: ["ADMIN", "OWNER"],
      },
    ],
  },
  {
    tanggal: "2026-11-30",
    judul: "Absen proyek staf bulanan ikut rekap dan gaji",
    poin: [
      {
        teks: "Staf bulanan yang absennya terlanjur tercatat sebagai absen lapangan (karena Jabatannya di Data karyawan keliru diisi Mandor/Tukang/Kenek) kini tetap terhitung hadir di Rekap bulanan, Excel per karyawan, dan Payroll bulanan, setelah Jabatannya dibetulkan menjadi Staf. Jam masuk dan pulang diambil dari absen proyek, telat dan pulang cepat dihitung dengan jadwal kantor. Di Excel per karyawan, lokasinya bertanda \"(absen lapangan)\".",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-11-30",
    judul: "Cut-off gaji staf tanggal 26, Excel absensi per karyawan, pratinjau slip perorangan",
    poin: [
      {
        teks: "Gaji staf kantor kini memakai cut-off tanggal 26: satu bulan gaji dihitung dari absensi tanggal 27 bulan sebelumnya sampai tanggal 26. Khusus November 2026 (bulan peralihan) dihitung tanggal 1 sampai 26, karena Oktober sudah dihitung sampai tanggal 31.",
        peran: PENGELOLA,
      },
      {
        teks: "Rekap bulanan mengikuti periode yang sama, dan rentang tanggalnya tertulis di atas tabel. Absen tanggal 27 ke atas masuk rekap dan gaji bulan berikutnya.",
        peran: PENGELOLA,
      },
      {
        teks: "Rekap bulanan: tombol \"Excel per karyawan\" mengunduh satu berkas berisi satu lembar per orang (jam masuk, istirahat, pulang, lembur, telat, dan pulang cepat tiap tanggal). Tombol \"Excel\" di ujung tiap baris mengunduh untuk satu orang saja.",
        peran: PENGELOLA,
      },
      {
        teks: "Excel absensi per karyawan kini punya kolom \"Lokasi absen\": nama kantor atau proyek tempat orang itu absen tiap tanggal. Bila berpindah tempat di hari yang sama ditulis dengan tanda panah, dan absen di luar jangkauan ditulis berikut jaraknya.",
        peran: PENGELOLA,
      },
      {
        teks: "Payroll bulanan: tombol \"Pratinjau slip\" di tiap baris menampilkan slip orang itu langsung di layar, dengan tombol Unduh PDF. Payroll November yang sudah telanjur dibuat perlu ditekan Hitung ulang supaya mengikuti cut-off (isian manual tidak hilang).",
        peran: GAJI_STAF,
      },
      {
        teks: "Slip gaji dan lampiran absensinya kini mencantumkan rentang tanggal periode yang dibayar.",
      },
    ],
  },
  {
    tanggal: "2026-11-02",
    judul: "Lokasi absen lebih andal, akses HRD untuk Finance",
    poin: [
      {
        teks: "Kalau sinyal GPS belum didapat dalam 10 detik, aplikasi otomatis mencoba lagi dengan bantuan Wi-Fi/sinyal seluler. Tidak perlu lagi refresh berkali-kali.",
      },
      {
        teks: "Pesan gagal lokasi kini menyebut penyebabnya: izin lokasi di Chrome ditolak, atau sinyal GPS belum didapat (matikan hemat baterai, pindah dekat jendela).",
      },
      {
        teks: "Finance (merangkap HRD) kini bisa mengoreksi jam absen kantor, memutuskan absen di luar jangkauan, dan memakai pembanding wajah. Semua tetap wajib tanda tangan.",
        peran: PENGELOLA,
      },
      { teks: "Menu Catatan update ini ditambahkan di bagian paling bawah." },
    ],
  },
  {
    tanggal: "2026-10-28",
    judul: "Finance mengelola cuti dan data karyawan",
    poin: [
      {
        teks: "Finance bisa menyetujui/menolak cuti, izin, dan sakit di Kelola cuti, serta mengelola Data karyawan penuh (tambah, ubah, impor, KTP, tarif, penugasan).",
        peran: PENGELOLA,
      },
      {
        teks: "Finance bisa menandai payroll bulanan sudah dibayar sekaligus menerbitkan slip. Setujui dan Kunci tetap oleh Owner.",
        peran: GAJI_STAF,
      },
    ],
  },
  {
    tanggal: "2026-10-27",
    judul: "Gaji staf kantor hanya Finance dan Owner",
    poin: [
      {
        teks: "Payroll bulanan, gaji pokok, dan slip staf kantor kini hanya bisa dibuka Finance dan Owner (hasil rapat 27 Okt 2026).",
        peran: PENGELOLA,
      },
      {
        teks: "Admin hanya mengurus kasbon pekerja lapangan (Mandor, Tukang, Kenek). Kasbon staf kantor diurus Finance/Owner.",
        peran: ["ADMIN", "FINANCE", "OWNER"],
      },
    ],
  },
  {
    tanggal: "2026-10-20",
    judul: "Perbaikan pengajuan cuti dan izin",
    poin: [
      { teks: "Pengajuan cuti/izin tidak lagi gagal dengan pesan \"Unsupported field value\"." },
    ],
  },
  {
    tanggal: "2026-10-19",
    judul: "Detail karyawan staf kantor",
    poin: [
      {
        teks: "Detail karyawan staf kantor menampilkan gaji bulanan dengan tautan ke Payroll bulanan, bukan tarif harian.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-10-15",
    judul: "Mandor absen sendiri, rincian absen lapangan",
    poin: [
      {
        teks: "Mandor kini absen sendiri lewat menu Absen saya (swafoto + GPS di titik proyek), lalu mengabsenkan tukang/kenek dari Absen tim.",
      },
      {
        teks: "Rincian absen lapangan (foto tiap sesi, lokasi, pembanding wajah, koreksi bertanda tangan) bisa dibuka dari Tim lapangan dan Absensi lapangan.",
        peran: PENGELOLA,
      },
      {
        teks: "Draf SP keterlambatan dibuat lewat tombol \"Buat draf SP\" di Rekap bulanan, lalu diterbitkan Owner.",
        peran: KEPEGAWAIAN,
      },
      {
        teks: "Staf kantor yang ditugaskan ke proyek tidak lagi harus dipasangkan ke mandor.",
        peran: PENGELOLA,
      },
    ],
  },
  {
    tanggal: "2026-10-12",
    judul: "Pembanding wajah memakai foto profil",
    poin: [
      {
        teks: "Pembanding wajah di rincian absen kini memakai foto profil, bukan foto KTP yang sering sudah lama. Pastikan foto profil karyawan memang wajahnya.",
        peran: KEPEGAWAIAN,
      },
    ],
  },
  {
    tanggal: "2026-10-10",
    judul: "Jawaban client dipasang",
    poin: [
      { teks: "Lembur harus diajukan paling lambat 1 hari setelah tanggal lembur. Lembur 6 jam = 1 hari upah." },
      { teks: "Pengajuan masuk di hari libur (Minggu/tanggal merah) dari menu Lembur. Yang disetujui dihitung hari kerja biasa." },
      { teks: "Cuti dan izin pulang kini dua tahap: diketahui atasan langsung, lalu disetujui." },
      { teks: "Toleransi telat mengikuti jadwal masuk: jadwal 08.00 boleh sampai 08.15, jadwal 09.00 tanpa toleransi." },
      { teks: "Cuti tahun kedua dihitung prorata 1 hari per bulan penuh di tahun masuk." },
      {
        teks: "Potongan alpa dan lembur staf kantor dihitung otomatis; penanda layak uang rajin; BPJS Kesehatan dan Ketenagakerjaan dipisah; rekening pembayar bisa diganti per periode.",
        peran: GAJI_STAF,
      },
      {
        teks: "Staf kantor yang ditugaskan ke proyek bisa mencatat absen pekerja lapangan proyeknya dan membuka halaman Tim lapangan.",
      },
      { teks: "Pengingat kontrak karyawan baru 90 hari sebelum berakhir.", peran: KEPEGAWAIAN },
    ],
  },
  {
    tanggal: "2026-10-09",
    judul: "Jam absen dari server, tanda tangan revisi",
    poin: [
      { teks: "Jam absen kini diambil dari server, bukan dari HP, jadi tidak terpengaruh jam HP yang disetel." },
      { teks: "Foto, rekening bank, dan nama penerima bisa diisi sendiri dari Beranda → Data Pribadi." },
      { teks: "Lembur hanya dibayar bila diajukan dan disetujui lewat menu Lembur." },
      {
        teks: "Setiap koreksi atau validasi absen wajib tanda tangan yang digoreskan saat itu.",
        peran: KEPEGAWAIAN,
      },
    ],
  },
];

/** Catatan yang boleh dibaca satu peran. Entri tanpa poin untuknya dibuang. */
export function catatanUntuk(role: Role | null | undefined): CatatanUpdate[] {
  if (!role) return [];
  return CATATAN_UPDATE.map((c) => ({
    ...c,
    poin: c.poin.filter((p) => !p.peran || p.peran.includes(role)),
  })).filter((c) => c.poin.length > 0);
}
