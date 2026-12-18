export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN_PC'
  | 'PENGURUS_PC'
  | 'ADMIN_PAC'
  | 'PENGURUS_PAC'
  | 'ADMIN_PR'
  | 'PENGURUS_PR'
  | 'ALUMNI'
  | 'VIEWER'
  | 'GUEST';

export type UserStatus = 'active' | 'approved' | 'pending_approval' | 'rejected' | 'suspended';

export type OrgType = 'PC' | 'PAC' | 'PR';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  organizationId: string;
  organizationName: string;
  organizationLevel: OrgType;
  status: UserStatus;
  phone?: string;
  department?: string;
  requestedOrgId?: string;
  requestedOrgName?: string;
  requestedRole?: UserRole;
  requestedNote?: string;
  requestedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  branchAccountId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KorwilInfo {
  id: string; // e.g. 'kec-bugul-kidul'
  name: string; // e.g. 'Bugul Kidul'
  description?: string;
  color?: string;
  coordinatorName?: string;
  phone?: string;
  updatedAt?: string;
}

export interface Organization {
  id: string; // e.g. 'pc-kota-pasuruan', 'pac-bugul-kidul', 'pr-bakalan'
  name: string; // e.g. 'PAC GP ANSOR Bugul Kidul' or 'PR GP ANSOR Bakalan'
  code: string; // e.g. 'PC-PAS', 'PAC-BGK', 'PR-BKL'
  type: OrgType;
  parentOrgId?: string; // 'pc-kota-pasuruan' for PAC, 'pac-<kecamatan>' for PR
  region: string; // Kecamatan name ('Kota Pasuruan', 'Bugul Kidul', 'Gadingrejo', 'Panggungrejo', 'Purworejo')
  cityKabupaten: string; // e.g. 'Kota Pasuruan' or 'Kec. Bugul Kidul, Kota Pasuruan'
  address: string;
  email: string;
  phone: string;
  chairman: string;
  secretary: string;
  treasurer: string;
  period: string; // e.g. '2024-2028'
  status: 'active' | 'inactive';
  logoUrl?: string;
  memberCount: number;
  alumniCount: number;
  programCount: number;
  updatedAt: string;
}

export type CadreLevel =
  | 'PKD'
  | 'PKL'
  | 'PKN'
  | 'DIKLATSAR'
  | 'SUSBALAN'
  | 'SUSPELAT'
  | 'Belum Kaderisasi';

export type MemberCategory = 'Ansor' | 'Banser' | 'Ansor & Banser';

export type BanserSatuan =
  | 'Reguler (Barisan Serbaguna)'
  | 'BAGANA (Tanggap Bencana)'
  | 'BALAKAR (Penanggulangan Kebakaran)'
  | 'BASADA (Banser Husada / Kesehatan)'
  | 'BALANTAS (Banser Lalu Lintas)'
  | 'PROVOST Banser'
  | 'DENSUS 99 Asmaul Husna'
  | 'BARITIM (Banser Maritim)'
  | 'BANSER PROTOKOLER'
  | 'BANSER CYBER';

export type BanserUnitLevel = 'Satkorcab (PC)' | 'Satkoryon (PAC)' | 'Satkorkel (Ranting)';
export type BanserReadinessStatus = 'Aktif Siaga' | 'Cadangan' | 'Instruktur';
export type BloodType = 'A' | 'B' | 'AB' | 'O' | 'Tidak Diketahui';
export type UniformSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';

