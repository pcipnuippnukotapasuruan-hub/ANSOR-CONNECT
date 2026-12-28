import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  Settings,
  ShieldCheck,
  Database,
  Mail,
  CheckCircle2,
  RefreshCw,
  Lock,
  ShieldAlert,
  Trash2,
  Plus,
  X,
  MapPin,
  Edit3,
  GitBranch,
} from 'lucide-react';
import { LETTER_INDEX_STANDARDS, ROOT_ORG_ID } from '../../data/organizationsData.ts';
import {
  seedInitialFirestoreData,
  purgeAllDemoData,
  saveBranchAccount,
  deleteBranchAccount,
  deleteAllBranchAccounts,
  assignPrsToPac,
} from '../../lib/dataService.ts';
import { BranchBackupRestoreCard } from '../common/BranchBackupRestoreCard.tsx';
import { PacPrAssignmentPanel } from '../common/PacPrAssignmentPanel.tsx';
import { exportFullWebsiteData } from '../../lib/backupService.ts';
import {
  buildReassignedPrPatch,
  countMembersByOrganization,
  formatOrgLevelLabel,
  getOrganizationHierarchyStats,
  getPrsForPac,
  resolvePrParentPac,
} from '../../lib/orgUtils.ts';
import { UserRole, BranchAccount, Organization, KorwilInfo, Member, OrgType } from '../../types/index.ts';

