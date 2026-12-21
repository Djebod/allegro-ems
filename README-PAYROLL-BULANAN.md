# Payroll bulanan staf kantor

Dibuat 28 September 2026. Menu: **Keuangan → Payroll bulanan**
(`/payroll-bulanan`). Admin, HR (Firda), Finance (merangkap, keputusan
client 28 Sep 2026), dan Owner (Ko Freddy, Ko David, Pak Christian).
Menyetujui, menandai dibayar, dan mengunci tetap hanya Owner.

Direksi yang ditandai **Tidak wajib absen** tetap masuk payroll bila gaji
pokoknya diisi, dengan angka kehadiran nol dan tanpa alpa.

## Rumus

```
Kotor     = gaji pokok + lembur + uang kerajinan + tambahan lain
Potongan  = denda telat + potongan alpa + potongan bon + potongan lain
Diterima  = kotor - potongan
```

| Komponen | Sumber | Siapa mengisi |
|---|---|---|
| Gaji pokok | tab Gaji Pokok | HR / Owner / Admin |
| Hadir, alpa, telat | Rekap Bulanan | otomatis |
| Denda telat | Rekap Bulanan, pengumuman 1 April 2025 | otomatis |
| Potongan bon | cicilan kasbon, dibatasi sisa bon dan sisa gaji | otomatis, bisa diubah |
| Lembur | **manual** — tarif belum diputuskan client | HR / Owner / Admin |
| Potongan alpa | **manual** — pembagi belum diputuskan client | HR / Owner / Admin |
| Uang kerajinan | **manual** | **hanya Owner** |
| Tambahan / potongan lain | manual, dengan keterangan | HR / Owner / Admin |

Tunjangan luar kota **tidak** ada di sini: uang makan luar kota lewat
reimburse per proyek.

## Alur

1. **Gaji Pokok** — isi gaji tiap staf sekali. Kenaikan: tekan Ubah, isi
   bulan mulai berlaku; gaji lama otomatis ditutup di bulan sebelumnya.
2. **Hitung payroll** untuk satu bulan → status **Draft**.
3. Isi lembur, potongan alpa, dan lainnya per orang (tombol **Isi**).
   Owner mengisi uang kerajinan.
4. Kalau absensi atau cuti dibetulkan, tekan **Hitung ulang** — isian
   manual tetap ada.
5. **Ajukan untuk diperiksa** → **Diperiksa**.
6. Owner **Setujui** → potongan bon langsung dibukukan ke kasbon.
7. Owner **Tandai sudah dibayar**, lalu **Kunci**.

Menyetujui, menandai dibayar, dan mengunci **hanya bisa oleh Owner** —
dijaga Security Rules, bukan cuma tombol.

## Penjagaan

- Satu bulan satu payroll (ID dokumen = bulan).
- Gaji pokok tidak pernah ditimpa; riwayatnya tersimpan.
- Angka salinan (gaji pokok, kehadiran, denda) tidak bisa diubah lewat
  isian; hanya lewat Hitung ulang selagi Draft.
- Security Rules ikut memeriksa hitungannya: angka Diterima harus sama
  dengan kotor dikurangi potongan, jadi tidak bisa diketik bebas.
- Uang kerajinan ditolak server kalau yang mengubah bukan Owner.
- Potongan bon tidak pernah melebihi sisa bon atau membuat gaji minus.
- Sesudah Disetujui tidak bisa mundur ke Draft.

## Perubahan Security Rules

- Koleksi baru: `gajiBulanan`, `payrollBulanan`, `payrollBulananItems`.
- `employeeLoans`: HR boleh membaca (untuk usulan potongan bon).
- `employeeLoans` update, `loanRepayments` create, `loanLocks` delete:
  Owner ditambahkan, karena bon dibukukan saat Owner menyetujui.

**Wajib publish manual** di Firebase Console → Firestore Database → Rules.

## Nanti, begitu client menjawab