export interface Member {
  id: string;
  memberNo: string; // KTA GP Ansor
  memberCategory?: MemberCategory;
  banserNba?: string; // Nomor Baku Anggota Banser
  banserSatuan?: BanserSatuan | string;
  banserRank?: string; // Jabatan Komando Banser (Kasatkorcab, Kasatkoryon, Danton, Anggota, dll.)
  banserUnitLevel?: BanserUnitLevel;
  banserSpecialTraining?: string; // Susbalan, Suspelat, Diklatsus Bagana/Balantas/Provost, dll.
  bloodType?: BloodType;
  uniformSize?: UniformSize;
  banserStatus?: BanserReadinessStatus;
  nikMasked?: string;
  fullName: string;
  birthPlace: string;
  birthDate: string;
  gender: 'Laki-laki' | 'Perempuan';
  address: string;
  cityKabupaten: string;
  district: string; // Kecamatan / Kelurahan
  whatsapp: string;
  email: string;
  education: string;
  schoolCampus: string;
  roleTitle: string; // Jabatan e.g. 'Ketua', 'Kasatkorcab Banser', 'Ketua MDS Rijalul Ansor'
  department: string;
  cadreLevel: CadreLevel;
  cadreHistory: string;
  period: string;
  status: 'active' | 'mutated' | 'alumni' | 'inactive';
  photoUrl?: string;
  organizationId: string;
  organizationName: string;
  organizationLevel: OrgType;
  joinedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Alumni {
  id: string;
  fullName: string;
  photoUrl?: string;
  joinYear: string;
  servicePeriod: string;
  lastRoleTitle: string;
  organizationId: string;
  organizationName: string;
  cadreHistory: string;
  lastEducation: string;
  currentJob: string;
  institution: string;
  jobTitle: string;
  expertiseArea: string;
  competencies: string;
  whatsapp: string;
  email: string;
  domicile: string;
  status: 'active' | 'inactive';
  willingToContribute: boolean;
  memberIdRef?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProgramStatus =
  | 'planning'
  | 'waiting_approval'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'postponed'
  | 'cancelled';

export interface Program {
  id: string;
  title: string;
  department: string;
  organizationLevel: OrgType;
  organizationId: string;
  organizationName: string;
  executorPcId?: string;
  personInCharge: string;
  purpose: string;
  description: string;
  targetAudience: string;
  startDate: string;
  endDate: string;
  location: string;
  budget: number;
  targetParticipants: number;
  successIndicators: string;
  status: ProgramStatus;
  progressPercentage: number;
  proposalUrl?: string;
  lpjUrl?: string;
  documentation?: string;
  createdAt: string;
  updatedAt: string;
}

export type LetterType = 'masuk' | 'keluar';
export type LetterStatus = 'draft' | 'sent' | 'received' | 'verified' | 'dispositioned' | 'processed' | 'archived';

export interface Letter {
  id: string;
  indexCode: string; // e.g. 'A', 'B', 'J'
  letterNumber: string;
  letterType: LetterType;
  organizationLevel: OrgType;
  originOrgId: string;
  originOrgName: string;
  destinationOrgId: string;
  destinationOrgName: string;
  subject: string;
  activityName?: string;
  issueDate: string;
  activityDate?: string;
  activityTime?: string;
  activityLocation?: string;
  personInCharge?: string;
  signerName: string;
  signerTitle: string;
  attachments?: string;
  fileUrl?: string;
  notes?: string;
  status: LetterStatus;
  confidenceScore?: number;
  extractedByAi?: boolean;
  needsVerificationFields?: string[];
  summary?: string;
  receivedByOrgIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Disposition {
  id: string;
  letterId: string;
  letterNumber: string;
  senderOrgId: string;
  targetUserId?: string;
  targetUserName?: string;
  instructions: string;
  priority: 'normal' | 'penting' | 'segera' | 'rahasia';
  deadline?: string;
  status: 'baru' | 'dibaca' | 'didisposisikan' | 'diproses' | 'selesai';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TalentProfile {
  id: string;
  memberId?: string;
  fullName: string;
  organizationId: string;
  organizationName: string;
  education: string;
  skills: string;
  competencies: string;
  certifications?: string;
  workExperience?: string;
  portfolio?: string;
  careerInterests: string;
  potentialField: string;
  domicile: string;
  contact: string;
  cvUrl?: string;
  availabilityStatus: 'available' | 'placed' | 'studying' | 'employed';
  consentForMatching: boolean;
  distributionStatus:
    | 'terdata'
    | 'siap_direkomendasikan'
    | 'dalam_seleksi'
    | 'direkomendasikan'
    | 'diterima'
    | 'ditempatkan'
    | 'tidak_lolos'
    | 'selesai';
  createdAt: string;
  updatedAt: string;
}

export interface Partner {
  id: string;
  name: string;
  category:
    | 'Pemerintah / Birokrasi'
    | 'BUMN / BUMD'
    | 'Swasta / Korporasi'
    | 'Pesantren / Kampus'
    | 'Lembaga / NGO'
    | 'UMKM';
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Opportunity {
  id: string;
  partnerId: string;
  partnerName: string;
  title: string;
  type: 'job' | 'internship' | 'scholarship' | 'training';
  description: string;
  requirements: string;
  fieldCategory: string;
  location: string;
  deadline: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export type NewsCategory =
  | 'Kegiatan PC'
  | 'Kegiatan PAC/PR'
  | 'Kaderisasi & Banser'
  | 'MDS Rijalul Ansor'
  | 'Opini & Khutbah'
  | 'Pengumuman'
  | 'Dokumentasi';

export interface News {
  id: string;
  title: string;
  category: NewsCategory;
  content: string;
  excerpt: string;
  featuredImageUrl?: string;
  gallery?: string[];
  authorName: string;
  authorOrgId: string;
  authorOrgName: string;
  publishDate: string;
  tags?: string[];
  activityOrigin?: string;
  organizationLevel: OrgType;
  status: 'draft' | 'pending_review' | 'published';
  visibility: 'internal' | 'public';
  likesCount: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientUserId?: string;
  recipientOrgId?: string;
  title: string;
  message: string;
  type: 'letter' | 'program' | 'talent' | 'system' | 'news';
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  organizationId: string;
  details: string;
  timestamp: string;
}

export type BranchAccountStatus = 'approved' | 'pending_branch_approval' | 'rejected';

export interface BranchAccount {
  id: string;
  organizationId: string;
  organizationName: string;
  email: string;
  adminName: string;
  phone?: string;
  role: 'ADMIN_PC' | 'PENGURUS_PC' | 'ADMIN_PAC' | 'PENGURUS_PAC' | 'ADMIN_PR' | 'PENGURUS_PR';
  status: BranchAccountStatus;
  requestedBy: string;
  approvedBy?: string;
  approvalNote?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}
