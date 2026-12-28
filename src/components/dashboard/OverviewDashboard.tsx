import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Building2,
  Users,
  CalendarCheck,
  Mail,
  Briefcase,
  MapPin,
  TrendingUp,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  Edit3,
  Trash2,
  Save,
  X,
  Settings,
  GraduationCap,
} from 'lucide-react';
import {
  ANSOR_LOGO_PATH,
  INITIAL_ORGANIZATIONS,
  ROOT_ORG_ID,
} from '../../data/organizationsData.ts';
import {
  Member,
  Alumni,
  Program,
  Letter,
  TalentProfile,
  News,
  Organization,
  KorwilInfo,
} from '../../types/index.ts';
import {
  buildReassignedPrPatch,
  computeMemberSummaryStats,
  countMembersByOrganization,
  filterOrganizationsByScope,
  formatOrgLevelLabel,
  getOrganizationHierarchyStats,
  getPrsForPac,
  isRecordInOrgScope,
  resolvePrParentPac,
} from '../../lib/orgUtils.ts';
import {
  getLetterDirectionForOrg,
  isLetterVisibleToOrg,
} from '../../lib/letterUtils.ts';

interface DashboardProps {
  members: Member[];
  alumni: Alumni[];
  programs: Program[];
  letters: Letter[];
  talents: TalentProfile[];
  news?: News[];
  onNavigate: (module: string) => void;
}