- Tarif lembur → isi otomatis di `susunItemBulanan` (`lib/payroll-bulanan.ts`).
- Pembagi potongan alpa → sama.
- Slip gaji PDF per orang.

## Insentif proyek, bonus admin, bonus pengerjaan gajian (21 Des 2026)

Diisi manual oleh Firda tiap bulan di tombol **Isi** per orang (bagian
"Insentif & bonus"). Insentif proyek = (proyek yang ditangani - pengurang
asisten) x tarif per proyek (bawaan Rp100.000, bisa diganti). Ketiganya ikut
kotor dan muncul di slip hanya bila ada angkanya. Kalau jenis tunjangan
"Bonus Admin" / "Bonus Pengerjaan Gajian" masih aktif di tab Tunjangan,
nonaktifkan supaya tidak dobel.

Slip: baris yang angkanya 0 tidak dicetak.

## Uang sisa cuti - khusus gaji Desember 2026 (21 Des 2026)

Permintaan Firda: sisa cuti tahunan 2026 yang belum terpakai dibayar di gaji
Desember. Muncul otomatis sebagai baris **Uang Sisa Cuti 2026** (N hari x
gaji pokok / 26, tanpa tunjangan) di rincian dan slip. Cuti yang masih
menunggu persetujuan dianggap terpakai. Mau mengoreksi jumlah hari: betulkan
kartu saldo cuti lalu **Hitung ulang**.

Begitu Ko Freddy **Setujui** payroll Desember, sisa cuti 2026 tiap orang
dicatat "diuangkan" di kartu saldonya sehingga sisanya nol. Pengajuan cuti
tahunan sesudahnya (mis. 29-31 Des) ditolak kecuali Ko Freddy memberi
keringanan; kalau disetujui, upahnya dipotong manual di Januari sebagai
kasbon.

## Tunjangan - diatur di aplikasi, bukan di kode (28 Sep 2026)

**Tab Tunjangan** berisi daftar jenis tunjangan: nama, cara menghitung
(per bulan atau per hari masuk kerja), urutan di slip, aktif/nonaktif.
Tombol **Isi daftar dari slip lama** menambahkan: Tunjangan Jabatan (bulan),
Uang Makan (hari), Uang Transport (hari), Tunjangan Tempat Tinggal (bulan),
Uang Pulsa (bulan). Jenis bisa ditambah, diganti nama, atau dinonaktifkan
kapan saja; tidak pernah dihapus supaya payroll lama tetap utuh.

**Tab Gaji pokok → Ubah** sekarang berisi gaji pokok **dan** nominal tiap
tunjangan per orang (kosong = tidak dapat). Mengubahnya membuat catatan gaji
baru; memilih bulan yang sama berarti membetulkan isian.

Saat payroll dihitung:
- per bulan  -> nominal x 1
- per hari   -> nominal x hari masuk kerja (hadir + dinas luar)

Hasilnya disalin ke payroll (tidak bisa diketik ulang); untuk mengubahnya,
ubah data gaji lalu tekan **Hitung ulang**.

**Bonus bulanan** tidak didaftarkan sebagai jenis tunjangan karena nilainya
berbeda tiap bulan: diisi manual di formulir Isi tiap orang.

Rumus kotor sekarang:
`gaji pokok + tunjangan + bonus + lembur + uang kerajinan + tambahan lain`.
Security Rules ikut memeriksa rumus ini.

## Tipe hitung per karyawan (10 Des 2026)

Permintaan Bang Syam: ada dua bentuk slip di Allegro. Disetel per orang di
**Gaji pokok → Ubah** (`gajiBulanan.tipeHitung`, diatur Finance sendiri;
catatan lama tanpa isian = `HARIAN`, jadi tidak ada yang berubah sebelum diatur).

- `HARIAN`  : tunjangan bersatuan "per hari" (uang makan, transport) =
  nominal per hari x hari masuk (hadir + dinas luar). Cara lama.
