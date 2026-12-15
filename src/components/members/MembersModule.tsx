import React, { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Users,
  Shield,
  ShieldCheck,
  Search,
  Plus,
  Download,
  Upload,
  Edit3,
  Trash2,
  GraduationCap,
  IdCard,
  X,
  Camera,
} from 'lucide-react';
import {
  Member,
  CadreLevel,
  MemberCategory,
  BanserUnitLevel,
  BanserReadinessStatus,
  BloodType,
  UniformSize,
} from '../../types/index.ts';
import {
  ANSOR_DEPARTMENTS,
  ANSOR_LOGO_PATH,
  BANSER_RANK_OPTIONS,
  BANSER_READINESS_STATUSES,
  BANSER_SATUAN_OPTIONS,
  BANSER_SPECIAL_TRAININGS,
  BANSER_UNIT_LEVELS,
  BLOOD_TYPE_OPTIONS,
  INITIAL_ORGANIZATIONS,
  MEMBER_CATEGORY_OPTIONS,
  ROOT_ORG_ID,
  TALENT_DOMAINS,
  UNIFORM_SIZE_OPTIONS,
} from '../../data/organizationsData.ts';
import {
  createMember,
  updateMember,
  deleteMember,
  convertMemberToAlumni,
} from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';
import {
  computeMemberSummaryStats,
  filterMembersByCriteria,
  getEffectiveMemberCategory,
  isBanserMember,
  isRecordInOrgScope,
} from '../../lib/orgUtils.ts';

interface MembersModuleProps {
  members: Member[];
  onRefresh?: () => void;
}

const CADRE_LEVELS: CadreLevel[] = [
  'PKD',
  'PKL',
  'PKN',
  'DIKLATSAR',
  'SUSBALAN',
  'SUSPELAT',
  'Belum Kaderisasi',
];

function generateBanserNba(): string {
  return `BNS-3575-${Math.floor(1000 + Math.random() * 9000)}`;
}