interface SettingsModuleProps {
  members?: Member[];
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({ members = [] }) => {
  const {
    currentUser,
    userProfile,
    isSuperAdmin,
    setActiveOrgId,
    overrideRole,
    setOverrideRole,
    branchAccounts,
    pendingBranchApprovals,
    allOrganizations,
    allKorwils,
    saveOrg,
    createOrg,
    deleteOrg,
    saveKorwilAction,
    renameKorwilAction,
    deleteKorwilAction,
  } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const [activeTab, setActiveTab] = useState<
    'organizations' | 'korwils' | 'indexCodes' | 'roles' | 'backup' | 'database' | 'superAdmin'
  >('organizations');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedKorwilFilter, setSelectedKorwilFilter] = useState<string>('all');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<'ALL' | OrgType>('ALL');
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);

  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [isAddOrgModalOpen, setIsAddOrgModalOpen] = useState(false);
  const [newOrgForm, setNewOrgForm] = useState<Omit<Organization, 'id' | 'updatedAt'>>({
    code: '',
    name: '',
    type: 'PR',
    parentOrgId: 'pac-panggungrejo',
    region: 'Panggungrejo',
    cityKabupaten: 'Kota Pasuruan',
    chairman: '',
    secretary: '',
    treasurer: '',
    address: '',
    phone: '',
    email: '',
    period: '2024-2026',
    status: 'active',
    memberCount: 0,
    alumniCount: 0,
    programCount: 0,
  });

  const [editingKorwil, setEditingKorwil] = useState<KorwilInfo | null>(null);
  const [korwilOldName, setKorwilOldName] = useState<string>('');
  const [isAddKorwilModalOpen, setIsAddKorwilModalOpen] = useState(false);
  const [managingPacId, setManagingPacId] = useState<string | null>(null);
  const [newKorwilForm, setNewKorwilForm] = useState<KorwilInfo>({
    id: '',
    name: '',
    coordinatorName: '',
    phone: '',
    color: 'emerald',
    description: '',
  });

  const [purgePhrase, setPurgePhrase] = useState('');
  const [isSuperProcessing, setIsSuperProcessing] = useState(false);
  const [superStatus, setSuperStatus] = useState<string | null>(null);

  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [newAccOrgId, setNewAccOrgId] = useState('pac-panggungrejo');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccPhone, setNewAccPhone] = useState('');
  const [newAccRole, setNewAccRole] = useState<BranchAccount['role']>('ADMIN_PAC');
  const [newAccConsent, setNewAccConsent] = useState(true);

  const adminEmail = currentUser?.email || 'pcipnuippnukotapasuruan@gmail.com';
  const hierarchyStats = getOrganizationHierarchyStats(allOrganizations);
  const liveMemberCountsByOrg = countMembersByOrganization(members);
  const pacList = allOrganizations.filter((o) => o.type === 'PAC');

  const handleExecutePurge = async () => {
    if (purgePhrase.trim() !== 'HAPUS-DEMO-PERMANEN') {
      showToast('Ketik frase konfirmasi "HAPUS-DEMO-PERMANEN" dengan tepat.', 'warning');
      return;
    }
    const ok = await confirmAction({
      title: 'Kosongkan Data Demo Permanen',
      message:
        `Seluruh data anggota, surat, program, talenta, dan berita demo akan dihapus permanen. Struktur PC, ${hierarchyStats.pacCount} PAC, dan ${hierarchyStats.prCount} PR tetap utuh. Lanjutkan?`,
      confirmLabel: 'Hapus Bersih Data Demo',
      tone: 'danger',
    });
    if (!ok) return;

    setIsSuperProcessing(true);
    setSuperStatus(null);
    try {
      const res = await purgeAllDemoData(adminEmail);
      setSuperStatus(res.message);
      setPurgePhrase('');
      showToast(res.message, res.success ? 'success' : 'error');
    } catch (err: any) {
      showToast('Gagal menghapus data demo: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleExportFullFromSettings = async () => {
    setIsSuperProcessing(true);
    setSuperStatus(null);
    try {
      const backup = await exportFullWebsiteData(adminEmail);
      const msg = `Cadangan penuh (${backup.counts.total} dokumen) berhasil diunduh dalam format JSON.`;
      setSuperStatus(msg);
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal mengekspor data: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleCreateBranchAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccEmail.trim() || !newAccName.trim()) {
      showToast('Email dan nama pengurus wajib diisi.', 'warning');
      return;
    }
    const org = allOrganizations.find((o) => o.id === newAccOrgId);
    if (!org) return;

    setIsSuperProcessing(true);
    try {
      const acc: BranchAccount = {
        id: `acc-${newAccOrgId}-${Date.now().toString().slice(-4)}`,
        organizationId: org.id,
        organizationName: org.name,
        email: newAccEmail.trim().toLowerCase(),
        adminName: newAccName.trim(),
        phone: newAccPhone.trim(),
        role: newAccRole,
        status: newAccConsent ? 'pending_branch_approval' : 'approved',
        requestedBy: 'Super Admin PC Kota Pasuruan',
        approvedBy: newAccConsent ? undefined : 'Super Admin PC (Langsung)',
        approvalNote: newAccConsent
          ? `Memerlukan persetujuan pengurus ${org.name}`
          : 'Disetujui langsung oleh Super Admin PC',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveBranchAccount(acc, adminEmail);
      setIsAddBranchModalOpen(false);
      setNewAccEmail('');
      setNewAccName('');
      setNewAccPhone('');
      const msg = newAccConsent
        ? `Permintaan akun untuk ${org.name} dikirim untuk persetujuan.`
        : `Akun untuk ${org.name} aktif langsung.`;
      setSuperStatus(msg);
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal membuat akun: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const filteredOrgs = allOrganizations.filter((o) => {
    if (selectedLevelFilter !== 'ALL' && o.type !== selectedLevelFilter) return false;
    if (selectedKorwilFilter !== 'all' && o.region !== selectedKorwilFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        o.name.toLowerCase().includes(term) ||
        o.cityKabupaten.toLowerCase().includes(term) ||
        o.chairman.toLowerCase().includes(term) ||
        o.code.toLowerCase().includes(term) ||
        (o.region && o.region.toLowerCase().includes(term))
      );
    }
    return true;
  });

  const handleSeedDatabase = async () => {
    setIsSeeding(true);
    setSeedResult(null);
    try {
      const res = await seedInitialFirestoreData();
      setSeedResult(res.message);
      showToast(res.message, res.success ? 'success' : 'error');
    } catch (err: any) {
      showToast('Gagal sinkronisasi: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg) return;
    setIsSuperProcessing(true);
    try {
      let orgPayload = editingOrg;
      if (editingOrg.type === 'PR' && editingOrg.parentOrgId) {
        const targetPac = pacList.find((p) => p.id === editingOrg.parentOrgId);
        if (targetPac) {
          orgPayload = { ...editingOrg, ...buildReassignedPrPatch(editingOrg, targetPac) };
        }
      }
      await saveOrg(orgPayload);
      const msg = `Data ${orgPayload.name} berhasil diperbarui.`;
      setSuperStatus(msg);
      setEditingOrg(null);
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menyimpan perubahan: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgForm.name.trim() || !newOrgForm.code.trim()) {
      showToast('Nama pimpinan dan kode wajib diisi.', 'warning');
      return;
    }
    setIsSuperProcessing(true);
    try {
      await createOrg(newOrgForm);
      const msg = `Unit pimpinan baru ${newOrgForm.name} berhasil ditambahkan.`;
      setSuperStatus(msg);
      setIsAddOrgModalOpen(false);
      showToast(msg, 'success');
      setNewOrgForm({
        code: '',
        name: '',
        type: 'PR',
        parentOrgId: 'pac-panggungrejo',
        region: allKorwils[0]?.name || 'Bugul Kidul',
        cityKabupaten: 'Kota Pasuruan',
        chairman: '',
        secretary: '',
        treasurer: '',
        address: '',
        phone: '',
        email: '',
        period: '2024-2026',
        status: 'active',
        memberCount: 0,
        alumniCount: 0,
        programCount: 0,
      });
    } catch (err: any) {
      showToast('Gagal membuat unit baru: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleDeleteOrg = async (org: Organization) => {
    const ok = await confirmAction({
      title: 'Hapus Unit Organisasi',
      message: `Yakin ingin menghapus entitas ${org.name} (${org.code}) dari database?`,
      confirmLabel: 'Hapus Unit',
      tone: 'danger',
    });
    if (!ok) return;

    setIsSuperProcessing(true);
    try {
      await deleteOrg(org.id);
      setSuperStatus(`Organisasi ${org.name} berhasil dihapus.`);
      showToast(`Organisasi ${org.name} berhasil dihapus.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus organisasi: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleSaveKorwil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKorwil || !editingKorwil.name.trim()) return;
    setIsSuperProcessing(true);
    try {
      if (korwilOldName && korwilOldName !== editingKorwil.name.trim()) {
        await renameKorwilAction(korwilOldName, editingKorwil.name.trim());
      }
      await saveKorwilAction(editingKorwil);
      const msg = `Wilayah Kecamatan "${editingKorwil.name}" berhasil diperbarui.`;
      setSuperStatus(msg);
      setEditingKorwil(null);
      setKorwilOldName('');
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menyimpan Kecamatan: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleCreateKorwil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKorwilForm.name.trim()) {
      showToast('Nama Kecamatan wajib diisi.', 'warning');
      return;
    }
    const id = `kec-${newKorwilForm.name.trim().toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    setIsSuperProcessing(true);
    try {
      await saveKorwilAction({ ...newKorwilForm, id });
      const msg = `Wilayah Kecamatan "${newKorwilForm.name}" berhasil dibuat.`;
      setSuperStatus(msg);
      setIsAddKorwilModalOpen(false);
      showToast(msg, 'success');
      setNewKorwilForm({ id: '', name: '', coordinatorName: '', phone: '', color: 'emerald', description: '' });
    } catch (err: any) {
      showToast('Gagal membuat Kecamatan: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const handleDeleteKorwil = async (k: KorwilInfo) => {
    const branches = allOrganizations.filter((o) => o.region === k.name);
    const ok = await confirmAction({
      title: `Hapus Wilayah Kecamatan "${k.name}"`,
      message:
        branches.length > 0
          ? `Terdapat ${branches.length} unit PAC/PR terhubung. Tetap lanjutkan penghapusan?`
          : `Yakin ingin menghapus data Kecamatan "${k.name}"?`,
      confirmLabel: 'Hapus Kecamatan',
      tone: 'danger',
    });
    if (!ok) return;

    setIsSuperProcessing(true);
    try {
      await deleteKorwilAction(k.id, k.name);
      setSuperStatus(`Kecamatan "${k.name}" berhasil dihapus.`);
      showToast(`Kecamatan "${k.name}" berhasil dihapus.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus Kecamatan: ' + (err.message || 'Terjadi kesalahan'), 'error');
    } finally {
      setIsSuperProcessing(false);
    }
  };

  const rolesList: { role: UserRole; title: string; desc: string }[] = [
    { role: 'SUPER_ADMIN', title: 'Super Admin PC Kota Pasuruan', desc: `Akses penuh 1 PC, ${hierarchyStats.pacCount} PAC, dan ${hierarchyStats.prCount} PR Kelurahan serta konfigurasi sistem.` },
    { role: 'ADMIN_PC', title: 'Admin PC GP ANSOR Kota Pasuruan', desc: 'Kelola data tingkat kota, persuratan resmi, serta supervisi PAC dan PR.' },
    { role: 'PENGURUS_PC', title: 'Pengurus PC', desc: 'Akses program kerja, Banser/MDS Rijalul Ansor, dan data kader tingkat kota.' },
    { role: 'ADMIN_PAC', title: 'Admin PAC (Kecamatan)', desc: 'Kelola data PAC serta seluruh PR kelurahan di wilayah kecamatannya.' },
    { role: 'PENGURUS_PAC', title: 'Pengurus PAC', desc: 'Melihat dan menjalankan program kerja tingkat kecamatan.' },
    { role: 'ADMIN_PR', title: 'Admin PR (Kelurahan)', desc: 'Kelola database kader, surat, dan program khusus Pimpinan Ranting kelurahan.' },
    { role: 'PENGURUS_PR', title: 'Pengurus PR', desc: 'Melihat dan melaksanakan kegiatan di tingkat ranting kelurahan.' },
    { role: 'ALUMNI', title: 'Alumni GP Ansor', desc: 'Akses jejaring senior dan portal karier alumni.' },
    { role: 'VIEWER', title: 'Viewer', desc: 'Hanya melihat publikasi resmi dan informasi umum.' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-6 h-6 text-slate-700" />
            <h1 className="text-xl font-bold text-slate-900">
              Pengaturan Sistem &amp; Master Data GP ANSOR Kota Pasuruan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Konfigurasi master {hierarchyStats.pcCount} PC, {hierarchyStats.pacCount} PAC Kecamatan, dan {hierarchyStats.prCount} PR Kelurahan, kode indeks surat, RBAC, dan Cloud Firestore.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSeedDatabase}
          disabled={isSeeding}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 text-amber-300 ${isSeeding ? 'animate-spin' : ''}`} />
          <span>{isSeeding ? 'Menyinkronkan...' : 'Sinkronkan Database Firestore'}</span>
        </button>
      </div>

      {superStatus && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>{superStatus}</span>
          </div>
          <button type="button" onClick={() => setSuperStatus(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {seedResult && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{seedResult}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-slate-200/80">
        {[
          { id: 'organizations', label: `Master PC/PAC/PR (${allOrganizations.length})` },
          { id: 'korwils', label: `Wilayah PAC (${allKorwils.length})` },
          { id: 'indexCodes', label: 'Kode Indeks Surat (A-L)' },
          { id: 'roles', label: 'Simulasi RBAC' },
          { id: 'database', label: 'Status Cloud & Keamanan' },
          { id: 'backup', label: 'Cadangan Unit (JSON)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.id ? 'bg-emerald-800 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('superAdmin')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'superAdmin'
                ? 'bg-amber-400 text-emerald-950 shadow-sm'
                : 'text-amber-900 bg-amber-100/70 hover:bg-amber-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Pembersihan &amp; Akun PAC/PR</span>
            {pendingBranchApprovals.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center font-black">
                {pendingBranchApprovals.length}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Tab 1: Master PC, PAC, PR */}
      {activeTab === 'organizations' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Cari PAC, PR kelurahan, ketua..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full sm:w-64 px-3.5 py-2 text-xs border border-slate-200 rounded-xl"
              />
              <select
                value={selectedLevelFilter}
                onChange={(e) => setSelectedLevelFilter(e.target.value as 'ALL' | OrgType)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white text-slate-700 font-semibold"
              >
                <option value="ALL">Semua Tingkatan ({allOrganizations.length})</option>
                <option value="PC">PC Kota ({hierarchyStats.pcCount})</option>
                <option value="PAC">PAC Kecamatan ({hierarchyStats.pacCount})</option>
                <option value="PR">PR Kelurahan ({hierarchyStats.prCount})</option>
              </select>
              <select
                value={selectedKorwilFilter}
                onChange={(e) => setSelectedKorwilFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white text-slate-700 font-semibold"
              >
                <option value="all">Semua Kecamatan</option>
                <option value="Kota Pasuruan">PC Kota Pasuruan</option>
                {allKorwils.map((k) => (
                  <option key={k.id} value={k.name}>
                    Kec. {k.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-semibold hidden xl:inline">
                Menampilkan {filteredOrgs.length} Unit
              </span>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setIsAddOrgModalOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Unit Pimpinan</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Kode &amp; Nama Pimpinan</th>
                    <th className="py-3 px-4">Tingkat &amp; Induk PAC</th>
                    <th className="py-3 px-4">Ketua &amp; Sekretaris</th>
                    <th className="py-3 px-4">Masa Khidmat</th>
                    <th className="py-3 px-4">Kader</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrgs.map((org) => {
                    const displayCount = liveMemberCountsByOrg[org.id] || 0;
                    const parentPac = org.type === 'PR' ? resolvePrParentPac(org, allOrganizations) : null;
                    const childPrCount = org.type === 'PAC' ? getPrsForPac(org.id, allOrganizations).length : 0;
                    return (
                      <tr key={org.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-100 text-emerald-800 text-[10px]">
                              {org.code}
                            </span>
                            <div>
                              <p className="font-bold text-slate-900">{org.name}</p>
                              <p className="text-[10px] text-slate-500">{org.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {formatOrgLevelLabel(org.type)} • {org.region}
                            </span>
                            {org.type === 'PAC' && (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                {childPrCount} PR
                              </span>
                            )}
                          </div>
                          {org.type === 'PR' && isSuperAdmin ? (
                            <select
                              aria-label={`Induk PAC untuk ${org.name}`}
                              disabled={isSuperProcessing}
                              value={parentPac?.id || ''}
                              onChange={async (e) => {
                                const targetPac = pacList.find((p) => p.id === e.target.value);
                                if (!targetPac || targetPac.id === parentPac?.id) return;
                                setIsSuperProcessing(true);
                                try {
                                  await assignPrsToPac([org.id], targetPac, allOrganizations, adminEmail);
                                  showToast(`${org.name} dipindahkan ke ${targetPac.name}.`, 'success');
                                } catch (err: any) {
                                  showToast('Gagal memindahkan PR: ' + (err?.message || err), 'error');
                                } finally {
                                  setIsSuperProcessing(false);
                                }
                              }}
                              className="block w-full max-w-[220px] px-2 py-1 text-[11px] font-semibold border border-slate-300 rounded-lg bg-white text-slate-800 cursor-pointer"
                            >
                              {!parentPac && <option value="">-- Pilih PAC --</option>}
                              {pacList.map((pac) => (
                                <option key={pac.id} value={pac.id}>
                                  Induk: {pac.name}
                                </option>
                              ))}
                            </select>
                          ) : org.type === 'PR' ? (
                            <p className="text-[10px] text-slate-500">
                              Induk: {parentPac?.name || 'Belum diatur'}
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-500">{org.cityKabupaten}</p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-800">Ketua: {org.chairman || '-'}</p>
                          <p className="text-[10px] text-slate-500">Sekretaris: {org.secretary || '-'}</p>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">{org.period}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {displayCount.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isSuperAdmin && org.type === 'PAC' && (
                              <button
                                type="button"
                                onClick={() => setManagingPacId(org.id)}
                                className="px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                Atur PR
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingOrg(org)}
                              className="px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-50 rounded-lg cursor-pointer"
                            >
                              Edit
                            </button>
                            {isSuperAdmin && org.id !== ROOT_ORG_ID && (
                              <button
                                type="button"
                                onClick={() => handleDeleteOrg(org)}
                                className="px-2 py-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                title="Hapus Pimpinan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Wilayah PAC */}
      {activeTab === 'korwils' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Kelola Wilayah PAC Kota Pasuruan ({hierarchyStats.pacCount} PAC &amp; {hierarchyStats.prCount} PR Kelurahan)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Tambah atau perbarui koordinator PAC dan cakupan kelurahan pada tiap kecamatan di Kota Pasuruan.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setIsAddKorwilModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kecamatan Baru</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allKorwils.map((k) => {
              const matchedPac = pacList.find(
                (p) => p.region.trim().toLowerCase() === k.name.trim().toLowerCase()
              );
              const assignedPrs = matchedPac
                ? getPrsForPac(matchedPac.id, allOrganizations)
                : allOrganizations.filter(
                    (o) =>
                      o.type === 'PR' &&
                      o.region?.toLowerCase() === k.name.toLowerCase() &&
                      !resolvePrParentPac(o, allOrganizations)
                  );
              const assignedUnitIds = new Set<string>(assignedPrs.map((p) => p.id));
              if (matchedPac) assignedUnitIds.add(matchedPac.id);
              const totalRealMembers = members.filter((m) =>
                assignedUnitIds.has(m.organizationId)
              ).length;

              return (
                <div key={k.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 uppercase">
                        Kec. {k.name}
                      </span>
                      <h4 className="font-bold text-slate-900 text-base mt-2">
                        {matchedPac?.name || `PAC GP ANSOR ${k.name}`}
                      </h4>
                      {k.description && <p className="text-xs text-slate-600 mt-1">{k.description}</p>}
                    </div>
                    {isSuperAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingKorwil(k);
                            setKorwilOldName(k.name);
                          }}
                          className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteKorwil(k)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Koordinator PAC:</span>
                      <span className="font-bold text-slate-900">{k.coordinatorName || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Jumlah Pimpinan Ranting:</span>
                      <span className="font-bold text-slate-900">{assignedPrs.length} PR Kelurahan</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Kader Terdata (Real):</span>
                      <span className="font-bold text-emerald-800">{totalRealMembers} Kader</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {assignedPrs.length === 0 ? (
                      <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium">
                        Belum ada PR terhubung — klik Kelola PR untuk memindahkan atau menambahkan PR.
                      </span>
                    ) : (
                      assignedPrs.map((b) => (
                        <span key={b.id} className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-700">
                          {b.name.replace('PR GP ANSOR ', '')}
                        </span>
                      ))
                    )}
                  </div>

                  {isSuperAdmin && matchedPac && (
                    <button
                      type="button"
                      onClick={() => setManagingPacId(matchedPac.id)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <GitBranch className="w-3.5 h-3.5 text-amber-300" />
                      <span>Kelola PR di {matchedPac.name}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Indeks Surat */}
      {activeTab === 'indexCodes' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Pedoman Standar Kode Indeks Persuratan GP ANSOR</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Standar kode indeks resmi yang digunakan oleh AI Smart Letter Reader dan penomoran surat PC, PAC, dan PR Kota Pasuruan.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {LETTER_INDEX_STANDARDS.map((idx) => (
              <div key={idx.code} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-emerald-800 text-amber-300 font-black flex items-center justify-center font-mono text-xs shrink-0">
                    {idx.code}
                  </span>
                  <h4 className="font-bold text-slate-900 text-xs">{idx.label}</h4>
                </div>
                <p className="text-slate-600 text-[11px] pt-1">{idx.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Simulasi RBAC */}
      {activeTab === 'roles' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Simulasi Hak Akses Organisasi (RBAC Simulator)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Uji antarmuka dari sudut pandang peran PC, PAC, maupun PR untuk memverifikasi isolasi data.
              </p>
            </div>
            {overrideRole && (
              <button
                type="button"
                onClick={() => setOverrideRole(null)}
                className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
              >
                Reset ke Role Asli
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rolesList.map((r) => {
              const isSelected = (overrideRole || userProfile?.role) === r.role;
              return (
                <div
                  key={r.role}
                  className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                    isSelected ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <ShieldCheck className={`w-4 h-4 ${isSelected ? 'text-emerald-700' : 'text-slate-400'}`} />
                      <h4 className="font-bold text-slate-900 text-xs">{r.title}</h4>
                      {isSelected && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-800 text-white">Aktif</span>
                      )}
                    </div>
                    <p className="text-slate-600 text-[11px]">{r.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOverrideRole(r.role)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                      isSelected ? 'bg-emerald-800 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    Pilih Role
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Cloud Status */}
      {activeTab === 'database' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-800" />
            <h3 className="font-bold text-slate-900 text-sm">Status Infrastruktur Cloud &amp; Keamanan</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Cloud Firestore Database
              </p>
              <p className="text-slate-600 break-all">
                Project ID: <code className="font-mono bg-white px-1.5 py-0.5 rounded border">{firebaseConfig.projectId}</code>
              </p>
              <p className="text-slate-600 break-all">
                ID Database: <code className="font-mono bg-white px-1.5 py-0.5 rounded border">{firebaseConfig.firestoreDatabaseId}</code>
              </p>
              <p className="text-slate-600">
                Status: <span className="font-bold text-emerald-700">Tersinkronisasi Realtime</span>
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-slate-800 flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-600" />
                Firestore Security Rules
              </p>
              <p className="text-slate-600">
                Versi Rules: <span className="font-mono bg-white px-1.5 py-0.5 rounded border">rules_version = &apos;2&apos;</span>
              </p>
              <p className="text-slate-600">
                Status Aturan: <span className="font-bold text-emerald-700">Hardened ABAC &amp; Zero-Trust</span>
              </p>
              <p className="text-slate-600">
                Hierarki Aktif: <span className="font-semibold text-slate-800">{hierarchyStats.pcCount} PC · {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Backup */}
      {activeTab === 'backup' && <BranchBackupRestoreCard />}

      {/* Tab 7: Super Admin Pembersihan & Akun */}
      {isSuperAdmin && activeTab === 'superAdmin' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-black">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Pembersihan Sistem &amp; Cadangan JSON</h3>
                  <p className="text-xs text-slate-500">
                    Menjamin database siap dipakai seluruh PAC dan PR Kelurahan tanpa sisa data simulasi.
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 uppercase">
                Super Admin Only
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-3 flex flex-col justify-between">
                <div>
                  <h4 className="font-bold text-xs flex items-center gap-1.5 text-rose-950">
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    <span>Kosongkan Seluruh Data Demo Transaksional</span>
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Menghapus data demo tanpa mengubah struktur 1 PC, {hierarchyStats.pacCount} PAC, dan {hierarchyStats.prCount} PR.
                  </p>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Ketik HAPUS-DEMO-PERMANEN"
                    value={purgePhrase}
                    onChange={(e) => setPurgePhrase(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-lg font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleExecutePurge}
                    disabled={isSuperProcessing || purgePhrase.trim() !== 'HAPUS-DEMO-PERMANEN'}
                    className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
                  >
                    {isSuperProcessing ? 'Menghapus...' : 'Hapus Bersih Data Demo'}
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3 flex flex-col justify-between">
                <div>
                  <h4 className="font-bold text-xs flex items-center gap-1.5 text-emerald-950">
                    <Database className="w-4 h-4 text-emerald-700" />
                    <span>Cadangan Penuh Seluruh Website (JSON)</span>
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Unduh seluruh koleksi database PC, {hierarchyStats.pacCount} PAC, dan {hierarchyStats.prCount} PR dalam satu berkas JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportFullFromSettings}
                  disabled={isSuperProcessing}
                  className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
                >
                  {isSuperProcessing ? 'Menyiapkan Cadangan...' : 'Unduh Cadangan JSON Website'}
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-emerald-700" />
                  <span>Akses Email Terdaftar PAC &amp; Pimpinan Ranting</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kelola daftar email resmi pengurus PAC dan PR yang diotorisasi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {branchAccounts.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: `Hapus Semua (${branchAccounts.length}) Whitelist Email?`,
                        message:
                          'Seluruh daftar email PAC & PR akan dihapus permanen dari Firestore dan tidak akan kembali otomatis.',
                        confirmLabel: 'Hapus Semua',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      setIsSuperProcessing(true);
                      try {
                        const count = await deleteAllBranchAccounts(adminEmail);
                        const msg = `Seluruh ${count} whitelist email berhasil dihapus permanen.`;
                        setSuperStatus(msg);
                        showToast(msg, 'success');
                      } catch (err: any) {
                        showToast('Gagal menghapus whitelist: ' + (err?.message || err), 'error');
                      } finally {
                        setIsSuperProcessing(false);
                      }
                    }}
                    disabled={isSuperProcessing}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Semua ({branchAccounts.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsAddBranchModalOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>Atur Email Akun Unit</span>
                </button>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Unit Organisasi</th>
                      <th className="py-2.5 px-3">Email Terdaftar</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {branchAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          Daftar whitelist email kosong (bersih dari data demo).
                        </td>
                      </tr>
                    ) : (
                      branchAccounts.map((acc) => (
                        <tr key={acc.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3">
                            <p className="font-bold text-slate-800">{acc.organizationName}</p>
                            <span className="text-[10px] text-slate-500 font-mono">{acc.organizationId}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-mono font-semibold text-slate-800">{acc.email}</p>
                            <p className="text-[10px] text-slate-500">{acc.adminName} • {acc.role}</p>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                acc.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : acc.status === 'pending_branch_approval'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {acc.status === 'approved'
                                ? 'Aktif'
                                : acc.status === 'pending_branch_approval'
                                ? 'Menunggu'
                                : 'Ditolak'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setActiveOrgId(acc.organizationId)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold cursor-pointer"
                              >
                                Tinjau Unit
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus ${acc.email}`}
                                onClick={async () => {
                                  const ok = await confirmAction({
                                    title: 'Hapus Email Whitelist?',
                                    message: `Hapus permanen ${acc.email} dari ${acc.organizationName}?`,
                                    confirmLabel: 'Hapus',
                                    tone: 'danger',
                                  });
                                  if (!ok) return;
                                  setIsSuperProcessing(true);
                                  try {
                                    await deleteBranchAccount(acc.id, adminEmail);
                                    showToast(`Email ${acc.email} berhasil dihapus permanen.`, 'success');
                                  } catch (err: any) {
                                    showToast('Gagal menghapus email: ' + (err?.message || err), 'error');
                                  } finally {
                                    setIsSuperProcessing(false);
                                  }
                                }}
                                disabled={isSuperProcessing}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Add Branch Account */}
      {isAddBranchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Atur Email Akses Pimpinan PAC / PR</h3>
              <button type="button" onClick={() => setIsAddBranchModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBranchAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Unit Pimpinan</label>
                <select
                  value={newAccOrgId}
                  onChange={(e) => {
                    const org = allOrganizations.find((o) => o.id === e.target.value);
                    setNewAccOrgId(e.target.value);
                    if (org?.type === 'PR') setNewAccRole('ADMIN_PR');
                    else if (org?.type === 'PAC') setNewAccRole('ADMIN_PAC');
                    else setNewAccRole('ADMIN_PC');
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  {allOrganizations.map((org) => (
                    <option key={org.id} value={org.id}>{org.name} ({org.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Email Google Pengurus</label>
                <input
                  type="email"
                  required
                  value={newAccEmail}
                  onChange={(e) => setNewAccEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Pengurus</label>
                  <input
                    type="text"
                    required
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Peran</label>
                  <select
                    value={newAccRole}
                    onChange={(e) => setNewAccRole(e.target.value as BranchAccount['role'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="ADMIN_PC">Admin PC</option>
                    <option value="PENGURUS_PC">Pengurus PC</option>
                    <option value="ADMIN_PAC">Admin PAC</option>
                    <option value="PENGURUS_PAC">Pengurus PAC</option>
                    <option value="ADMIN_PR">Admin PR</option>
                    <option value="PENGURUS_PR">Pengurus PR</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={newAccPhone}
                  onChange={(e) => setNewAccPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="consentCheckSettings"
                  checked={newAccConsent}
                  onChange={(e) => setNewAccConsent(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-800"
                />
                <label htmlFor="consentCheckSettings" className="text-[11px] text-amber-950 cursor-pointer">
                  Minta persetujuan unit pimpinan sebelum diaktifkan.
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setIsAddBranchModalOpen(false)} className="px-4 py-2 text-slate-600">
                  Batal
                </button>
                <button type="submit" disabled={isSuperProcessing} className="px-5 py-2 rounded-xl bg-emerald-800 text-white font-bold">
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Organisasi */}
      {editingOrg && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Edit Data {editingOrg.name}</h3>
              <button type="button" onClick={() => setEditingOrg(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveOrg} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Pimpinan</label>
                  <input
                    type="text"
                    required
                    value={editingOrg.name}
                    onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Unit</label>
                  <input
                    type="text"
                    required
                    value={editingOrg.code}
                    onChange={(e) => setEditingOrg({ ...editingOrg, code: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>
              {editingOrg.type === 'PR' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Induk PAC (Tentukan PR Masuk PAC Mana) *
                  </label>
                  <select
                    value={resolvePrParentPac(editingOrg, allOrganizations)?.id || ''}
                    onChange={(e) => {
                      const targetPac = pacList.find((p) => p.id === e.target.value);
                      if (targetPac) {
                        setEditingOrg({
                          ...editingOrg,
                          ...buildReassignedPrPatch(editingOrg, targetPac),
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border border-emerald-300 rounded-xl bg-emerald-50/40 font-semibold text-slate-900"
                  >
                    {pacList.map((pac) => (
                      <option key={pac.id} value={pac.id}>
                        {pac.name} (Kec. {pac.region})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kecamatan</label>
                  <select
                    value={editingOrg.region}
                    onChange={(e) => {
                      const nextRegion = e.target.value;
                      if (editingOrg.type === 'PR') {
                        const matchingPac = pacList.find((p) => p.region === nextRegion);
                        if (matchingPac) {
                          setEditingOrg({
                            ...editingOrg,
                            ...buildReassignedPrPatch(editingOrg, matchingPac),
                          });
                          return;
                        }
                      }
                      setEditingOrg({ ...editingOrg, region: nextRegion });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-white"
                  >
                    <option value="Kota Pasuruan">Kota Pasuruan</option>
                    {allKorwils.map((k) => (
                      <option key={k.id} value={k.name}>Kec. {k.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Wilayah Administratif</label>
                  <input
                    type="text"
                    value={editingOrg.cityKabupaten}
                    onChange={(e) => setEditingOrg({ ...editingOrg, cityKabupaten: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ketua</label>
                  <input
                    type="text"
                    value={editingOrg.chairman}
                    onChange={(e) => setEditingOrg({ ...editingOrg, chairman: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sekretaris</label>
                  <input
                    type="text"
                    value={editingOrg.secretary}
                    onChange={(e) => setEditingOrg({ ...editingOrg, secretary: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat Sekretariat</label>
                <textarea
                  rows={2}
                  value={editingOrg.address}
                  onChange={(e) => setEditingOrg({ ...editingOrg, address: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Resmi</label>
                  <input
                    type="email"
                    value={editingOrg.email}
                    onChange={(e) => setEditingOrg({ ...editingOrg, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Masa Khidmat</label>
                  <input
                    type="text"
                    value={editingOrg.period}
                    onChange={(e) => setEditingOrg({ ...editingOrg, period: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setEditingOrg(null)} className="px-4 py-2 text-slate-600">Batal</button>
                <button type="submit" disabled={isSuperProcessing} className="px-5 py-2 rounded-xl bg-emerald-800 text-white font-bold">
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kelola & Petakan PR ke PAC */}
      {managingPacId && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full p-5 sm:p-7 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                    Kelola &amp; Petakan PR ke PAC Kecamatan
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tentukan PR kelurahan yang masuk ke PAC Bangilan maupun PAC lainnya.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal kelola PR per PAC"
                onClick={() => setManagingPacId(null)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <PacPrAssignmentPanel
              allOrganizations={allOrganizations}
              adminEmail={adminEmail}
              initialPacId={managingPacId}
              members={members}
              compactHeader
            />
          </div>
        </div>
      )}

      {/* Modal Tambah Unit */}
      {isAddOrgModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Tambah Unit Pimpinan Baru</h3>
              <button type="button" onClick={() => setIsAddOrgModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrg} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tingkatan Unit *</label>
                  <select
                    value={newOrgForm.type}
                    onChange={(e) => {
                      const nextType = e.target.value as OrgType;
                      setNewOrgForm({
                        ...newOrgForm,
                        type: nextType,
                        parentOrgId: nextType === 'PR' ? pacList[0]?.id || 'pac-panggungrejo' : ROOT_ORG_ID,
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-white font-semibold"
                  >
                    <option value="PR">PR (Pimpinan Ranting)</option>
                    <option value="PAC">PAC (Pimpinan Anak Cabang)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Induk Organisasi</label>
                  <select
                    value={newOrgForm.parentOrgId || ROOT_ORG_ID}
                    onChange={(e) => {
                      const nextParentId = e.target.value;
                      const chosenPac = pacList.find((p) => p.id === nextParentId);
                      setNewOrgForm({
                        ...newOrgForm,
                        parentOrgId: nextParentId,
                        region: chosenPac ? chosenPac.region : newOrgForm.region,
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-white"
                  >
                    <option value={ROOT_ORG_ID}>PC GP ANSOR Kota Pasuruan</option>
                    {pacList.map((pac) => (
                      <option key={pac.id} value={pac.id}>{pac.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Unit *</label>
                  <input
                    type="text"
                    required
                    value={newOrgForm.name}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Unit *</label>
                  <input
                    type="text"
                    required
                    value={newOrgForm.code}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, code: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kecamatan</label>
                  <select
                    value={newOrgForm.region}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, region: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl bg-white"
                  >
                    {allKorwils.map((k) => (
                      <option key={k.id} value={k.name}>Kec. {k.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kelurahan / Kota</label>
                  <input
                    type="text"
                    value={newOrgForm.cityKabupaten}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, cityKabupaten: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ketua</label>
                  <input
                    type="text"
                    value={newOrgForm.chairman}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, chairman: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sekretaris</label>
                  <input
                    type="text"
                    value={newOrgForm.secretary}
                    onChange={(e) => setNewOrgForm({ ...newOrgForm, secretary: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setIsAddOrgModalOpen(false)} className="px-4 py-2 text-slate-600">Batal</button>
                <button type="submit" disabled={isSuperProcessing} className="px-5 py-2 rounded-xl bg-emerald-800 text-white font-bold">
                  Tambahkan Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit / Tambah Kecamatan */}
      {(editingKorwil || isAddKorwilModalOpen) && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingKorwil ? 'Edit Wilayah Kecamatan' : 'Tambah Wilayah Kecamatan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingKorwil(null);
                  setIsAddKorwilModalOpen(false);
                }}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={editingKorwil ? handleSaveKorwil : handleCreateKorwil} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Kecamatan *</label>
                <input
                  type="text"
                  required
                  value={editingKorwil ? editingKorwil.name : newKorwilForm.name}
                  onChange={(e) =>
                    editingKorwil
                      ? setEditingKorwil({ ...editingKorwil, name: e.target.value })
                      : setNewKorwilForm({ ...newKorwilForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Koordinator PAC</label>
                  <input
                    type="text"
                    value={editingKorwil ? editingKorwil.coordinatorName || '' : newKorwilForm.coordinatorName || ''}
                    onChange={(e) =>
                      editingKorwil
                        ? setEditingKorwil({ ...editingKorwil, coordinatorName: e.target.value })
                        : setNewKorwilForm({ ...newKorwilForm, coordinatorName: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kontak / WA</label>
                  <input
                    type="text"
                    value={editingKorwil ? editingKorwil.phone || '' : newKorwilForm.phone || ''}
                    onChange={(e) =>
                      editingKorwil
                        ? setEditingKorwil({ ...editingKorwil, phone: e.target.value })
                        : setNewKorwilForm({ ...newKorwilForm, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Cakupan Kelurahan</label>
                <textarea
                  rows={2}
                  value={editingKorwil ? editingKorwil.description || '' : newKorwilForm.description || ''}
                  onChange={(e) =>
                    editingKorwil
                      ? setEditingKorwil({ ...editingKorwil, description: e.target.value })
                      : setNewKorwilForm({ ...newKorwilForm, description: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingKorwil(null);
                    setIsAddKorwilModalOpen(false);
                  }}
                  className="px-4 py-2 text-slate-600"
                >
                  Batal
                </button>
                <button type="submit" disabled={isSuperProcessing} className="px-5 py-2 rounded-xl bg-emerald-800 text-white font-bold">
                  {editingKorwil ? 'Simpan Kecamatan' : 'Tambahkan Kecamatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