- `PRORATA` : tunjangan yang sama diisi sebagai nominal **per bulan** dan
  dikali faktor kehadiran `(hari kerja sebulan - alpa) / hari kerja sebulan`
  (`faktorKehadiran`) - perbandingan yang sama dengan gaji pokok setelah
  potongan alpa. Baris payroll: `satuan: "PRORATA"`, `jumlahSatuan` = faktor.

Tunjangan bersatuan "per bulan" selalu penuh di kedua tipe. Gaji pokok tetap
ditampilkan penuh dengan potongan alpa terpisah (tidak diubah).

**Belum dikonfirmasi Finance** (keputusan Claude): faktor hanya dikurangi
alpa - cuti, sakit, izin tidak mengurangi. Tarif lembur (contoh slip memakai
gaji / 208 dan gaji / 168), uang lembur Minggu/libur, dan uang makan lembur
BELUM diubah; menunggu jawaban Firda.

## Jawaban Firda soal hitungan gaji (10 Des 2026) - BELUM dibangun

Dicatat apa adanya; yang bertanda (?) masih perlu pertanyaan susulan.

1. Pengali prorata = (hari kerja sebulan - hari tidak dibayar) / hari kerja sebulan: **sudah betul**.
2. Yang mengurangi pengali: **alpa ya, izin ya, cuti tidak, sakit tidak selama belum 6x** (?: 6x per bulan
   atau per tahun; mulai yang ke-6 saja atau semuanya).
3. Tipe Harian: gaji pokok **dipotong dengan aturan yang sama seperti no. 2** (jadi izin ikut memotong
   gaji pokok di kedua tipe - sekarang aplikasi hanya memotong alpa).
4. Tipe Harian: dinas luar **ikut dihitung** untuk uang makan & transport (sudah begitu).
5. Yang ikut kehadiran **hanya uang makan dan transport** (sudah begitu).
6. Tarif lembur: ada yang dibagi dari gaji, ada yang **sudah ditetapkan per orang sejak awal**
   (?: pembagi yang dipakai untuk yang "dibagi").
7. Uang lembur Minggu biasanya **masuk ke gaji pokok**: masuk hari Minggu membuat pengali gaji pokok
   jadi 1,1 / 1,2 / 1,3; beberapa orang dipisah jadi baris sendiri (?: cara menghitung tambahannya).
8. Uang rajin: **otomatis** (?: nominal per orang dan syaratnya).

Tambahan:
- Izin setengah hari: ada yang dikompensasi dan dianggap masuk (masih aktif kerja / WA), ada yang
  dipotong (tidak mau diganggu) -> perlu pilihan per izin.
- Beberapa orang punya **batas pengali gaji pokok maksimal 1,3** (sudah termasuk uang hari Minggu dan
  lembur), sesuai kesepakatan; diminta otomatis.

## Jawaban susulan Firda (10 Des 2026)

1. Sakit: jatah **6 hari setahun**; hari ke-7 dst. dipotong. -> DIBANGUN (`sakitDipotong`, `JATAH_SAKIT_SETAHUN`).
   Sakit tahun berjalan dijumlah dari `payrollBulananItems.sakit` bulan-bulan sebelumnya tahun yang sama
   (bulan yang tidak punya payroll di aplikasi tidak terhitung).
2. Izin memotong gaji pokok **semua staf**. -> DIBANGUN (`hariTidakDibayar` = alpa + izin + sakit lewat
   jatah; dipakai potongan dan pengali prorata). Kolom tetap bernama `potonganAlpa` (rules tidak berubah),
   labelnya di layar/slip "Potongan tidak masuk".
3. Izin setengah hari: **Firda yang menentukan** dipotong atau dianggap masuk. Sementara: Firda mengoreksi
   angka potongan di formulir Isi. Belum ada pilihan per izin.
4. Pengali gaji pokok (termasuk hari Minggu dan lembur):
   `total masuk kerja / total hari kerja kalender + (total jam lembur / 8) / 26`. BELUM dibangun -
   belum jelas berlaku untuk siapa dan bagaimana hubungannya dengan tarif lembur per jam.