export const OverviewDashboard: React.FC<DashboardProps> = ({
  members,
  alumni,
  programs,
  letters,
  talents,
  news = [],
  onNavigate,
}) => {
  const {
    isSuperAdmin,
    isPcAdmin,
    activeOrgId,
    setActiveOrgId,
    allOrganizations,
    allKorwils,
    saveOrg,
    saveKorwilAction,
    renameKorwilAction,
    deleteKorwilAction,
  } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const [selectedKecamatan, setSelectedKecamatan] = useState<string>('ALL');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<'ALL' | 'PAC' | 'PR'>('ALL');
  const [selectedUnitDetail, setSelectedUnitDetail] = useState<string | null>(null);

  // Kecamatan Management Modal State
  const [isWilayahModalOpen, setIsWilayahModalOpen] = useState(false);
  const [editingWilayah, setEditingWilayah] = useState<KorwilInfo | null>(null);
  const [newWilayahName, setNewWilayahName] = useState('');
  const [newWilayahDesc, setNewWilayahDesc] = useState('');
  const [newWilayahColor, setNewWilayahColor] = useState('#10b981');
  const [newWilayahCoord, setNewWilayahCoord] = useState('');
  const [newWilayahPhone, setNewWilayahPhone] = useState('');
  const [isProcessingWilayah, setIsProcessingWilayah] = useState(false);

  // Edit Unit Modal state
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [isProcessingOrg, setIsProcessingOrg] = useState(false);

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;
  const currentOrg =
    orgsSource.find((o) => o.id === activeOrgId) ||
    orgsSource.find((o) => o.id === ROOT_ORG_ID) ||
    INITIAL_ORGANIZATIONS[0];

  const isViewingSubUnit = currentOrg.type !== 'PC' && activeOrgId !== ROOT_ORG_ID;

  // Scope records to current view (PC sees all Kota Pasuruan, PAC sees PAC + child PR, PR sees itself)
  const scopedMembers = members.filter((m) =>
    isRecordInOrgScope(m.organizationId, activeOrgId, orgsSource)
  );
  const scopedAlumni = alumni.filter((a) =>
    isRecordInOrgScope(a.organizationId, activeOrgId, orgsSource)
  );
  const scopedPrograms = programs.filter((p) =>
    isRecordInOrgScope(p.organizationId, activeOrgId, orgsSource, p.executorPcId)
  );
  const scopedLetters = letters.filter((l) =>
    isLetterVisibleToOrg(l, activeOrgId, orgsSource)
  );
  const scopedTalents = talents.filter((t) =>
    isRecordInOrgScope(t.organizationId, activeOrgId, orgsSource)
  );
  const memberStats = computeMemberSummaryStats(scopedMembers);
  const liveMemberCountsByOrg = countMembersByOrganization(members);

  const hierarchyStats = getOrganizationHierarchyStats(orgsSource);
  const subUnits = filterOrganizationsByScope(orgsSource, {
    kecamatanFilter: selectedKecamatan,
    levelFilter: selectedLevelFilter,
    includeRootPc: false,
  });

  const lettersMasuk = scopedLetters.filter(
    (l) => getLetterDirectionForOrg(l, activeOrgId, orgsSource) === 'masuk'
  );
  const lettersKeluar = scopedLetters.filter(
    (l) => getLetterDirectionForOrg(l, activeOrgId, orgsSource) === 'keluar'
  );
  const distributedTalents = scopedTalents.filter((t) =>
    ['direkomendasikan', 'diterima', 'ditempatkan'].includes(t.distributionStatus)
  );

  const selectedUnit = orgsSource.find((o) => o.id === selectedUnitDetail);

  const handleSaveWilayah = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWilayahName.trim()) return;
    setIsProcessingWilayah(true);
    try {
      if (editingWilayah) {
        if (editingWilayah.name.trim() !== newWilayahName.trim()) {
          await renameKorwilAction(editingWilayah.name.trim(), newWilayahName.trim());
        }
        await saveKorwilAction({
          ...editingWilayah,
          name: newWilayahName.trim(),
          description: newWilayahDesc.trim(),
          color: newWilayahColor,
          coordinatorName: newWilayahCoord.trim(),
          phone: newWilayahPhone.trim(),
          updatedAt: new Date().toISOString(),
        });
        showToast(`Data Kecamatan ${newWilayahName.trim()} berhasil diperbarui.`, 'success');
      } else {
        const id = `kec-${newWilayahName.trim().toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        await saveKorwilAction({
          id,
          name: newWilayahName.trim(),
          description: newWilayahDesc.trim(),
          color: newWilayahColor,
          coordinatorName: newWilayahCoord.trim(),
          phone: newWilayahPhone.trim(),
          updatedAt: new Date().toISOString(),
        });
        showToast(`Wilayah Kecamatan ${newWilayahName.trim()} berhasil ditambahkan.`, 'success');
      }
      setEditingWilayah(null);
      setNewWilayahName('');
      setNewWilayahDesc('');
      setNewWilayahCoord('');
      setNewWilayahPhone('');
    } catch (err: any) {
      showToast('Gagal menyimpan wilayah kecamatan: ' + (err.message || err), 'error');
    } finally {
      setIsProcessingWilayah(false);
    }
  };

  const handleDeleteWilayah = async (wilayah: KorwilInfo) => {
    const assignedCount = orgsSource.filter(
      (o) => o.type !== 'PC' && o.region?.toLowerCase() === wilayah.name.toLowerCase()
    ).length;

    const confirmed = await confirmAction({
      title: `Hapus Kecamatan "${wilayah.name}"?`,
      message:
        assignedCount > 0
          ? `Terdapat ${assignedCount} unit PAC/PR yang terhubung dengan kecamatan ini. Yakin ingin menghapus?`
          : `Yakin ingin menghapus wilayah kecamatan "${wilayah.name}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsProcessingWilayah(true);
    try {
      await deleteKorwilAction(wilayah.id, wilayah.name);
      showToast(`Wilayah Kecamatan "${wilayah.name}" berhasil dihapus.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus kecamatan: ' + (err.message || err), 'error');
    } finally {
      setIsProcessingWilayah(false);
    }
  };

  const handleSaveEditedUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg) return;
    setIsProcessingOrg(true);
    try {
      let payload = editingOrg;
      if (editingOrg.type === 'PR' && editingOrg.parentOrgId) {
        const pac = orgsSource.find((o) => o.type === 'PAC' && o.id === editingOrg.parentOrgId);
        if (pac) {
          payload = { ...editingOrg, ...buildReassignedPrPatch(editingOrg, pac) };
        }
      }
      await saveOrg(payload);
      showToast(`Data ${payload.name} berhasil disimpan ke Firestore.`, 'success');
      setEditingOrg(null);
    } catch (err: any) {
      showToast('Gagal menyimpan unit pimpinan: ' + (err.message || err), 'error');
    } finally {
      setIsProcessingOrg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white p-6 sm:p-8 shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-1.5 bg-white shadow-xl shrink-0 flex items-center justify-center border-2 border-amber-400">
              <img
                src={ANSOR_LOGO_PATH}
                alt="Logo GP ANSOR Kota Pasuruan"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 border border-emerald-700/60 text-xs font-semibold text-amber-300 mb-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isViewingSubUnit
                    ? `${formatOrgLevelLabel(currentOrg.type)} • ${currentOrg.code}`
                    : 'ANSOR CONNECT — PC GP ANSOR Kota Pasuruan'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {isViewingSubUnit ? currentOrg.name : 'PC GP ANSOR Kota Pasuruan'}
              </h1>
              <p className="text-emerald-200 text-xs sm:text-sm mt-1 max-w-2xl">
                {isViewingSubUnit
                  ? `Sistem manajemen internal ${currentOrg.name} (${currentOrg.cityKabupaten}) — Masa Khidmat ${currentOrg.period}.`
                  : `Pusat komando terpadu ${hierarchyStats.pcCount} Pimpinan Cabang, ${hierarchyStats.pacCount} PAC Kecamatan, dan ${hierarchyStats.prCount} PR Kelurahan se-Kota Pasuruan.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('letters')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isViewingSubUnit ? 'Buat / Kelola Surat' : 'Scan Surat AI OCR'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-700/80 text-white font-semibold text-xs border border-emerald-600/60 transition-all cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>{isViewingSubUnit ? 'Data Kader Unit' : 'Database Kader Ansor'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Key Metric Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {isViewingSubUnit ? 'Identitas Pimpinan' : 'Struktur Pimpinan'}
            </span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {isViewingSubUnit
                ? currentOrg.code
                : `${hierarchyStats.pacCount} PAC · ${hierarchyStats.prCount} PR`}
            </div>
            <p className="text-xs font-medium text-emerald-700 mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isViewingSubUnit
                  ? `${formatOrgLevelLabel(currentOrg.type)} • ${currentOrg.period}`
                  : `${hierarchyStats.totalOrganizations} Entitas Aktif Kota Pasuruan`}
              </span>
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {isViewingSubUnit ? 'Kader Unit' : 'Kader Ansor & Banser'}
            </span>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
              {scopedMembers.length.toLocaleString('id-ID')}
            </div>
            <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
              {memberStats.ansorCount} Ansor · {memberStats.banserCount} Banser · {scopedAlumni.length} Alumni
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Persuratan Digital
            </span>
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700">
              <Mail className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {scopedLetters.length} Berkas
            </div>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600 font-medium">
              <span className="text-emerald-700 font-bold">{lettersMasuk.length} Masuk</span>
              <span>•</span>
              <span className="text-purple-700 font-bold">{lettersKeluar.length} Keluar</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Talenta & Media
            </span>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {scopedTalents.length} Talenta
            </div>
            <p className="text-xs font-medium text-amber-700 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>
                {distributedTalents.length} Rekomendasi • {news.length} Publikasi
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Territory Matrix (PC / Super Admin) OR Dedicated Unit Profile (PAC / PR Admin) */}
      {isSuperAdmin || isPcAdmin ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-700" />
                <h2 className="text-lg font-bold text-slate-900">
                  Peta Pimpinan Kota Pasuruan ({hierarchyStats.pacCount} PAC &amp; {hierarchyStats.prCount} PR Kelurahan)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Filter berdasarkan Kecamatan atau Tingkatan Pimpinan. Klik unit PAC atau PR untuk melihat detail atau meninjau dashboard unit tersebut.
              </p>
            </div>

            {/* Kecamatan & Level Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedKecamatan('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  selectedKecamatan === 'ALL'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua Kec. ({hierarchyStats.pacCount + hierarchyStats.prCount})
              </button>
              {allKorwils.map((kw) => (
                <button
                  type="button"
                  key={kw.id}
                  onClick={() => setSelectedKecamatan(kw.name)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    selectedKecamatan.toLowerCase() === kw.name.toLowerCase()
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: kw.color || '#10b981' }}
                  />
                  <span>{kw.name}</span>
                </button>
              ))}

              <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

              {(['ALL', 'PAC', 'PR'] as const).map((lvl) => (
                <button
                  type="button"
                  key={lvl}
                  onClick={() => setSelectedLevelFilter(lvl)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedLevelFilter === lvl
                      ? 'bg-amber-400 text-emerald-950 shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {lvl === 'ALL' ? 'PAC + PR' : lvl}
                </button>
              ))}

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setIsWilayahModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 shadow-xs ml-1 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-amber-400" />
                  <span>Kelola Kecamatan</span>
                </button>
              )}
            </div>
          </div>

          {/* Visual District Map Matrix */}
          <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 rounded-xl p-5 text-white space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold tracking-widest text-amber-400 uppercase">
                  Sebaran Wilayah Teritorial GP Ansor Kota Pasuruan
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">
                  {hierarchyStats.pacCount} Pimpinan Anak Cabang &amp; {hierarchyStats.prCount} Pimpinan Ranting Kelurahan
                </h3>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                {allKorwils.map((kw) => {
                  const matchedPac = orgsSource.find(
                    (o) =>
                      o.type === 'PAC' &&
                      o.region.trim().toLowerCase() === kw.name.trim().toLowerCase()
                  );
                  const assignedPrs = matchedPac
                    ? getPrsForPac(matchedPac.id, orgsSource)
                    : orgsSource.filter(
                        (o) =>
                          o.type === 'PR' &&
                          o.region.toLowerCase() === kw.name.toLowerCase() &&
                          !resolvePrParentPac(o, orgsSource)
                      );
                  const prCount = assignedPrs.length;
                  const unitIds = new Set<string>(assignedPrs.map((p) => p.id));
                  if (matchedPac) unitIds.add(matchedPac.id);
                  const unitRealMembers = members.filter((m) => unitIds.has(m.organizationId)).length;

                  return (
                    <span
                      key={kw.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-900/90 text-white border border-emerald-600/50 text-xs"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: kw.color || '#10b981' }}
                      />
                      <span className="font-bold">{kw.name}:</span>
                      <span className="text-amber-300 font-extrabold">{prCount} PR</span>
                      {unitRealMembers > 0 && (
                        <span className="text-[10px] text-emerald-300">
                          ({unitRealMembers} Kader Riil)
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Interactive PAC & PR Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-96 overflow-y-auto pr-1">
              {subUnits.map((unit) => {
                const realCount = liveMemberCountsByOrg[unit.id] || 0;
                const isSelected = selectedUnitDetail === unit.id || activeOrgId === unit.id;

                return (
                  <button
                    type="button"
                    key={unit.id}
                    onClick={() => setSelectedUnitDetail(unit.id)}
                    className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-emerald-950 border-amber-300 font-bold shadow-md'
                        : unit.type === 'PAC'
                        ? 'bg-emerald-800/70 hover:bg-emerald-700/80 text-white border-amber-400/50'
                        : 'bg-emerald-900/50 hover:bg-emerald-800/60 text-white border-emerald-700/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[9px] uppercase font-black px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-emerald-950 text-amber-300'
                            : unit.type === 'PAC'
                            ? 'bg-amber-400 text-emerald-950'
                            : 'bg-black/25 text-emerald-200'
                        }`}
                      >
                        {unit.type}
                      </span>
                      <span className="text-[9px] opacity-80 truncate">{unit.region}</span>
                    </div>
                    <p className="text-xs font-semibold mt-1.5 truncate">
                      {unit.name.replace('PAC GP ANSOR ', 'PAC ').replace('PR GP ANSOR ', 'PR ')}
                    </p>
                    <div className="mt-1 flex items-center justify-between">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-emerald-950/15 text-emerald-950'
                            : 'bg-emerald-950/70 text-amber-300 border border-emerald-700/50'
                        }`}
                      >
                        {realCount > 0 ? `${realCount} Kader Riil` : '0 Kader'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Unit Quick Detail Panel */}
          {selectedUnit && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-800 text-white">
                    {selectedUnit.type} • {selectedUnit.code}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">{selectedUnit.name}</h4>
                  <span className="text-xs text-emerald-700 font-bold">
                    •{' '}
                    {selectedUnit.type === 'PR'
                      ? `Induk: ${resolvePrParentPac(selectedUnit, orgsSource)?.name || `Kec. ${selectedUnit.region}`}`
                      : `Kec. ${selectedUnit.region} (${getPrsForPac(selectedUnit.id, orgsSource).length} PR)`}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-extrabold border border-emerald-300">
                    {members.filter((m) => m.organizationId === selectedUnit.id).length} Kader Riil Terdata
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Ketua:</span> {selectedUnit.chairman} |{' '}
                  <span className="font-semibold text-slate-700">Sekretaris:</span> {selectedUnit.secretary} |{' '}
                  <span className="font-semibold text-slate-700">Masa Khidmat:</span> {selectedUnit.period}
                </p>
                <p className="text-xs text-slate-500">
                  Sekretariat: {selectedUnit.address} • Email: {selectedUnit.email} • Telp: {selectedUnit.phone}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingOrg(selectedUnit)}
                      className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Unit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveOrgId(selectedUnit.id)}
                      className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      Buka Dashboard Unit
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedUnitDetail(null)}
                  className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* PAC / PR Admin View */
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-800" />
              <h3 className="font-bold text-slate-900 text-sm">
                Profil &amp; Sekretariat Resmi {currentOrg.name}
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
              Mode Akses Unit {currentOrg.type}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Pengurus Harian
              </span>
              <p className="font-bold text-slate-800 text-sm">{currentOrg.chairman}</p>
              <p className="text-slate-600">Sekretaris: {currentOrg.secretary}</p>
              <p className="text-slate-600">Bendahara: {currentOrg.treasurer}</p>
              <p className="text-emerald-700 font-semibold pt-1">Masa Khidmat: {currentOrg.period}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Sekretariat &amp; Wilayah
              </span>
              <p className="font-semibold text-slate-800">{currentOrg.address}</p>
              <p className="text-slate-600">
                {currentOrg.cityKabupaten} • Kec. {currentOrg.region}
              </p>
              <p className="text-slate-600">Kontak: {currentOrg.phone}</p>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Keamanan &amp; Otorisasi Unit
              </span>
              <p className="text-xs text-emerald-950 font-medium break-all">
                Email Resmi:{' '}
                <code className="bg-white px-2 py-0.5 rounded border border-emerald-300 font-mono font-bold text-emerald-900">
                  {currentOrg.email}
                </code>
              </p>
              <p className="text-[11px] text-emerald-800">
                Data anggota, persuratan, dan program kerja terisolasi aman sesuai kewenangan pimpinan.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Two Column Grid: Programs & Letters */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  {isViewingSubUnit
                    ? `Agenda Program Kerja ${currentOrg.code}`
                    : 'Program Kerja Prioritas Kota Pasuruan'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('programs')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
              >
                <span>Lihat Semua</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {scopedPrograms.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Belum ada program kerja terdaftar untuk unit ini.
                </div>
              ) : (
                scopedPrograms.slice(0, 3).map((prog) => (
                  <div
                    key={prog.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                          {prog.organizationLevel} • {prog.department}
                        </span>
                        <h4 className="font-bold text-slate-900 text-xs mt-1.5">{prog.title}</h4>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
                        {prog.progressPercentage}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${prog.progressPercentage}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate">{prog.location}</span>
                      <span className="shrink-0">{prog.startDate}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-purple-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  {isViewingSubUnit
                    ? `Arsip Persuratan ${currentOrg.code}`
                    : 'Arsip & Disposisi Surat Terkini'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('letters')}
                className="text-xs font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
              >
                <span>Sistem Surat</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {scopedLetters.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Belum ada surat tercatat untuk unit ini.
                </div>
              ) : (
                scopedLetters.slice(0, 3).map((ltr) => {
                  const effectiveDirection = getLetterDirectionForOrg(ltr, activeOrgId, orgsSource);
                  return (
                    <div
                      key={ltr.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span className="font-mono font-bold text-purple-900 truncate">
                          [{ltr.indexCode}] {ltr.letterNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                            effectiveDirection === 'masuk'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          Surat {effectiveDirection.toUpperCase()}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-1">
                        {ltr.subject}
                      </h4>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">Asal: {ltr.originOrgName}</span>
                        <span className="shrink-0">Tgl: {ltr.issueDate}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: KELOLA WILAYAH KECAMATAN */}
      {isWilayahModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Kelola Wilayah Kecamatan GP ANSOR Kota Pasuruan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tambah, perbarui, atau kelola {hierarchyStats.pacCount} wilayah PAC Kota Pasuruan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal kecamatan"
                onClick={() => {
                  setIsWilayahModalOpen(false);
                  setEditingWilayah(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Daftar Wilayah Kecamatan ({allKorwils.length})
              </h4>
              <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
                {allKorwils.map((kw) => {
                  const prBranches = orgsSource.filter(
                    (o) => o.type === 'PR' && o.region?.toLowerCase() === kw.name.toLowerCase()
                  );
                  const kwMembers = members.filter((m) => {
                    const org = orgsSource.find((o) => o.id === m.organizationId);
                    return org?.region?.toLowerCase() === kw.name.toLowerCase();
                  }).length;

                  return (
                    <div
                      key={kw.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: kw.color || '#10b981' }}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h5 className="font-bold text-slate-900 text-xs">{kw.name}</h5>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                              {prBranches.length} PR Kelurahan • {kwMembers} Kader Riil
                            </span>
                          </div>
                          {kw.description && (
                            <p className="text-[11px] text-slate-500 truncate">{kw.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWilayah(kw);
                            setNewWilayahName(kw.name);
                            setNewWilayahDesc(kw.description || '');
                            setNewWilayahColor(kw.color || '#10b981');
                            setNewWilayahCoord(kw.coordinatorName || '');
                            setNewWilayahPhone(kw.phone || '');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus kecamatan ${kw.name}`}
                          onClick={() => handleDeleteWilayah(kw)}
                          className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleSaveWilayah}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <span className="font-bold text-slate-800">
                  {editingWilayah
                    ? `Edit Kecamatan: ${editingWilayah.name}`
                    : '+ Tambah Wilayah Kecamatan Baru'}
                </span>
                {editingWilayah && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWilayah(null);
                      setNewWilayahName('');
                      setNewWilayahDesc('');
                      setNewWilayahCoord('');
                      setNewWilayahPhone('');
                    }}
                    className="text-[10px] font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Kecamatan *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Bugul Kidul"
                    value={newWilayahName}
                    onChange={(e) => setNewWilayahName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Warna Indikator</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newWilayahColor}
                      onChange={(e) => setNewWilayahColor(e.target.value)}
                      className="w-9 h-9 p-0.5 border border-slate-200 rounded-lg cursor-pointer bg-white"
                    />
                    <div className="flex items-center gap-1">
                      {['#10b981', '#0d9488', '#f59e0b', '#0284c7', '#8b5cf6'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Pilih warna ${c}`}
                          onClick={() => setNewWilayahColor(c)}
                          className="w-5 h-5 rounded-full border border-white cursor-pointer"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Cakupan / Deskripsi</label>
                <input
                  type="text"
                  placeholder="Keterangan jumlah kelurahan..."
                  value={newWilayahDesc}
                  onChange={(e) => setNewWilayahDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Koordinator PAC</label>
                  <input
                    type="text"
                    placeholder="PAC GP ANSOR ..."
                    value={newWilayahCoord}
                    onChange={(e) => setNewWilayahCoord(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kontak WhatsApp</label>
                  <input
                    type="text"
                    placeholder="0812xxxx"
                    value={newWilayahPhone}
                    onChange={(e) => setNewWilayahPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="submit"
                  disabled={isProcessingWilayah}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>
                    {isProcessingWilayah
                      ? 'Menyimpan...'
                      : editingWilayah
                      ? 'Simpan Perubahan'
                      : 'Tambahkan Kecamatan'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT DATA UNIT (PAC / PR) */}
      {editingOrg && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-8 space-y-4 border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                  {editingOrg.code}
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Edit Pimpinan: {editingOrg.name}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Perubahan langsung tersinkronisasi ke Cloud Firestore
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setEditingOrg(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedUnit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Resmi Pimpinan</label>
                  <input
                    type="text"
                    required
                    value={editingOrg.name}
                    onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kode Unit</label>
                  <input
                    type="text"
                    required
                    value={editingOrg.code}
                    onChange={(e) =>
                      setEditingOrg({ ...editingOrg, code: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono uppercase font-bold"
                  />
                </div>
              </div>

              {editingOrg.type === 'PR' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Induk PAC (Tentukan PR Masuk PAC Mana) *
                  </label>
                  <select
                    value={resolvePrParentPac(editingOrg, orgsSource)?.id || ''}
                    onChange={(e) => {
                      const targetPac = orgsSource.find(
                        (o) => o.type === 'PAC' && o.id === e.target.value
                      );
                      if (targetPac) {
                        setEditingOrg({
                          ...editingOrg,
                          ...buildReassignedPrPatch(editingOrg, targetPac),
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border border-emerald-300 rounded-xl bg-emerald-50/40 font-semibold text-slate-900"
                  >
                    {orgsSource
                      .filter((o) => o.type === 'PAC')
                      .map((pac) => (
                        <option key={pac.id} value={pac.id}>
                          {pac.name} (Kec. {pac.region})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kecamatan</label>
                  <select
                    value={editingOrg.region}
                    onChange={(e) => {
                      const nextRegion = e.target.value;
                      if (editingOrg.type === 'PR') {
                        const matchedPac = orgsSource.find(
                          (o) => o.type === 'PAC' && o.region === nextRegion
                        );
                        if (matchedPac) {
                          setEditingOrg({
                            ...editingOrg,
                            ...buildReassignedPrPatch(editingOrg, matchedPac),
                          });
                          return;
                        }
                      }
                      setEditingOrg({ ...editingOrg, region: nextRegion });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
                  >
                    <option value="Kota Pasuruan">Kota Pasuruan</option>
                    {allKorwils.map((k) => (
                      <option key={k.id} value={k.name}>
                        Kec. {k.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Wilayah / Kelurahan</label>
                  <input
                    type="text"
                    required
                    value={editingOrg.cityKabupaten}
                    onChange={(e) =>
                      setEditingOrg({ ...editingOrg, cityKabupaten: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ketua</label>
                  <input
                    type="text"
                    value={editingOrg.chairman}
                    onChange={(e) => setEditingOrg({ ...editingOrg, chairman: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sekretaris</label>
                  <input
                    type="text"
                    value={editingOrg.secretary}
                    onChange={(e) => setEditingOrg({ ...editingOrg, secretary: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bendahara</label>
                  <input
                    type="text"
                    value={editingOrg.treasurer}
                    onChange={(e) => setEditingOrg({ ...editingOrg, treasurer: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Resmi Unit</label>
                  <input
                    type="email"
                    value={editingOrg.email}
                    onChange={(e) => setEditingOrg({ ...editingOrg, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Masa Khidmat</label>
                  <input
                    type="text"
                    value={editingOrg.period}
                    onChange={(e) => setEditingOrg({ ...editingOrg, period: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Alamat Sekretariat</label>
                <input
                  type="text"
                  value={editingOrg.address}
                  onChange={(e) => setEditingOrg({ ...editingOrg, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingOrg(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessingOrg}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>{isProcessingOrg ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
