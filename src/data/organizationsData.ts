import { Organization, KorwilInfo } from '../types/index.ts';

export const ANSOR_LOGO_PATH = '/assets/aistudio/logo_ansor_2131b13f.png';
export const ROOT_ORG_ID = 'pc-kota-pasuruan';

export const DEFAULT_WILAYAH_LIST: KorwilInfo[] = [
  {
    id: 'kec-bugul-kidul',
    name: 'Bugul Kidul',
    color: '#10b981',
    description: 'Kecamatan Bugul Kidul (6 Kelurahan / Pimpinan Ranting)',
    coordinatorName: 'PAC GP ANSOR Bugul Kidul',
    phone: '0812-3456-1001',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'kec-gadingrejo',
    name: 'Gadingrejo',
    color: '#0d9488',
    description: 'Kecamatan Gadingrejo (8 Kelurahan / Pimpinan Ranting)',
    coordinatorName: 'PAC GP ANSOR Gadingrejo',
    phone: '0812-3456-1002',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'kec-panggungrejo',
    name: 'Panggungrejo',
    color: '#f59e0b',
    description: 'Kecamatan Panggungrejo (13 Kelurahan / Pimpinan Ranting)',
    coordinatorName: 'PAC GP ANSOR Panggungrejo',
    phone: '0812-3456-1003',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'kec-purworejo',
    name: 'Purworejo',
    color: '#0284c7',
    description: 'Kecamatan Purworejo (7 Kelurahan / Pimpinan Ranting)',
    coordinatorName: 'PAC GP ANSOR Purworejo',
    phone: '0812-3456-1004',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

// Alias kept for existing Firestore collection compatibility ('korwils')
export const DEFAULT_KORWIL_LIST: KorwilInfo[] = DEFAULT_WILAYAH_LIST;

export interface KelurahanSeed {
  id: string;
  name: string;
  code: string;
  pacId: string;
  kecamatan: string;
  members: number;
  alumni: number;
  programs: number;
  chairman: string;
  secretary: string;
  treasurer: string;
}

const PAC_SEEDS = [
  {
    id: 'pac-bugul-kidul',
    name: 'PAC GP ANSOR Bugul Kidul',
    code: 'PAC-BGK',
    kecamatan: 'Bugul Kidul',
    address: 'Jl. Hang Tuah, Kec. Bugul Kidul, Kota Pasuruan',
    email: 'pac.bugulkidul@ansorkotapasuruan.or.id',
    phone: '0812-3456-1001',
    chairman: 'Ahmad Fauzi',
    secretary: 'M. Zainul Arifin',
    treasurer: 'Abdul Hamid',
    memberCount: 148,
    alumniCount: 42,
    programCount: 6,
  },
  {
    id: 'pac-gadingrejo',
    name: 'PAC GP ANSOR Gadingrejo',
    code: 'PAC-GDR',
    kecamatan: 'Gadingrejo',
    address: 'Jl. Soekarno Hatta, Kec. Gadingrejo, Kota Pasuruan',
    email: 'pac.gadingrejo@ansorkotapasuruan.or.id',
    phone: '0812-3456-1002',
    chairman: 'M. Yusuf Al-Ayubi',
    secretary: 'Hendra Wijaya',
    treasurer: 'Syaiful Anam',
    memberCount: 196,
    alumniCount: 58,
    programCount: 7,
  },
  {
    id: 'pac-panggungrejo',
    name: 'PAC GP ANSOR Panggungrejo',
    code: 'PAC-PGR',
    kecamatan: 'Panggungrejo',
    address: 'Jl. Pahlawan, Kec. Panggungrejo, Kota Pasuruan',
    email: 'pac.panggungrejo@ansorkotapasuruan.or.id',
    phone: '0812-3456-1003',
    chairman: 'M. Ridwan Maulana',
    secretary: 'Bagus Prakoso',
    treasurer: 'Nurul Huda',
    memberCount: 285,
    alumniCount: 84,
    programCount: 9,
  },
  {
    id: 'pac-purworejo',
    name: 'PAC GP ANSOR Purworejo',
    code: 'PAC-PRW',
    kecamatan: 'Purworejo',
    address: 'Jl. Panglima Sudirman, Kec. Purworejo, Kota Pasuruan',
    email: 'pac.purworejo@ansorkotapasuruan.or.id',
    phone: '0812-3456-1004',
    chairman: 'Choirul Anam',
    secretary: 'Lukman Hakim',
    treasurer: 'Fathur Rozi',
    memberCount: 175,
    alumniCount: 49,
    programCount: 6,
  },
];

// Official 34 Kelurahan Kota Pasuruan mapped to their exact 4 Kecamatan
export const KOTA_PASURUAN_KELURAHAN: KelurahanSeed[] = [
  // 1. Kecamatan Bugul Kidul (6 Kelurahan)
  { id: 'pr-bakalan', name: 'Bakalan', code: 'PR-BKL', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 22, alumni: 6, programs: 2, chairman: 'Samsul Arifin', secretary: 'M. Rois', treasurer: 'Khoirul Huda' },
  { id: 'pr-blandongan', name: 'Blandongan', code: 'PR-BLD', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 25, alumni: 8, programs: 2, chairman: 'M. Sholeh', secretary: 'Hasan Basri', treasurer: 'Fajar Shodiq' },
  { id: 'pr-bugul-kidul', name: 'Bugul Kidul', code: 'PR-BGK', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 31, alumni: 10, programs: 3, chairman: 'M. Nur Salim', secretary: 'Ahmad Mujib', treasurer: 'Rizal Effendi' },
  { id: 'pr-kepel', name: 'Kepel', code: 'PR-KPL', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 24, alumni: 6, programs: 2, chairman: 'Abdullah Umar', secretary: 'Saiful Bahri', treasurer: 'M. Ilyas' },
  { id: 'pr-krampyangan', name: 'Krampyangan', code: 'PR-KRM', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 26, alumni: 7, programs: 2, chairman: 'Imam Syafi’i', secretary: 'Dedi Kurniawan', treasurer: 'Nasrullah' },
  { id: 'pr-tapaan', name: 'Tapaan', code: 'PR-TPN', pacId: 'pac-bugul-kidul', kecamatan: 'Bugul Kidul', members: 20, alumni: 5, programs: 2, chairman: 'M. Taufiq', secretary: 'Adi Putra', treasurer: 'Mokhamad Ali' },

  // 2. Kecamatan Gadingrejo (8 Kelurahan)
  { id: 'pr-bukir', name: 'Bukir', code: 'PR-BKR', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 27, alumni: 8, programs: 2, chairman: 'Hafidzullah', secretary: 'M. Khusaini', treasurer: 'M. Ridho' },
  { id: 'pr-gadingrejo', name: 'Gadingrejo', code: 'PR-GDR', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 32, alumni: 10, programs: 3, chairman: 'Syamsuddin', secretary: 'M. Farhan', treasurer: 'Ilham Akbar' },
  { id: 'pr-gentong', name: 'Gentong', code: 'PR-GNT', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 22, alumni: 6, programs: 2, chairman: 'Abdul Aziz', secretary: 'Rochman Hadi', treasurer: 'Agus Salim' },
  { id: 'pr-karangketug', name: 'Karangketug', code: 'PR-KRK', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 24, alumni: 7, programs: 2, chairman: 'M. Nizar', secretary: 'Surya Pratama', treasurer: 'Yusuf Maulana' },
  { id: 'pr-krapyakrejo', name: 'Krapyakrejo', code: 'PR-KPR', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 28, alumni: 9, programs: 2, chairman: 'Ahmad Munir', secretary: 'Wahyu Hidayat', treasurer: 'Zaini Ahmad' },
  { id: 'pr-petahunan', name: 'Petahunan', code: 'PR-PTH', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 21, alumni: 6, programs: 2, chairman: 'Misbahul Munir', secretary: 'M. Arif', treasurer: 'Kholilurrohman' },
  { id: 'pr-randusari', name: 'Randusari', code: 'PR-RND', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 23, alumni: 7, programs: 2, chairman: 'Badrus Sholeh', secretary: 'Slamet Riyadi', treasurer: 'Aminuddin' },
  { id: 'pr-sebani', name: 'Sebani', code: 'PR-SBN', pacId: 'pac-gadingrejo', kecamatan: 'Gadingrejo', members: 19, alumni: 5, programs: 2, chairman: 'M. Khoiron', secretary: 'Mustofa', treasurer: 'M. Fauzan' },

  // 3. Kecamatan Panggungrejo (13 Kelurahan)
  { id: 'pr-bangilan', name: 'Bangilan', code: 'PR-BGL', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 26, alumni: 8, programs: 2, chairman: 'M. Syukron', secretary: 'Firdaus', treasurer: 'Romi Setiawan' },
  { id: 'pr-bugul-lor', name: 'Bugul Lor', code: 'PR-BGLR', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 24, alumni: 7, programs: 2, chairman: 'M. Alwi', secretary: 'Hasanuddin', treasurer: 'Subhan' },
  { id: 'pr-kandangsapi', name: 'Kandangsapi', code: 'PR-KDS', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 22, alumni: 6, programs: 2, chairman: 'Ahmad Muzakki', secretary: 'Anwar Sadat', treasurer: 'Rudianto' },
  { id: 'pr-karanganyar', name: 'Karanganyar', code: 'PR-KRA', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 23, alumni: 7, programs: 2, chairman: 'M. Fatih', secretary: 'M. Haris', treasurer: 'Ubaidillah' },
  { id: 'pr-kebonsari', name: 'Kebonsari', code: 'PR-KBS', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 29, alumni: 9, programs: 3, chairman: 'M. Fahmi', secretary: 'Rizky Pratama', treasurer: 'M. Hanafi' },
  { id: 'pr-mandaranrejo', name: 'Mandaranrejo', code: 'PR-MDR', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 21, alumni: 6, programs: 2, chairman: 'Sulaiman', secretary: 'M. Rizal', treasurer: 'Abdurrahman' },
  { id: 'pr-mayangan', name: 'Mayangan', code: 'PR-MYG', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 25, alumni: 8, programs: 2, chairman: 'M. Ashari', secretary: 'Dimas Prayoga', treasurer: 'Kamiluddin' },
  { id: 'pr-ngemplakrejo', name: 'Ngemplakrejo', code: 'PR-NGP', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 20, alumni: 5, programs: 2, chairman: 'M. Nasir', secretary: 'Toni Wijaya', treasurer: 'Ahmad Rosyid' },
  { id: 'pr-panggungrejo', name: 'Panggungrejo', code: 'PR-PGR', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 27, alumni: 8, programs: 3, chairman: 'Ahmad Luthfi', secretary: 'Iqbal Maulana', treasurer: 'Syaifullah' },
  { id: 'pr-pekuncen', name: 'Pekuncen', code: 'PR-PKC', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 18, alumni: 5, programs: 2, chairman: 'M. Zaki', secretary: 'Feri Irawan', treasurer: 'Masrukin' },
  { id: 'pr-petamanan', name: 'Petamanan', code: 'PR-PTM', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 17, alumni: 5, programs: 2, chairman: 'M. Khoiruddin', secretary: 'Adi Santoso', treasurer: 'Hasyim' },
  { id: 'pr-tambaan', name: 'Tambaan', code: 'PR-TMB', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 16, alumni: 5, programs: 2, chairman: 'M. Mansur', secretary: 'Yudianto', treasurer: 'Ali Imron' },
  { id: 'pr-trajeng', name: 'Trajeng', code: 'PR-TRJ', pacId: 'pac-panggungrejo', kecamatan: 'Panggungrejo', members: 17, alumni: 5, programs: 2, chairman: 'Ahmad Mukhlis', secretary: 'Eko Prasetyo', treasurer: 'M. Saifuddin' },

  // 4. Kecamatan Purworejo (7 Kelurahan)
  { id: 'pr-kebonagung', name: 'Kebonagung', code: 'PR-KBA', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 28, alumni: 8, programs: 2, chairman: 'M. Fuad', secretary: 'Yusuf Habibi', treasurer: 'Hendra Kusuma' },
  { id: 'pr-pohjentrek', name: 'Pohjentrek', code: 'PR-PHJ', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 24, alumni: 7, programs: 2, chairman: 'M. Ihsan', secretary: 'Ahmad Rofiq', treasurer: 'Wahyu Saputra' },
  { id: 'pr-purutrejo', name: 'Purutrejo', code: 'PR-PRT', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 27, alumni: 8, programs: 3, chairman: 'Ahmad Yani', secretary: 'M. Syihabuddin', treasurer: 'Rizqi Mubarak' },
  { id: 'pr-purworejo', name: 'Purworejo', code: 'PR-PRW', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 26, alumni: 7, programs: 2, chairman: 'M. Najib', secretary: 'Arifin Ilham', treasurer: 'M. Qosim' },
  { id: 'pr-sekargadung', name: 'Sekargadung', code: 'PR-SKG', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 25, alumni: 7, programs: 2, chairman: 'M. Hasim', secretary: 'Nurul Yaqin', treasurer: 'Budi Santoso' },
  { id: 'pr-tembokrejo', name: 'Tembokrejo', code: 'PR-TMR', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 23, alumni: 6, programs: 2, chairman: 'Ahmad Baidowi', secretary: 'M. Irfan', treasurer: 'Sholehuddin' },
  { id: 'pr-wirogunan', name: 'Wirogunan', code: 'PR-WRG', pacId: 'pac-purworejo', kecamatan: 'Purworejo', members: 22, alumni: 6, programs: 2, chairman: 'M. Ghufron', secretary: 'Fathurrahman', treasurer: 'Hadi Prayitno' },
];

export const INITIAL_ORGANIZATIONS: Organization[] = [
  {
    id: 'pc-kota-pasuruan',
    name: 'PC GP ANSOR Kota Pasuruan',
    code: 'PC-PAS',
    type: 'PC',
    region: 'Kota Pasuruan',
    cityKabupaten: 'Kota Pasuruan',
    address: 'Jl. Wahid Hasyim No. 12, Kota Pasuruan, Jawa Timur 67115',
    email: 'pcipnuippnukotapasuruan@gmail.com',
    phone: '0812-3456-0001',
    chairman: 'H. Muhammad Ali Musthofa',
    secretary: 'Ahmad Rizal Al-Faruq',
    treasurer: 'M. Khoirul Anam',
    period: '2024-2028',
    status: 'active',
    logoUrl: ANSOR_LOGO_PATH,
    memberCount: 804,
    alumniCount: 233,
    programCount: 28,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  ...PAC_SEEDS.map((pac) => ({
    id: pac.id,
    name: pac.name,
    code: pac.code,
    type: 'PAC' as const,
    parentOrgId: 'pc-kota-pasuruan',
    region: pac.kecamatan,
    cityKabupaten: `Kec. ${pac.kecamatan}, Kota Pasuruan`,
    address: pac.address,
    email: pac.email,
    phone: pac.phone,
    chairman: pac.chairman,
    secretary: pac.secretary,
    treasurer: pac.treasurer,
    period: '2024-2026',
    status: 'active' as const,
    logoUrl: ANSOR_LOGO_PATH,
    memberCount: pac.memberCount,
    alumniCount: pac.alumniCount,
    programCount: pac.programCount,
    updatedAt: '2026-01-01T00:00:00.000Z',
  })),
  ...KOTA_PASURUAN_KELURAHAN.map((kel) => ({
    id: kel.id,
    name: `PR GP ANSOR ${kel.name}`,
    code: kel.code,
    type: 'PR' as const,
    parentOrgId: kel.pacId,
    region: kel.kecamatan,
    cityKabupaten: `Kel. ${kel.name}, Kec. ${kel.kecamatan}, Kota Pasuruan`,
    address: `Sekretariat Ranting Kel. ${kel.name}, Kec. ${kel.kecamatan}, Kota Pasuruan`,
    email: `${kel.id}@ansorkotapasuruan.or.id`,
    phone: '0812-3456-7000',
    chairman: kel.chairman,
    secretary: kel.secretary,
    treasurer: kel.treasurer,
    period: '2024-2026',
    status: 'active' as const,
    logoUrl: ANSOR_LOGO_PATH,
    memberCount: kel.members,
    alumniCount: kel.alumni,
    programCount: kel.programs,
    updatedAt: '2026-01-01T00:00:00.000Z',
  })),
];

export const LETTER_INDEX_STANDARDS = [
  { code: 'A', label: 'A - Organisasi & SK Kepengurusan', description: 'Instruksi, SK PAC/PR, dan tata kelola organisasi GP Ansor' },
  { code: 'B', label: 'B - Kaderisasi & Banser', description: 'Surat PKD, PKL, Diklatsar Banser, Susbalan, dan pengaderan' },
  { code: 'C', label: 'C - MDS Rijalul Ansor', description: 'Jadwal majelis dzikir, shalawat, kajian Aswaja, dan dakwah' },
  { code: 'D', label: 'D - Pengembangan Organisasi & Ranting', description: 'Pembentukan, akreditasi, dan revitalisasi PAC & Pimpinan Ranting' },
  { code: 'E', label: 'E - Administrasi & Kesekretariatan', description: 'Pengelolaan kantor sekretariat, KTA, dan arsip pimpinan' },
  { code: 'F', label: 'F - Keuangan & Sorban/Koperasi', description: 'Laporan kas, iuran anggota, dan kemandirian ekonomi kader' },
  { code: 'G', label: 'G - Hubungan Eksternal & Forkopimda', description: 'Sinergi Pemkot Pasuruan, PCNU, Banom NU, dan mitra strategis' },
  { code: 'H', label: 'H - Kegiatan & Harlah GP Ansor', description: 'Pelaksanaan event, Apel Banser, bakti sosial, dan hari besar' },
  { code: 'I', label: 'I - Rekomendasi & Pengesahan', description: 'Surat rekomendasi kader, Banser, maupun pengesahan PAC/PR' },
  { code: 'J', label: 'J - Undangan Resmi', description: 'Undangan rapat pleno, Konferancab, Rapat Anggota, dan majelis' },
  { code: 'K', label: 'K - Permohonan & Audiensi', description: 'Permohonan pemateri, personel Banser, narasumber, dan audiensi' },
  { code: 'L', label: 'L - Laporan & LPJ', description: 'Laporan pertanggungjawaban program kerja dan laporan tahunan' },
];

export const ANSOR_DEPARTMENTS = [
  'BPH (Pengurus Harian)',
  'MDS Rijalul Ansor',
  'Satkorcab / Satkoryon Banser',
  'Bagana (Banser Tanggap Bencana)',
  'LBH Ansor Kota Pasuruan',
  'Departemen Kaderisasi',
  'Bidang Organisasi & Keanggotaan',
  'Bidang Ekonomi & Kemandirian Kader',
  'Bidang Media & Cyber Ansor',
  'Lembaga Pengembangan SDM & Profesi',
];

export const TALENT_DOMAINS = [
  'Teknologi & IT / Cyber Ansor',
  'Desain, Fotografi & Media Dakwah',
  'Pendidikan & Pengajaran Pesantren',
  'Dakwah & Majelis Rijalul Ansor',
  'Manajemen Organisasi & Kebijakan Publik',
  'Kewirausahaan & Ekonomi Kreatif / UMKM',
  'Hukum & Advokasi (LBH Ansor)',
  'Keuangan, Akuntansi & Perbankan Syariah',
  'Komunikasi, Jurnalistik & Hubungan Masyarakat',
  'Pertanian, Kelautan & Agroindustri',
  'Kesehatan & Tanggap Bencana (Bagana)',
  'Logistik, Industri & Manufaktur',
  'Penulisan Ilmiah & Riset Sosial',
  'Kepelatihan & Instruktur Kaderisasi',
  'Koperasi & Pemberdayaan Masyarakat',
  'Seni Budaya & Tradisi Ahlussunnah wal Jamaah',
];

export const MEMBER_CATEGORY_OPTIONS = ['Ansor', 'Banser', 'Ansor & Banser'] as const;

export const BANSER_SATUAN_OPTIONS = [
  'Reguler (Barisan Serbaguna)',
  'BAGANA (Tanggap Bencana)',
  'BALAKAR (Penanggulangan Kebakaran)',
  'BASADA (Banser Husada / Kesehatan)',
  'BALANTAS (Banser Lalu Lintas)',
  'PROVOST Banser',
  'DENSUS 99 Asmaul Husna',
  'BARITIM (Banser Maritim)',
  'BANSER PROTOKOLER',
  'BANSER CYBER',
] as const;

export const BANSER_RANK_OPTIONS = [
  'Anggota Banser',
  'Komandan Regu (Danru)',
  'Komandan Peleton (Danton)',
  'Komandan Kompi (Danki)',
  'Kasatkorkel (Komandan Ranting)',
  'Wakil Kasatkoryon',
  'Kasatkoryon (Komandan Kecamatan)',
  'Staf / Asisten Satkorcab',
  'Wakil Kasatkorcab',
  'Kasatkorcab (Komandan Cabang)',
  'Provost / Penegak Disiplin',
  'Instruktur / Pelatih Banser',
] as const;

export const BANSER_UNIT_LEVELS = [
  'Satkorcab (PC)',
  'Satkoryon (PAC)',
  'Satkorkel (Ranting)',
] as const;

export const BANSER_SPECIAL_TRAININGS = [
  'Diklatsar Banser',
  'Diklatsus BAGANA (Kebencanaan)',
  'Diklatsus BALANTAS (Lalu Lintas)',
  'Diklatsus BALAKAR (Damkar)',
  'Diklatsus BASADA (Kesehatan)',
  'Diklatsus PROVOST',
  'Diklatsus DENSUS 99',
  'Diklatsus Protokoler',
  'Susbalan (Kursus Banser Lanjutan)',
  'Suspelat (Kursus Pelatih)',
] as const;

export const BLOOD_TYPE_OPTIONS = ['A', 'B', 'AB', 'O', 'Tidak Diketahui'] as const;

export const UNIFORM_SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;

export const BANSER_READINESS_STATUSES = ['Aktif Siaga', 'Cadangan', 'Instruktur'] as const;