5. Uang Minggu terpisah hanya untuk **Ichsan**, satuannya ditentukan Ko Fred. BELUM dibangun.
6. Batas pengali 1,3: kelebihannya **hangus**. BELUM dibangun (bergantung no. 4).
7. Tarif lembur: Firda yang mengisi. -> sudah ada (`gajiBulanan.tarifLemburTetap`).
8. Uang rajin: nominal **beda per orang**, mau otomatis. Cuti tetap dapat -> DIBANGUN (penanda layak).
   Telat masih dipastikan Firda (sementara tetap menggugurkan). Alpa, izin, sakit, masuk setengah hari
   menggugurkan. Pengisian otomatis BELUM dibangun (uang kerajinan di rules hanya boleh diubah Owner).

**Ralat Firda (10 Des 2026):** yang tidak dipotong hanya sakit yang **melampirkan surat sakit**
(`leaveRequests.lampiranUrl` terisi). Sakit tanpa surat langsung dipotong dan **tidak memakai** jatah 6 hari.
-> DIBANGUN: `BarisRekap.sakitTanpaSurat`, baris payroll `sakitTanpaSurat`/`sakitBersurat`; jatah setahun
dijumlah dari `sakitBersurat` (payroll lama tanpa kolom itu dianggap bersurat semua).

## Cara hitung per tunjangan per orang (10 Des 2026, menggantikan "tipe hitung per karyawan")

Firda: satu orang bisa campur (mis. Rizky: uang makan ikut gaji pokok, uang luar kota per hari), dan di
daftar jenis semua tunjangan sudah disetel "per bulan". Jadi pilihannya dipindah ke
`gajiBulanan.caraTunjangan[jenisId]` = `BULAN` | `HARI` | `PRORATA` (`caraTunjangan()` di
`lib/payroll-bulanan.ts`). Bawaan bila belum dipilih: satuan jenisnya; catatan lama ber-`tipeHitung: PRORATA`
tetap terbaca prorata untuk jenis per hari. Catatan gaji baru tidak lagi menulis `tipeHitung`.
`HARI` selalu berarti x hari masuk kerja (hadir + dinas luar) - belum ada hitungan "hari luar kota".

**Jawaban Firda berikutnya (10 Des 2026), semua DIBANGUN:**
- Uang luar kota = per hari x hari izin **Dinas luar yang disetujui** di aplikasi -> cara `HARI_DINAS`
  (`hariDinasLuar()`, dihitung dari `leaveRequests` jenis `DINAS_LUAR`, semua hari kalender dalam periode).
- Uang makan lembur = per hari yang lemburnya disetujui; hanya Ichsan -> cara `HARI_LEMBUR`
  (jumlah tanggal di `petaLemburDisetujui`), dipilih per orang.
- Uang rajin di daftar Tunjangan dikosongkan dulu oleh Firda sampai uang rajin otomatis dibuat.
- Uang kerajinan dipengaruhi **kehadiran, bukan keterlambatan** -> telat tidak lagi menggugurkan
  (`periksaUangRajin`: hanya alpa, izin, sakit).

## Pengali gaji pokok, batas, uang Minggu, uang rajin otomatis (jawaban Firda, 10 Des 2026)

1. Rumus pengali hanya untuk **orang tertentu** -> `gajiBulanan.pakaiPengali` (centang per orang).
   `pengaliGajiPokok()`: (hari kerja sebulan - hari tidak dibayar + masuk Minggu/libur disetujui) / hari kerja
   sebulan + (jam lembur / 8) / 26. Cuti, dinas luar, sakit yang tidak dipotong = masuk. Pembagi lembur selalu 26.
2. Lembur: ada yang masuk pengali, ada yang dipisah -> `lemburMasukPengali` per orang (masuk pengali = lembur
   per jam nol).