export const MembersModule: React.FC<MembersModuleProps> = ({ members, onRefresh }) => {
  const { isPcAdmin, activeOrgId, allOrganizations } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<'ALL' | 'Ansor' | 'Banser'>('ALL');
  const [filterBanserSatuan, setFilterBanserSatuan] = useState<string>('all');
  const [filterUnit, setFilterUnit] = useState<string>('all');
  const [filterCadre, setFilterCadre] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [alumniConvertMember, setAlumniConvertMember] = useState<Member | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    memberNo: '',
    memberCategory: 'Ansor' as MemberCategory,
    banserNba: '',
    banserSatuan: BANSER_SATUAN_OPTIONS[0] as string,
    banserRank: BANSER_RANK_OPTIONS[0] as string,
    banserUnitLevel: BANSER_UNIT_LEVELS[1] as BanserUnitLevel,
    banserSpecialTraining: BANSER_SPECIAL_TRAININGS[0] as string,
    bloodType: 'O' as BloodType,
    uniformSize: 'L' as UniformSize,
    banserStatus: 'Aktif Siaga' as BanserReadinessStatus,
    nikMasked: '',
    birthPlace: 'Pasuruan',
    birthDate: '1999-05-12',
    gender: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    address: '',
    cityKabupaten: 'Kota Pasuruan',
    district: 'Panggungrejo',
    whatsapp: '',
    email: '',
    education: 'S1',
    schoolCampus: '',
    roleTitle: 'Anggota',
    department: ANSOR_DEPARTMENTS[0],
    cadreLevel: 'PKD' as CadreLevel,
    cadreHistory: 'PKD GP Ansor Kota Pasuruan',
    period: '2024-2026',
    photoUrl: '',
    organizationId: activeOrgId || ROOT_ORG_ID,
  });

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const [alumniForm, setAlumniForm] = useState({
    currentJob: 'Wiraswasta / Profesional',
    institution: 'Kota Pasuruan',
    jobTitle: 'Pengurus / Praktisi',
    expertiseArea: TALENT_DOMAINS[5],
    competencies: 'Pengabdian Masyarakat & Kepemimpinan',
    willingToContribute: true,
  });

  const scopedMembers = useMemo(
    () => members.filter((m) => isRecordInOrgScope(m.organizationId, activeOrgId, orgsSource)),
    [members, activeOrgId, orgsSource]
  );

  const stats = useMemo(() => computeMemberSummaryStats(scopedMembers), [scopedMembers]);

  const filteredMembers = useMemo(
    () =>
      filterMembersByCriteria(members, {
        activeOrgId,
        organizations: orgsSource,
        isPcAdmin,
        rootOrgId: ROOT_ORG_ID,
        filterUnit,
        filterCategory,
        filterBanserSatuan,
        filterCadre,
        filterStatus,
        searchTerm,
      }),
    [
      members,
      activeOrgId,
      orgsSource,
      isPcAdmin,
      filterUnit,
      filterCategory,
      filterBanserSatuan,
      filterCadre,
      filterStatus,
      searchTerm,
    ]
  );

  const isBanserFormActive =
    formData.memberCategory === 'Banser' || formData.memberCategory === 'Ansor & Banser';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingPhoto(true);
      const dataUrl = await processImageUpload(file, 600, 600, 0.82);
      setFormData((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses foto anggota.', 'error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleOpenAdd = (initialCategory: MemberCategory = 'Ansor') => {
    const defaultOrg = orgsSource.find((o) => o.id === activeOrgId) || orgsSource[0];
    const isBanserDefault = initialCategory === 'Banser';
    const defaultUnitLevel: BanserUnitLevel =
      defaultOrg.type === 'PC'
        ? 'Satkorcab (PC)'
        : defaultOrg.type === 'PAC'
        ? 'Satkoryon (PAC)'
        : 'Satkorkel (Ranting)';

    setFormData({
      fullName: '',
      memberNo: `3575-${Math.floor(10 + Math.random() * 89)}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      memberCategory: initialCategory,
      banserNba: isBanserDefault ? generateBanserNba() : '',
      banserSatuan: BANSER_SATUAN_OPTIONS[0],
      banserRank: BANSER_RANK_OPTIONS[0],
      banserUnitLevel: defaultUnitLevel,
      banserSpecialTraining: BANSER_SPECIAL_TRAININGS[0],
      bloodType: 'O',
      uniformSize: 'L',
      banserStatus: 'Aktif Siaga',
      nikMasked: '3575**********001',
      birthPlace: 'Kota Pasuruan',
      birthDate: '1999-05-12',
      gender: 'Laki-laki',
      address: '',
      cityKabupaten: defaultOrg.cityKabupaten || 'Kota Pasuruan',
      district: defaultOrg.region || 'Panggungrejo',
      whatsapp: '081234567890',
      email: 'kader@ansorkotapasuruan.or.id',
      education: isBanserDefault ? 'SMA / Sederajat' : 'S1',
      schoolCampus: '',
      roleTitle: isBanserDefault ? 'Anggota Banser' : 'Anggota',
      department: isBanserDefault ? 'Satkorcab / Satkoryon Banser' : ANSOR_DEPARTMENTS[0],
      cadreLevel: isBanserDefault ? 'DIKLATSAR' : 'PKD',
      cadreHistory: isBanserDefault
        ? 'Diklatsar Banser Kota Pasuruan'
        : 'PKD GP Ansor Kota Pasuruan',
      period: defaultOrg.period || '2024-2026',
      photoUrl: '',
      organizationId: defaultOrg.id,
    });
    setEditingMember(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (m: Member) => {
    setEditingMember(m);
    const resolvedCategory = getEffectiveMemberCategory(m);
    setFormData({
      fullName: m.fullName,
      memberNo: m.memberNo,
      memberCategory: resolvedCategory,
      banserNba: m.banserNba || '',
      banserSatuan: m.banserSatuan || BANSER_SATUAN_OPTIONS[0],
      banserRank: m.banserRank || BANSER_RANK_OPTIONS[0],
      banserUnitLevel: m.banserUnitLevel || 'Satkoryon (PAC)',
      banserSpecialTraining: m.banserSpecialTraining || BANSER_SPECIAL_TRAININGS[0],
      bloodType: m.bloodType || 'O',
      uniformSize: m.uniformSize || 'L',
      banserStatus: m.banserStatus || 'Aktif Siaga',
      nikMasked: m.nikMasked || '',
      birthPlace: m.birthPlace,
      birthDate: m.birthDate,
      gender: m.gender,
      address: m.address,
      cityKabupaten: m.cityKabupaten,
      district: m.district,
      whatsapp: m.whatsapp,
      email: m.email,
      education: m.education,
      schoolCampus: m.schoolCampus,
      roleTitle: m.roleTitle,
      department: m.department,
      cadreLevel: m.cadreLevel,
      cadreHistory: m.cadreHistory,
      period: m.period,
      photoUrl: m.photoUrl || '',
      organizationId: m.organizationId,
    });
    setIsAddModalOpen(true);
  };

  const handleCategorySwitch = (nextCat: MemberCategory) => {
    setFormData((prev) => {
      const needsBanser = nextCat === 'Banser' || nextCat === 'Ansor & Banser';
      const shouldSwitchCadreToDiklatsar =
        nextCat === 'Banser' && (prev.cadreLevel === 'PKD' || prev.cadreLevel === 'Belum Kaderisasi');
      const shouldSwitchCadreToPkd =
        nextCat === 'Ansor' && (prev.cadreLevel === 'DIKLATSAR' || prev.cadreLevel === 'SUSBALAN');

      return {
        ...prev,
        memberCategory: nextCat,
        banserNba: needsBanser ? prev.banserNba || generateBanserNba() : prev.banserNba,
        cadreLevel: shouldSwitchCadreToDiklatsar
          ? 'DIKLATSAR'
          : shouldSwitchCadreToPkd
          ? 'PKD'
          : prev.cadreLevel,
        department:
          nextCat === 'Banser' && prev.department === ANSOR_DEPARTMENTS[0]
            ? 'Satkorcab / Satkoryon Banser'
            : nextCat === 'Ansor' && prev.department === 'Satkorcab / Satkoryon Banser'
            ? ANSOR_DEPARTMENTS[0]
            : prev.department,
        roleTitle:
          nextCat === 'Banser' && prev.roleTitle === 'Anggota'
            ? 'Anggota Banser'
            : nextCat === 'Ansor' && prev.roleTitle === 'Anggota Banser'
            ? 'Anggota'
            : prev.roleTitle,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const org = orgsSource.find((o) => o.id === formData.organizationId) || orgsSource[0];
    const hasBanser =
      formData.memberCategory === 'Banser' || formData.memberCategory === 'Ansor & Banser';

    const payload: Record<string, any> = {
      fullName: formData.fullName.trim(),
      memberNo: formData.memberNo.trim(),
      memberCategory: formData.memberCategory,
      nikMasked: formData.nikMasked,
      birthPlace: formData.birthPlace,
      birthDate: formData.birthDate,
      gender: formData.gender,
      address: formData.address,
      cityKabupaten: formData.cityKabupaten,
      district: formData.district,
      whatsapp: formData.whatsapp,
      email: formData.email,
      education: formData.education,
      schoolCampus: formData.schoolCampus,
      roleTitle: formData.roleTitle,
      department: formData.department,
      cadreLevel: formData.cadreLevel,
      cadreHistory: formData.cadreHistory,
      period: formData.period,
      photoUrl: formData.photoUrl || '',
      organizationId: org.id,
      organizationName: org.name,
      organizationLevel: org.type,
    };

    if (hasBanser) {
      payload.banserNba = formData.banserNba.trim() || generateBanserNba();
      payload.banserSatuan = formData.banserSatuan;
      payload.banserRank = formData.banserRank;
      payload.banserUnitLevel = formData.banserUnitLevel;
      payload.banserSpecialTraining = formData.banserSpecialTraining;
      payload.bloodType = formData.bloodType;
      payload.uniformSize = formData.uniformSize;
      payload.banserStatus = formData.banserStatus;
    }

    setIsSaving(true);
    try {
      if (editingMember) {
        await updateMember(editingMember.id, payload);
        showToast(
          `Data ${hasBanser ? 'kader/anggota Banser' : 'kader'} ${formData.fullName} berhasil diperbarui.`,
          'success'
        );
      } else {
        await createMember({
          ...(payload as any),
          status: 'active',
          joinedDate: new Date().toISOString().slice(0, 10),
        });
        showToast(
          `${hasBanser ? 'Anggota Banser' : 'Kader Ansor'} ${formData.fullName} berhasil didaftarkan.`,
          'success'
        );
      }
      setIsAddModalOpen(false);
      setEditingMember(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan data kader: ' + (err.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, fullName: string) => {
    const confirmed = await confirmAction({
      title: 'Hapus Data Kader?',
      message: `Yakin ingin menghapus data kader "${fullName}" dari database GP Ansor & Banser Kota Pasuruan?`,
      confirmLabel: 'Hapus Kader',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteMember(id);
      if (detailMember?.id === id) setDetailMember(null);
      showToast(`Data kader ${fullName} berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus kader: ' + (err.message || err), 'error');
    }
  };

  const handleConvertAlumniSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alumniConvertMember) return;
    setIsSaving(true);
    try {
      await convertMemberToAlumni(alumniConvertMember, alumniForm);
      showToast(
        `Berhasil memindahkan ${alumniConvertMember.fullName} ke Direktori Alumni GP ANSOR.`,
        'success'
      );
      setAlumniConvertMember(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal mengonversi ke alumni: ' + (err.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Kategori,Nomor KTA,NBA Banser,Nama Lengkap,Satuan Banser,Jabatan Komando,Tingkatan Satuan,Golongan Darah,Ukuran Seragam,Status Siaga,Jenis Kelamin,Pendidikan,Asal Kampus/Pesantren,Jabatan,Jenjang Kaderisasi,Unit Pimpinan,WhatsApp,Status',
    ];
    const rows = filteredMembers.map((m) => {
      const cat = getEffectiveMemberCategory(m);
      return `"${cat}","${m.memberNo || ''}","${m.banserNba || ''}","${m.fullName}","${m.banserSatuan || ''}","${m.banserRank || ''}","${m.banserUnitLevel || ''}","${m.bloodType || ''}","${m.uniformSize || ''}","${m.banserStatus || ''}","${m.gender}","${m.education}","${m.schoolCampus}","${m.roleTitle}","${m.cadreLevel}","${m.organizationName}","${m.whatsapp}","${m.status}"`;
    });
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Database_Kader_Ansor_Banser_Kota_Pasuruan_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Berkas CSV data kader & Banser berhasil diunduh.', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-800 shrink-0" />
            <h1 className="text-xl font-bold text-slate-900">
              Database Kader GP ANSOR &amp; Anggota Banser
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pendataan terpadu kader GP Ansor dan personel Banser tingkat PC, 4 PAC Kecamatan, dan 34 PR Kelurahan Kota Pasuruan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAdd('Banser')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 text-amber-400" />
            <span>Tambah Anggota Banser</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAdd('Ansor')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Tambah Kader Ansor</span>
          </button>
        </div>
      </div>

      {/* Compact 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Kader Terdata
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Kader Ansor &amp; Banser aktif</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Kader GP Ansor
          </p>
          <p className="text-2xl font-extrabold text-emerald-800 mt-1 tabular-nums">
            {stats.ansorCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Termasuk kader rangkap</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Personel Banser
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {stats.banserCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Satkorcab, Satkoryon &amp; Satkorkel</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Banser Siaga Aktif
          </p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {stats.banserReadyCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Siap tugas lapangan &amp; instruktur</p>
        </div>
      </div>

      {/* Category Switcher + Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 gap-1" role="tablist">
            {(
              [
                { id: 'ALL', label: `Semua (${stats.total})` },
                { id: 'Ansor', label: `Kader Ansor (${stats.ansorCount})` },
                { id: 'Banser', label: `Anggota Banser (${stats.banserCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterCategory === tab.id}
                onClick={() => {
                  setFilterCategory(tab.id);
                  if (tab.id === 'Ansor') setFilterBanserSatuan('all');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filterCategory === tab.id
                    ? tab.id === 'Banser'
                      ? 'bg-slate-900 text-amber-300 shadow-xs'
                      : 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 font-medium tabular-nums">
            Menampilkan {filteredMembers.length} dari {scopedMembers.length} data
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama, KTA Ansor, NBA Banser, satuan, atau pimpinan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          {filterCategory !== 'Ansor' && (
            <select
              aria-label="Filter Satuan Banser"
              value={filterBanserSatuan}
              onChange={(e) => setFilterBanserSatuan(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700 focus:outline-none focus:border-emerald-700"
            >
              <option value="all">Semua Satuan Banser</option>
              {BANSER_SATUAN_OPTIONS.map((sat) => (
                <option key={sat} value={sat}>
                  {sat}
                </option>
              ))}
            </select>
          )}

          {isPcAdmin && activeOrgId === ROOT_ORG_ID && (
            <select
              aria-label="Filter Unit Pimpinan"
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700 focus:outline-none focus:border-emerald-700"
            >
              <option value="all">Semua Pimpinan (PC + PAC + PR)</option>
              {orgsSource.map((o) => (
                <option key={o.id} value={o.id}>
                  [{o.type}] {o.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter Jenjang Kaderisasi"
            value={filterCadre}
            onChange={(e) => setFilterCadre(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="all">Semua Jenjang Kaderisasi</option>
            {CADRE_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status Keanggotaan"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="alumni">Alumni</option>
            <option value="mutated">Mutasi</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Kader &amp; Nomor KTA / NBA</th>
                <th className="py-3 px-4">Kategori &amp; Satuan</th>
                <th className="py-3 px-4">Unit Pimpinan</th>
                <th className="py-3 px-4">Jabatan &amp; Jenjang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMembers.length > 0 ? (
                filteredMembers.map((m) => {
                  const category = getEffectiveMemberCategory(m);
                  const hasBanser = isBanserMember(m);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 overflow-hidden ${
                              hasBanser
                                ? 'bg-slate-900 border-amber-400 text-amber-300'
                                : 'bg-emerald-100 border-emerald-300 text-emerald-800'
                            }`}
                          >
                            {m.photoUrl ? (
                              <img
                                src={m.photoUrl}
                                alt={m.fullName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-bold text-xs">
                                {m.fullName.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-xs">{m.fullName}</p>
                            <p className="text-[10px] font-mono text-slate-600">
                              KTA: {m.memberNo || '—'}
                              {hasBanser && m.banserNba ? ` · NBA: ${m.banserNba}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              category === 'Banser'
                                ? 'bg-slate-900 text-amber-300'
                                : category === 'Ansor & Banser'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {category}
                          </span>
                          {hasBanser ? (
                            <p className="text-[11px] text-slate-600 font-medium">
                              {m.banserSatuan || 'Reguler (Barisan Serbaguna)'}
                              {m.bloodType && m.bloodType !== 'Tidak Diketahui'
                                ? ` · Gol. ${m.bloodType}`
                                : ''}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-500">{m.department}</p>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-700 font-medium">
                        <p>{m.organizationName}</p>
                        {hasBanser && m.banserUnitLevel && (
                          <p className="text-[10px] text-slate-500">{m.banserUnitLevel}</p>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800">
                          {hasBanser && m.banserRank ? m.banserRank : m.roleTitle}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {m.cadreLevel}
                          {m.education ? ` · ${m.education}` : ''}
                        </p>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              m.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : m.status === 'alumni'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {m.status.toUpperCase()}
                          </span>
                          {hasBanser && m.banserStatus && (
                            <p className="text-[10px] text-slate-500 font-medium">{m.banserStatus}</p>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailMember(m)}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Lihat KTA Digital"
                            aria-label={`Lihat KTA ${m.fullName}`}
                          >
                            <IdCard className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(m)}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Kader"
                            aria-label={`Edit ${m.fullName}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {m.status !== 'alumni' && (
                            <button
                              type="button"
                              onClick={() => setAlumniConvertMember(m)}
                              className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                              title="Konversi ke Alumni"
                              aria-label={`Konversi ${m.fullName} ke Alumni`}
                            >
                              <GraduationCap className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id, m.fullName)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus"
                            aria-label={`Hapus ${m.fullName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">Tidak ada data kader ditemukan</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Sesuaikan filter pencarian atau tambahkan data kader GP Ansor / Anggota Banser baru.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add / Edit Member */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                {isBanserFormActive ? (
                  <ShieldCheck className="w-5 h-5 text-amber-600" />
                ) : (
                  <Users className="w-5 h-5 text-emerald-700" />
                )}
                <h3 className="font-bold text-base text-slate-900">
                  {editingMember
                    ? `Edit Data ${isBanserFormActive ? 'Kader & Banser' : 'Kader GP ANSOR'}`
                    : isBanserFormActive
                    ? 'Tambah Anggota Banser / Kader GP ANSOR'
                    : 'Tambah Kader GP ANSOR Baru'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Kategori Keanggotaan Switcher */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="block font-bold text-slate-800">
                  Kategori Keanggotaan *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MEMBER_CATEGORY_OPTIONS.map((cat) => {
                    const selected = formData.memberCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleCategorySwitch(cat)}
                        className={`py-2 px-3 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                          selected
                            ? cat === 'Banser'
                              ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-xs'
                              : cat === 'Ansor & Banser'
                              ? 'bg-amber-400 text-emerald-950 border-amber-500 shadow-xs'
                              : 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {cat === 'Ansor'
                          ? 'Kader Ansor'
                          : cat === 'Banser'
                          ? 'Anggota Banser'
                          : 'Ansor & Banser'}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500">
                  Pilih <strong>Anggota Banser</strong> atau <strong>Ansor &amp; Banser</strong> untuk mengisi formulir satuan, pangkat/jabatan komando, diklatsus, dan kesiapsiagaan Banser.
                </p>
              </div>

              {/* Photo Upload */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-20 h-24 rounded-lg bg-white border border-dashed border-emerald-300 flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                  {formData.photoUrl ? (
                    <img
                      src={formData.photoUrl}
                      alt="Preview Foto Kader"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-2">
                      <Camera className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
                      <span className="text-[9px] text-slate-400 font-medium">Pasfoto</span>
                    </div>
                  )}
                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[9px] font-bold">
                      Kompres...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-medium text-xs shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>{formData.photoUrl ? 'Ganti Pasfoto' : 'Unggah Pasfoto'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhoto}
                      />
                    </label>
                    {formData.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, photoUrl: '' }))}
                        className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Format JPG/PNG, otomatis dikompresi untuk KTA Digital GP ANSOR &amp; Banser.
                  </p>
                </div>
              </div>

              {/* Core Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    placeholder="Contoh: Muhammad Ali Musthofa"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor KTA Ansor</label>
                  <input
                    type="text"
                    value={formData.memberNo}
                    onChange={(e) => setFormData({ ...formData, memberNo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    placeholder="3575-01-2026-0001"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit Pimpinan *</label>
                  <select
                    value={formData.organizationId}
                    onChange={(e) =>
                      setFormData({ ...formData, organizationId: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {orgsSource.map((o) => (
                      <option key={o.id} value={o.id}>
                        [{o.type}] {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jenjang Kaderisasi *
                  </label>
                  <select
                    value={formData.cadreLevel}
                    onChange={(e) =>
                      setFormData({ ...formData, cadreLevel: e.target.value as CadreLevel })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    {CADRE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jabatan Struktur</label>
                  <input
                    type="text"
                    value={formData.roleTitle}
                    onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    placeholder="Contoh: Kasatkorcab Banser / Ketua PR"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bidang / Satuan / Lembaga
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {ANSOR_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pendidikan Terakhir
                  </label>
                  <input
                    type="text"
                    value={formData.education}
                    onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pesantren / Kampus / Sekolah
                  </label>
                  <input
                    type="text"
                    value={formData.schoolCampus}
                    onChange={(e) => setFormData({ ...formData, schoolCampus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">WhatsApp Aktif</label>
                  <input
                    type="text"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Dedicated Banser Section */}
              {isBanserFormActive && (
                <div className="p-4 rounded-2xl bg-slate-900/95 text-white border border-amber-400/40 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-700/80">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400" />
                      <h4 className="font-bold text-xs text-amber-300 uppercase tracking-wider">
                        Formulir Data Keanggotaan Banser
                      </h4>
                    </div>
                    <span className="text-[10px] text-slate-300 font-medium">
                      Satkorcab Kota Pasuruan
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        NBA Banser (Nomor Baku Anggota)
                      </label>
                      <input
                        type="text"
                        value={formData.banserNba}
                        onChange={(e) => setFormData({ ...formData, banserNba: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-mono"
                        placeholder="BNS-3575-0001"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Satuan / Korps Khusus Banser *
                      </label>
                      <select
                        value={formData.banserSatuan}
                        onChange={(e) => setFormData({ ...formData, banserSatuan: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BANSER_SATUAN_OPTIONS.map((sat) => (
                          <option key={sat} value={sat}>
                            {sat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Jabatan Komando Banser
                      </label>
                      <select
                        value={formData.banserRank}
                        onChange={(e) => setFormData({ ...formData, banserRank: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BANSER_RANK_OPTIONS.map((rank) => (
                          <option key={rank} value={rank}>
                            {rank}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Tingkatan Satuan Komando
                      </label>
                      <select
                        value={formData.banserUnitLevel}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            banserUnitLevel: e.target.value as BanserUnitLevel,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BANSER_UNIT_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Diklat / Spesialisasi Terakhir
                      </label>
                      <select
                        value={formData.banserSpecialTraining}
                        onChange={(e) =>
                          setFormData({ ...formData, banserSpecialTraining: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BANSER_SPECIAL_TRAININGS.map((tr) => (
                          <option key={tr} value={tr}>
                            {tr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Status Kesiapsiagaan Banser
                      </label>
                      <select
                        value={formData.banserStatus}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            banserStatus: e.target.value as BanserReadinessStatus,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BANSER_READINESS_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Golongan Darah
                      </label>
                      <select
                        value={formData.bloodType}
                        onChange={(e) =>
                          setFormData({ ...formData, bloodType: e.target.value as BloodType })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {BLOOD_TYPE_OPTIONS.map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-200 mb-1">
                        Ukuran Seragam PDL / PDH
                      </label>
                      <select
                        value={formData.uniformSize}
                        onChange={(e) =>
                          setFormData({ ...formData, uniformSize: e.target.value as UniformSize })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        {UNIFORM_SIZE_OPTIONS.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat Domisili</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota Pasuruan..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow-xs cursor-pointer"
                >
                  {isSaving
                    ? 'Menyimpan...'
                    : editingMember
                    ? 'Perbarui Kader'
                    : isBanserFormActive
                    ? 'Simpan Anggota Banser'
                    : 'Simpan Kader'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail KTA Digital */}
      {detailMember && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-sm">
                {isBanserMember(detailMember)
                  ? 'Kartu Tanda Anggota GP ANSOR & BANSER'
                  : 'Kartu Tanda Anggota (KTA) Digital GP ANSOR'}
              </h4>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setDetailMember(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`rounded-2xl p-5 text-white relative shadow-lg overflow-hidden border ${
                getEffectiveMemberCategory(detailMember) === 'Banser'
                  ? 'bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 border-amber-400/60'
                  : 'bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 border-amber-400/40'
              }`}
            >
              <div className="flex items-center justify-between border-b border-emerald-700/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl p-1 bg-white shadow-sm flex items-center justify-center shrink-0">
                    <img
                      src={ANSOR_LOGO_PATH}
                      alt="Logo GP ANSOR"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-bold text-xs tracking-wider text-white">
                      {isBanserMember(detailMember)
                        ? 'KTA ANSOR / BANSER'
                        : 'KARTU TANDA ANGGOTA'}
                    </p>
                    <p className="text-[9px] text-amber-300 font-semibold tracking-wide">
                      PC GP ANSOR KOTA PASURUAN
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold bg-black/30 px-2 py-0.5 rounded text-amber-300">
                  {detailMember.cadreLevel}
                </span>
              </div>

              <div className="mt-4 flex gap-4">
                <div className="w-20 h-24 rounded-xl bg-emerald-950 border border-emerald-600/50 flex flex-col items-center justify-center text-center p-1 overflow-hidden shrink-0">
                  {detailMember.photoUrl ? (
                    <img
                      src={detailMember.photoUrl}
                      alt={detailMember.fullName}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <>
                      <Users className="w-8 h-8 text-emerald-400 mb-1" />
                      <span className="text-[8px] text-emerald-300">FOTO RESMI</span>
                    </>
                  )}
                </div>

                <div className="space-y-1 text-xs flex-1 min-w-0">
                  <p className="font-black text-sm text-white truncate">{detailMember.fullName}</p>
                  <p className="font-mono text-[11px] text-amber-300">
                    {detailMember.memberNo}
                    {detailMember.banserNba ? ` · ${detailMember.banserNba}` : ''}
                  </p>
                  <p className="text-[10px] text-emerald-200 truncate">
                    {detailMember.organizationName}
                  </p>
                  <p className="text-[10px] text-emerald-300">
                    Jabatan:{' '}
                    {isBanserMember(detailMember) && detailMember.banserRank
                      ? detailMember.banserRank
                      : detailMember.roleTitle}
                  </p>
                  {isBanserMember(detailMember) && (
                    <p className="text-[10px] text-amber-200 truncate">
                      {detailMember.banserSatuan || 'Reguler'}
                      {detailMember.bloodType && detailMember.bloodType !== 'Tidak Diketahui'
                        ? ` · Gol. Darah ${detailMember.bloodType}`
                        : ''}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-300 truncate">{detailMember.schoolCampus}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-emerald-700/60 flex items-center justify-between text-[9px] text-emerald-300">
                <span>Masa Khidmat: {detailMember.period}</span>
                <span className="text-amber-400 font-bold">
                  {isBanserMember(detailMember)
                    ? (detailMember.banserStatus || 'AKTIF SIAGA').toUpperCase()
                    : 'TERVERIFIKASI SISTEM'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDetailMember(null)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
            >
              Tutup Kartu Anggota
            </button>
          </div>
        </div>
      )}

      {/* Modal Konversi ke Alumni */}
      {alumniConvertMember && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-slate-900 text-sm">Konversi Status Menjadi Alumni</h3>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setAlumniConvertMember(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Kader <strong className="text-slate-900">{alumniConvertMember.fullName}</strong> akan
              dipindahkan ke Direktori Alumni GP ANSOR Kota Pasuruan dengan tetap menjaga riwayat kaderisasi.
            </p>

            <form onSubmit={handleConvertAlumniSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Profesi / Pekerjaan Saat Ini *
                </label>
                <input
                  type="text"
                  required
                  value={alumniForm.currentJob}
                  onChange={(e) => setAlumniForm({ ...alumniForm, currentJob: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Instansi / Usaha
                </label>
                <input
                  type="text"
                  required
                  value={alumniForm.institution}
                  onChange={(e) => setAlumniForm({ ...alumniForm, institution: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jabatan Pekerjaan</label>
                <input
                  type="text"
                  value={alumniForm.jobTitle}
                  onChange={(e) => setAlumniForm({ ...alumniForm, jobTitle: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bidang Keahlian Utama
                </label>
                <select
                  value={alumniForm.expertiseArea}
                  onChange={(e) => setAlumniForm({ ...alumniForm, expertiseArea: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-medium"
                >
                  {TALENT_DOMAINS.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="willingness"
                  checked={alumniForm.willingToContribute}
                  onChange={(e) =>
                    setAlumniForm({ ...alumniForm, willingToContribute: e.target.checked })
                  }
                  className="w-4 h-4 text-emerald-700 rounded"
                />
                <label htmlFor="willingness" className="text-xs text-slate-700 font-medium cursor-pointer">
                  Bersedia berkontribusi mendampingi kader GP ANSOR Kota Pasuruan
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAlumniConvertMember(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs cursor-pointer"
                >
                  {isSaving ? 'Memproses...' : 'Konfirmasi Pindah ke Alumni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