3. Batas -> `batasPengali` per orang, kelebihannya hangus. Kata Firda batas 1,3: Agus, Heri, Joko, Zapar, Donny,
   Wisnu, Wildan. Yusuf: selalu 1 x gaji pokok (batas 1, lembur masuk pengali). Firda yang mengisi.
   Batas HANYA membatasi pengali; lembur yang dibayar terpisah per jam tidak ikut dibatasi (keputusan Claude).
4. Pengali > 1: kelebihannya jadi baris penerimaan `ID_BARIS_PENGALI` di `tunjangan[]` (gaji pokok tetap angka
   kontrak, rules tidak berubah). Pengali < 1: jadi potongan tidak masuk = (1 - pengali) x gaji pokok.
5. Uang Minggu yang dipisah (Ichsan) -> cara tunjangan `HARI_MINGGU` (x `masukLiburDisetujui`).
6. Uang rajin otomatis, nominal per orang diisi Firda -> cara tunjangan `RAJIN` (penuh bila layak, nol bila tidak).
   Isian "Uang kerajinan" milik Owner di payroll tetap ada; jangan diisi dua-duanya.
7. Izin setengah hari: potong 1/2 hari dan menggugurkan uang rajin. BELUM dibangun - perlu kolom baru di
   baris payroll yang boleh diubah Finance, berarti rules ikut berubah. Sementara: koreksi manual potongan.
8. Hari dinas luar untuk uang luar kota: hari Minggu ikut dihitung (sudah begitu).

**Izin setengah hari - DIBANGUN (10 Des 2026, rules v16):** kolom manual `izinSetengahHari` di baris payroll
(formulir Isi, Finance/Owner). Dipakai saat Hitung ulang: `hariTidakDibayar` + 0,5 per kejadian dan uang rajin
gugur. `izinSetengahDihitung` = angka yang sudah masuk hitungan; kalau beda, `peringatanItem` meminta Hitung ulang.

## Jawaban Firda atas 22 pertanyaan detail (10 Des 2026)

Sudah sesuai aplikasi, tidak ada perubahan:
1. Pengali (25 + 2) / 25 = 1,08: **betul**, pembagi hari kerja bulan itu (bukan 26).
2. Masuk Minggu mengganti hari alpa ((25 - 4 + 1) / 25): **betul**.
3. Lembur 7 orang (Agus, Heri, Joko, Zapar, Donny, Wisnu, Wildan) **semua masuk pengali**. Data: centang
   `lemburMasukPengali` per orang (diisi Firda).
4. Lembur yang dibayar terpisah **tidak** kena batas 1,3.
5. Masuk Minggu/libur hanya dari pengajuan "Masuk hari libur" yang disetujui + absen: **setuju**.
6. Libur nasional = hari Minggu: **betul**.
8. Yusuf: alpa/izin tetap memotong gaji pokok, hanya tambahannya yang tidak: **betul**.
9. Uang makan/transport maksimal 1 walau pengali > 1: **betul**.
10. Jatah sakit per tahun kalender: **betul**.
13. Sakit setengah hari = izin setengah hari; kalau masih bisa membantu (TF, kerjaan) dianggap masuk. Firda yang
    memutuskan lewat isian izin setengah hari (sudah ada).
16. Sakit walaupun bersurat menggugurkan uang rajin: **betul**.
20. Ichsan masuk Minggu dapat uang Minggu + transport + makan: hari masuk libur disetujui sudah dihitung hadir.
21. Sabtu hari kerja: **betul**.

Perlu dibangun:
7. Masuk Minggu/libur: penuh sehari = 1 hari; lewat 17.00 = lembur (pengajuan lembur biasa). **Tidak penuh =
   gaji pokok / hari kerja / 8 x jam kerja** (contoh Firda "08.00-10.00 = 4 jam" - jamnya perlu dipastikan).
11. Sakit sebelum aplikasi: tidak perlu diinput, "di-refresh Januari" (tertulis 2026, kemungkinan maksudnya 2027).
12. Surat sakit susulan: karyawan boleh menambah lampiran **maksimal H+3 setelah tanggal masuk kembali**, dan Firda
    boleh mencentang "surat sudah diterima". Perlu ubah rules `leaveRequests`.
14. Izin setengah hari = **pulang lebih dari 2 jam sebelum jam pulang** atau **datang telat lebih dari 2 jam**.
    Tampilkan daftar kejadiannya di samping isian.
15. Lupa absen pulang atau masuk **tanpa lapor = alpa**. Sekarang hari tanpa absen pulang dihitung hadir (dibayar).
    Kalau lapor, Firda mengoreksi jam absennya. Firda bertanya maksud "istirahat tidak ditutup" (dijelaskan).
17. Firda tidak melihat isian "Uang kerajinan" karena hanya untuk Owner.
18. Tarif lembur bila tidak ditetapkan per orang: **gaji pokok / 26 / 8 per jam** (bukan upah sehari / 6).
19. Uang makan lembur Ichsan: hanya untuk hari yang lemburnya **lewat 22.00** (`overtimeRequests.jamSelesai`).
22. Masuk/keluar di tengah bulan: gaji pokok **proporsional** hari kerja yang dijalani. Perlu kolom tanggal keluar
    di data karyawan (belum ada); sekarang hari sebelum `joinDate` tidak dihitung alpa, jadi tetap dibayar penuh.

## Pertanyaan susulan ke Firda (10 Des 2026) - SUDAH DIJAWAB

Dikirim lewat Bang Syam. Sebelum dijawab, no. 7 dan 15 di atas BELUM dibangun.

1. Masuk Minggu tidak penuh: "08.00-10.00 = 4 jam" padahal 2 jam. Dibayar sesuai jam kerja, atau ada minimal
   (mis. 4 jam)?
2. Jatah sakit "refresh Januari 2026": maksudnya Januari 2027 (sakit 2026 tidak perlu diinput)?
3. Lupa absen pulang tanpa lapor = alpa (lapor -> Firda isi jam pulang di Absensi kantor): mulai gaji Desember
   (27 Nov-26 Des) atau mulai gaji Januari?
4. Istirahat tidak ditutup (absen istirahat tanpa selesai istirahat): sekarang hanya ditandai, tidak memotong gaji.
   Biarkan atau diperlakukan lain?
5. Isian "Uang kerajinan" khusus Owner disembunyikan supaya tidak dobel dengan uang rajin otomatis? (perlu
   konfirmasi Ko Freddy juga)
6. Surat sakit susulan H+3 setelah masuk kembali (sakit 10-11, masuk 12, paling lambat 15)? Lewat batas =
   sakit tanpa surat (dipotong)?
7. Kolom baru "Tanggal keluar" di Data Karyawan untuk gaji proporsional, diisi Firda?

**Jawaban Firda (10 Des 2026), semua DIBANGUN (rules v20):**
1. Masuk Minggu dibayar sesuai jam kerja (2 jam = 2/8 hari), tanpa minimal.
2. Jatah sakit mulai bersih Januari 2027. Sakit Desember 2026 yang perlu disesuaikan: koreksi manual potongan di
   formulir Isi (tidak ada perubahan kode).
3. Lupa absen pulang = alpa mulai gaji Desember 2026.
4. Istirahat tidak ditutup: dibiarkan (staf umumnya tidak absen istirahat).
5. Isian Uang kerajinan Owner disembunyikan: setuju.
6. Surat sakit H+3 setelah masuk kembali (sakit 10-11 -> batas 15); lewat batas tanpa surat = dipotong.
7. Tanggal keluar diisi Firda.
Ikut dibangun dari jawaban sebelumnya: no. 14 (calon izin setengah hari), 18 (tarif lembur gaji/26/8), 19 (uang makan
lembur lewat 22.00), 22 (gaji proporsional masuk/keluar tengah bulan).
