import React, { useState, useRef, useMemo } from 'react';
import { useAuth, SUPER_ADMIN_EMAILS } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  ShieldAlert,
  Trash2,
  Mail,
  Check,
  X,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Search,
  UserCheck,
  Plus,
  Send,
  Lock,
  Phone,
  ShieldCheck,
  Eye,
  SlidersHorizontal,
  Info,
  Database,
  ArrowLeft,
  CheckCircle,
  UserPlus,
  Download,
  Upload,
  FileJson,
  Edit3,
  GitBranch,
} from 'lucide-react';
import {
  purgeAllDemoData,
  saveBranchAccount,
  updateBranchAccountApproval,
  deleteBranchAccount,
  deleteBranchAccountsBatch,
  deleteAllBranchAccounts,
  isLegacyDemoBranchAccount,
  deleteUserRecord,
} from '../../lib/dataService.ts';
import {
  exportFullWebsiteData,
  importFullWebsiteData,
  FullWebsiteBackupData,
} from '../../lib/backupService.ts';
import {
  formatRoleLabel,
  formatOrgLevelLabel,
  getOrganizationHierarchyStats,
  getPrsForPac,
  resolvePrParentPac,
} from '../../lib/orgUtils.ts';
import { PacPrAssignmentPanel } from '../common/PacPrAssignmentPanel.tsx';
import { ANSOR_LOGO_PATH, ROOT_ORG_ID } from '../../data/organizationsData.ts';
import { BranchAccount, UserProfile, UserRole } from '../../types/index.ts';

interface SuperAdminPageProps {
  onNavigateToDashboard?: () => void;
}

export const SuperAdminPage: React.FC<SuperAdminPageProps> = ({ onNavigateToDashboard }) => {
  const {
    isSuperAdmin,
    currentUser,
    allOrganizations,
    branchAccounts,
    pendingBranchApprovals,
    allUsers,
    pendingUserApprovals,
    approveUser,
    rejectUser,
    activeOrgId,
    setActiveOrgId,
    isViewingAsBranch,
    resetToRootView,
  } = useAuth();
  const { showToast, confirmAction, promptAction } = useFeedback();

  const [activeTab, setActiveTab] = useState<
    'user_approvals' | 'accounts' | 'approvals' | 'org_mapping' | 'branch_view' | 'purge'
  >('user_approvals');

  const [purgeSafetyPhrase, setPurgeSafetyPhrase] = useState('');
  const [purgeIncludeWhitelist, setPurgeIncludeWhitelist] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isExportingFull, setIsExportingFull] = useState(false);
  const [isImportingFull, setIsImportingFull] = useState(false);
  const [fullBackupPreview, setFullBackupPreview] = useState<FullWebsiteBackupData | null>(null);
  const [fullRestoreMode, setFullRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [fullRestorePhrase, setFullRestorePhrase] = useState('');
  const fullFileInputRef = useRef<HTMLInputElement | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [editingAccount, setEditingAccount] = useState<BranchAccount | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [selectedOrgForAccount, setSelectedOrgForAccount] = useState<string>('pac-panggungrejo');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountAdminName, setAccountAdminName] = useState('');
  const [accountPhone, setAccountPhone] = useState('');
  const [accountRole, setAccountRole] = useState<BranchAccount['role']>('ADMIN_PAC');
  const [accountNote, setAccountNote] = useState('');
  const [requireBranchConsent, setRequireBranchConsent] = useState(true);

  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userToApprove, setUserToApprove] = useState<UserProfile | null>(null);
  const [assignOrgId, setAssignOrgId] = useState<string>('pac-panggungrejo');
  const [assignRole, setAssignRole] = useState<UserRole>('ADMIN_PAC');

  const [unitSearch, setUnitSearch] = useState('');
  const [unitLevelFilter, setUnitLevelFilter] = useState<'ALL' | 'PC' | 'PAC' | 'PR'>('ALL');

  const hierarchyStats = useMemo(
    () => getOrganizationHierarchyStats(allOrganizations),
    [allOrganizations]
  );

  const pcOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PC'), [allOrganizations]);
  const pacOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PAC'), [allOrganizations]);
  const prOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PR'), [allOrganizations]);

  if (!isSuperAdmin) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4 bg-white rounded-3xl border border-rose-200 shadow-sm mt-12">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">Akses Terbatas: Khusus Super Admin</h2>
        <p className="text-sm text-slate-600">
          Halaman ini dikhususkan bagi Administrator Tertinggi PC GP ANSOR Kota Pasuruan untuk mengelola otorisasi akun {hierarchyStats.pacCount} PAC, {hierarchyStats.prCount} Pimpinan Ranting Kelurahan, dan pemeliharaan sistem.
        </p>
      </div>
    );
  }

  const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];

  const handlePurgeAllData = async () => {
    if (purgeSafetyPhrase.trim() !== 'HAPUS-DEMO-PERMANEN') {
      showToast('Ketik frase konfirmasi "HAPUS-DEMO-PERMANEN" dengan tepat.', 'warning');
      return;
    }

    const confirmed = await confirmAction({
      title: 'Hapus Seluruh Data Demo?',
      message: purgeIncludeWhitelist
        ? `Seluruh data kader simulasi, surat demo, program kerja, talenta, berita demo, DAN seluruh whitelist email PAC/PR akan dihapus permanen. Struktur PC, ${hierarchyStats.pacCount} PAC, dan ${hierarchyStats.prCount} PR tetap utuh.`
        : `Seluruh data kader simulasi, surat demo, program kerja, talenta, dan berita demo akan dihapus permanen. Struktur PC, ${hierarchyStats.pacCount} PAC, dan ${hierarchyStats.prCount} PR tetap utuh.`,
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const res = await purgeAllDemoData(adminEmail, {
        includeBranchAccounts: purgeIncludeWhitelist,
      });
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setPurgeSafetyPhrase('');
        setSelectedAccountIds([]);
        showToast(res.message, 'success');
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal menghapus data demo.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExportFullWebsite = async () => {
    setIsExportingFull(true);
    setStatusMessage(null);
    try {
      const backup = await exportFullWebsiteData(adminEmail);
      const msg = `Cadangan penuh ANSOR CONNECT (${backup.counts.total} dokumen) berhasil diekspor ke JSON.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Gagal mengekspor data website: ' + (err?.message || err),
      });
    } finally {
      setIsExportingFull(false);
    }
  };

  const handleFullBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text) as FullWebsiteBackupData;
        if (parsed.type !== 'FULL_WEBSITE_BACKUP' || !parsed.data) {
          throw new Error('Format berkas bukan cadangan penuh website ANSOR CONNECT.');
        }
        setFullBackupPreview(parsed);
      } catch (err: any) {
        setStatusMessage({
          type: 'error',
          text: 'Format berkas tidak valid: ' + (err?.message || 'Bukan file JSON cadangan website.'),
        });
        setFullBackupPreview(null);
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteFullRestore = async () => {
    if (!fullBackupPreview) return;

    if (fullRestorePhrase.trim() !== 'PULIHKAN-SEMUA-DATA') {
      showToast('Ketik frase konfirmasi "PULIHKAN-SEMUA-DATA" dengan tepat.', 'warning');
      return;
    }

    if (fullRestoreMode === 'replace') {
      const confirmed = await confirmAction({
        title: 'Konfirmasi Ganti Total Database',
        message:
          'Mode "Ganti Total" akan membersihkan seluruh data transaksional lama sebelum memulihkan dari berkas JSON ini. Lanjutkan?',
        confirmLabel: 'Ya, Ganti Total',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setIsImportingFull(true);
    setStatusMessage(null);
    try {
      const res = await importFullWebsiteData(fullBackupPreview, adminEmail, fullRestoreMode);
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setFullBackupPreview(null);
        setFullRestorePhrase('');
        if (fullFileInputRef.current) fullFileInputRef.current.value = '';
        showToast(res.message, 'success');
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Gagal memulihkan seluruh data website: ' + (err?.message || err),
      });
    } finally {
      setIsImportingFull(false);
    }
  };

  const handleConfirmUserApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToApprove) return;

    setIsProcessing(true);
    try {
      const org = allOrganizations.find((o) => o.id === assignOrgId) || allOrganizations[0];
      await approveUser(userToApprove.uid, assignRole, org.id, org.name, org.type);
      const msg = `Akses akun ${userToApprove.email} disetujui untuk ${org.name} (${formatRoleLabel(assignRole)}).`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
      setUserToApprove(null);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: 'Gagal menyetujui akun: ' + (err?.message || err) });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectUser = async (user: UserProfile) => {
    const reason = await promptAction({
      title: 'Tolak / Cabut Akses Akun',
      message: `Masukkan alasan penolakan atau pencabutan akses untuk ${user.email}:`,
      placeholder: 'Permohonan ditolak oleh Super Admin PC.',
      defaultValue: 'Permohonan ditolak oleh Super Admin PC.',
      confirmLabel: 'Tolak Akun',
    });
    if (!reason) return;

    setIsProcessing(true);
    try {
      await rejectUser(user.uid, reason);
      const msg = `Permohonan atau akses akun ${user.email} telah ditolak.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'info');
    } catch (err: any) {
      showToast('Gagal memproses penolakan akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteUserRecord = async (user: UserProfile) => {
    const confirmed = await confirmAction({
      title: 'Hapus Permanen Data Akun?',
      message: `Data profil pengguna ${user.email} akan dihapus permanen dari database. Jika ia login lagi, statusnya akan kembali menjadi Menunggu Verifikasi. Lanjutkan?`,
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsProcessing(true);
    try {
      await deleteUserRecord(user.uid, user.email, adminEmail);
      const msg = `Data akun ${user.email} berhasil dihapus permanen.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus data akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const openAddAccountModal = () => {
    setEditingAccount(null);
    setSelectedOrgForAccount(pacOrgs[0]?.id || 'pac-panggungrejo');
    setAccountEmail('');
    setAccountAdminName('');
    setAccountPhone('');
    setAccountRole('ADMIN_PAC');
    setAccountNote('');
    setRequireBranchConsent(false);
    setIsAccountModalOpen(true);
  };

  const openEditAccountModal = (acc: BranchAccount) => {
    setEditingAccount(acc);
    setSelectedOrgForAccount(acc.organizationId);
    setAccountEmail(acc.email);
    setAccountAdminName(acc.adminName);
    setAccountPhone(acc.phone || '');
    setAccountRole(acc.role);
    setAccountNote(acc.approvalNote || '');
    setRequireBranchConsent(acc.status === 'pending_branch_approval');
    setIsAccountModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountEmail.trim() || !accountAdminName.trim()) {
      showToast('Email dan Nama Pengurus wajib diisi.', 'warning');
      return;
    }

    const org = allOrganizations.find((o) => o.id === selectedOrgForAccount);
    if (!org) return;

    setIsProcessing(true);
    try {
      const targetAccount: BranchAccount = {
        id: editingAccount?.id || `acc-${selectedOrgForAccount}-${Date.now().toString().slice(-4)}`,
        organizationId: org.id,
        organizationName: org.name,
        email: accountEmail.trim().toLowerCase(),
        adminName: accountAdminName.trim(),
        phone: accountPhone.trim(),
        role: accountRole,
        status: requireBranchConsent ? 'pending_branch_approval' : 'approved',
        requestedBy: editingAccount?.requestedBy || `Super Admin PC (${currentUser?.displayName || 'Admin PC'})`,
        approvedBy: requireBranchConsent ? undefined : 'Super Admin PC (Otorisasi Langsung)',
        approvalNote:
          accountNote.trim() ||
          (requireBranchConsent
            ? 'Diajukan Super Admin PC untuk persetujuan unit PAC/Ranting'
            : 'Disetujui langsung oleh Super Admin PC'),
        createdAt: editingAccount?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveBranchAccount(targetAccount, adminEmail);
      setIsAccountModalOpen(false);
      setEditingAccount(null);
      setAccountEmail('');
      setAccountAdminName('');
      setAccountPhone('');
      setAccountNote('');
      const msg = editingAccount
        ? `Whitelist email ${org.name} berhasil diperbarui.`
        : requireBranchConsent
        ? `Akun ${org.name} diajukan! Permintaan persetujuan dikirim ke unit terkait.`
        : `Akun ${org.name} berhasil diaktifkan langsung oleh Super Admin PC.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal menyimpan akun unit.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSuperAdminApproveBranchAcc = async (acc: BranchAccount) => {
    try {
      setIsProcessing(true);
      await updateBranchAccountApproval(
        acc.id,
        'approved',
        `Super Admin PC (${currentUser?.displayName || 'Admin PC'})`,
        adminEmail,
        'Disetujui langsung oleh Super Admin PC GP ANSOR Kota Pasuruan'
      );
      const msg = `Akun ${acc.email} untuk ${acc.organizationName} telah diaktifkan.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menyetujui akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSuperAdminRejectBranchAcc = async (acc: BranchAccount) => {
    const reason = await promptAction({
      title: 'Tolak Pengajuan Akun Unit',
      message: `Masukkan alasan penolakan akun ${acc.email}:`,
      placeholder: 'Data pengurus belum sesuai SK terbaru.',
      confirmLabel: 'Tolak',
    });
    if (!reason) return;

    try {
      setIsProcessing(true);
      await updateBranchAccountApproval(acc.id, 'rejected', 'Super Admin PC', adminEmail, reason);
      setStatusMessage({ type: 'success', text: `Akun ${acc.email} ditolak.` });
      showToast(`Akun ${acc.email} ditolak.`, 'info');
    } catch (err: any) {
      showToast('Gagal menolak akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAccount = async (acc: BranchAccount) => {
    const confirmed = await confirmAction({
      title: 'Cabut Hak Akses Email Unit?',
      message: `Email ${acc.email} tidak akan bisa lagi masuk otomatis ke ${acc.organizationName}. Lanjutkan?`,
      confirmLabel: 'Hapus Izin',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsProcessing(true);
      await deleteBranchAccount(acc.id, adminEmail);
      setSelectedAccountIds((prev) => prev.filter((id) => id !== acc.id));
      const msg = `Akses email ${acc.email} berhasil dihapus permanen dari ${acc.organizationName}.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const legacyDemoAccounts = branchAccounts.filter((acc) => isLegacyDemoBranchAccount(acc));

  const handleDeleteSelectedAccounts = async () => {
    if (selectedAccountIds.length === 0) return;
    const confirmed = await confirmAction({
      title: `Hapus ${selectedAccountIds.length} Email Whitelist Terpilih?`,
      message: `${selectedAccountIds.length} email yang dicentang akan dihapus permanen dari Cloud Firestore dan tidak akan muncul kembali.`,
      confirmLabel: 'Hapus Terpilih',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsProcessing(true);
      const count = await deleteBranchAccountsBatch(
        selectedAccountIds,
        adminEmail,
        'Hapus pilihan whitelist email PAC/PR'
      );
      setSelectedAccountIds([]);
      const msg = `${count} email whitelist berhasil dihapus permanen.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus whitelist terpilih: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAllDemoAccounts = async () => {
    if (legacyDemoAccounts.length === 0) {
      showToast('Tidak ada email demo bawaan yang tersisa.', 'info');
      return;
    }
    const confirmed = await confirmAction({
      title: `Hapus ${legacyDemoAccounts.length} Email Demo?`,
      message:
        'Semua email bawaan / demo (@ansorkotapasuruan.or.id) akan dihapus permanen dari database dan tidak akan muncul kembali saat halaman dimuat ulang.',
      confirmLabel: 'Hapus Semua Demo',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsProcessing(true);
      const count = await deleteBranchAccountsBatch(
        legacyDemoAccounts.map((a) => a.id),
        adminEmail,
        'Pembersihan email whitelist demo bawaan'
      );
      setSelectedAccountIds([]);
      const msg = `${count} email whitelist demo berhasil dihapus permanen.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus email demo: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAllAccounts = async () => {
    if (branchAccounts.length === 0) return;
    const confirmed = await confirmAction({
      title: `Hapus SEMUA (${branchAccounts.length}) Whitelist Email?`,
      message:
        'Seluruh daftar email PAC & PR akan dikosongkan permanen dari Cloud Firestore. Data tidak akan kembali otomatis setelah refresh.',
      confirmLabel: 'Kosongkan Whitelist',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsProcessing(true);
      const count = await deleteAllBranchAccounts(adminEmail);
      setSelectedAccountIds([]);
      const msg = `Seluruh ${count} email whitelist berhasil dihapus permanen dari Firestore.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal mengosongkan whitelist: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredAccounts = branchAccounts.filter((acc) => {
    if (filterStatus !== 'all' && acc.status !== filterStatus) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        acc.organizationName.toLowerCase().includes(term) ||
        acc.email.toLowerCase().includes(term) ||
        acc.adminName.toLowerCase().includes(term) ||
        acc.organizationId.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const allFilteredSelected =
    filteredAccounts.length > 0 &&
    filteredAccounts.every((acc) => selectedAccountIds.includes(acc.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredIds = new Set(filteredAccounts.map((a) => a.id));
      setSelectedAccountIds((prev) => prev.filter((id) => !filteredIds.has(id)));
    } else {
      const merged = new Set([...selectedAccountIds, ...filteredAccounts.map((a) => a.id)]);
      setSelectedAccountIds(Array.from(merged));
    }
  };

  const toggleSelectAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredUnits = allOrganizations.filter((org) => {
    if (unitLevelFilter !== 'ALL' && org.type !== unitLevelFilter) return false;
    if (unitSearch.trim()) {
      const q = unitSearch.toLowerCase();
      return (
        org.name.toLowerCase().includes(q) ||
        org.code.toLowerCase().includes(q) ||
        org.region.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredNonPendingUsers = allUsers.filter((u) => {
    if (u.status === 'pending_approval') return false;
    if (!userSearchTerm.trim()) return true;
    const q = userSearchTerm.toLowerCase();
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.organizationName || '').toLowerCase().includes(q)
    );
  });

  const approvedAccountsCount = branchAccounts.filter((a) => a.status === 'approved').length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white p-6 sm:p-8 shadow-xl border border-emerald-800/50">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-lg shrink-0">
              <img
                src={ANSOR_LOGO_PATH}
                alt="Logo GP Ansor Kota Pasuruan"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Super Admin Control Panel
                </h1>
                <span className="px-3 py-1 rounded-lg text-xs font-black bg-amber-400 text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>PC GP ANSOR KOTA PASURUAN</span>
                </span>
              </div>
              <p className="text-emerald-200/90 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
                Pusat otorisasi hak akses akun email, verifikasi pengguna baru, supervisi {hierarchyStats.pacCount} PAC Kecamatan &amp; {hierarchyStats.prCount} PR Kelurahan, serta cadangan JSON database.
              </p>
              <div className="flex items-center gap-2 mt-2 text-xs text-amber-300 font-mono">
                <span>Super Admin Aktif:</span>
                <span className="font-bold underline">{adminEmail}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isViewingAsBranch ? (
              <button
                type="button"
                onClick={resetToRootView}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black text-xs shadow-md transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Mode PC Kota Pasuruan</span>
              </button>
            ) : (
              <div className="bg-emerald-900/70 border border-emerald-700/60 px-4 py-2.5 rounded-2xl text-right">
                <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">Status Otoritas</p>
                <p className="text-xs font-extrabold text-white mt-0.5">
                  Pimpinan Cabang Pusat Aktif
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Executive Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('user_approvals')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all cursor-pointer hover:border-amber-400"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Antrean Verifikasi</span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                pendingUserApprovals.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <UserPlus className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 tabular-nums">{pendingUserApprovals.length}</p>
          <p className="text-xs text-amber-700 font-semibold mt-0.5">
            {pendingUserApprovals.length > 0 ? 'Menunggu Persetujuan PC' : 'Tidak Ada Antrean'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('accounts')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all cursor-pointer hover:border-emerald-400"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Akun Unit Aktif</span>
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
              <Mail className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 tabular-nums">{approvedAccountsCount}</p>
          <p className="text-xs text-emerald-700 font-semibold mt-0.5">Email PAC &amp; PR Berizin</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('branch_view')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all cursor-pointer hover:border-emerald-400"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cakupan Struktur</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 tabular-nums">
            {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {hierarchyStats.pacCount} Wilayah PAC · {hierarchyStats.prCount} Kelurahan
          </p>
        </button>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Isolasi Multi-Level</span>
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
              <Database className="w-5 h-5" />
            </div>
          </div>
          <p className="text-base font-black text-emerald-800 flex items-center gap-1.5 mt-1">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            <span>Terkunci &amp; Aman</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Email Luar Wajib Verifikasi</p>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-sm font-bold flex items-center justify-between shadow-xs ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
              : 'bg-rose-50 text-rose-950 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-3">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup pesan status"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Tabs Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="flex items-center gap-2 p-2 sm:p-3 border-b border-slate-200 bg-slate-50/80 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('user_approvals')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'user_approvals'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Persetujuan Pengguna</span>
            {pendingUserApprovals.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-emerald-950 text-xs font-black">
                {pendingUserApprovals.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('accounts')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'accounts'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Whitelist Email PAC &amp; PR ({branchAccounts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'approvals'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Persetujuan Unit</span>
            {pendingBranchApprovals.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-emerald-950 text-xs font-black">
                {pendingBranchApprovals.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('org_mapping')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'org_mapping'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <GitBranch className="w-4 h-4" />
            <span>Kelola PR &amp; PAC</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('branch_view')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'branch_view'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>Tinjau Unit PAC / PR</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('purge')}
            className={`px-5 py-3 rounded-2xl transition-all flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              activeTab === 'purge'
                ? 'bg-emerald-800 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <Database className="w-4 h-4 text-amber-300" />
            <span>Cadangan JSON &amp; Pembersihan</span>
          </button>
        </div>

        {/* Tab 1: Persetujuan Pengguna */}
        {activeTab === 'user_approvals' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 font-bold flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                <h3 className="font-black text-base text-amber-950">
                  Gerbang Keamanan Otorisasi Akun GP ANSOR Kota Pasuruan
                </h3>
                <p className="text-amber-900/90 leading-relaxed">
                  Setiap pengguna yang masuk memakai akun Google luar otomatis berstatus <em>Menunggu Verifikasi</em>. Tentukan penugasan unit (PC, PAC, atau PR Kelurahan) dan tingkat perannya sebelum mengaktifkan akses.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <span>Antrean Menunggu Verifikasi</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-black">
                    {pendingUserApprovals.length} Permohonan
                  </span>
                </h4>
              </div>

              {pendingUserApprovals.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <p className="font-bold text-sm text-slate-800">Tidak ada akun yang menunggu persetujuan.</p>
                  <p className="text-xs text-slate-500">Semua permohonan login telah diproses.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {pendingUserApprovals.map((user) => (
                    <div
                      key={user.uid}
                      className="p-5 rounded-2xl border-2 border-amber-300 bg-amber-50/20 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start sm:items-center gap-3.5">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName}
                            className="w-12 h-12 rounded-full ring-2 ring-amber-400/50 object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-base shrink-0">
                            {(user.displayName || user.email || 'U')[0].toUpperCase()}
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-slate-900 text-base">{user.displayName}</span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                              Menunggu Verifikasi
                            </span>
                          </div>

                          <p className="text-xs text-slate-700 font-mono flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{user.email}</span>
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
                            <span className="flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                              Unit yang diminta:{' '}
                              <strong className="text-slate-800">
                                {user.requestedOrgName || user.organizationName || 'PAC GP ANSOR Panggungrejo'}
                              </strong>
                            </span>
                            {user.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                WhatsApp: <strong className="text-slate-800">{user.phone}</strong>
                              </span>
                            )}
                          </div>

                          {user.requestedNote && (
                            <p className="text-xs bg-white p-2.5 rounded-xl border border-amber-200 text-amber-950 italic mt-1">
                              &ldquo;{user.requestedNote}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0">
                        <button
                          type="button"
                          onClick={() => handleRejectUser(user)}
                          disabled={isProcessing}
                          className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-all cursor-pointer"
                        >
                          Tolak
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const defaultOrgId =
                              user.requestedOrgId && allOrganizations.some((o) => o.id === user.requestedOrgId)
                                ? user.requestedOrgId
                                : 'pac-panggungrejo';
                            setUserToApprove(user);
                            setAssignOrgId(defaultOrgId);
                            setAssignRole(user.requestedRole || 'ADMIN_PAC');
                          }}
                          disabled={isProcessing}
                          className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
                        >
                          <Check className="w-4 h-4 text-amber-300 stroke-[3]" />
                          <span>Setujui &amp; Tugaskan</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Registered Users Table */}
            <div className="pt-6 border-t border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="font-extrabold text-slate-900 text-base">
                  Daftar Akun Pengguna Terdaftar ({filteredNonPendingUsers.length})
                </h4>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari nama, email, atau unit..."
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase tracking-wider text-[11px] text-slate-700">
                      <tr>
                        <th className="py-3 px-4">Nama Pengguna</th>
                        <th className="py-3 px-4">Email Google</th>
                        <th className="py-3 px-4">Penugasan Unit</th>
                        <th className="py-3 px-4">Status / Peran</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredNonPendingUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                            Tidak ada pengguna yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        filteredNonPendingUsers.map((user) => {
                          const isProtectedSuper = SUPER_ADMIN_EMAILS.includes((user.email || '').toLowerCase());
                          const isRejected = user.status === 'rejected';
                          return (
                            <tr key={user.uid} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                {user.displayName}
                                {isProtectedSuper && (
                                  <span className="ml-2 px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-400 text-emerald-950">
                                    SUPER ADMIN
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-700">{user.email}</td>
                              <td className="py-3.5 px-4 text-slate-800 font-semibold">{user.organizationName}</td>
                              <td className="py-3.5 px-4">
                                {isRejected ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                    Ditolak
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                                    {formatRoleLabel(user.role)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {!isProtectedSuper && (
                                  <div className="flex items-center justify-end gap-2">
                                    {!isRejected && (
                                      <button
                                        type="button"
                                        onClick={() => handleRejectUser(user)}
                                        disabled={isProcessing}
                                        className="text-xs text-amber-700 hover:text-amber-900 font-bold hover:underline cursor-pointer"
                                      >
                                        Cabut Akses
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      aria-label={`Hapus permanen ${user.email}`}
                                      onClick={() => handleDeleteUserRecord(user)}
                                      disabled={isProcessing}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="Hapus permanen akun dari database"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Whitelist Email PAC & PR */}
        {activeTab === 'accounts' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="relative flex-1">
                <Search className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama PAC/PR, email, nama pengurus, atau ID unit..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 bg-white text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-medium"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                  <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                  <select
                    aria-label="Filter status akun unit"
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-transparent text-xs sm:text-sm text-slate-700 font-semibold focus:outline-none cursor-pointer pr-2"
                  >
                    <option value="all">Semua Status ({branchAccounts.length})</option>
                    <option value="approved">
                      Aktif &amp; Disetujui ({branchAccounts.filter((a) => a.status === 'approved').length})
                    </option>
                    <option value="pending_branch_approval">
                      Menunggu Unit ({branchAccounts.filter((a) => a.status === 'pending_branch_approval').length})
                    </option>
                    <option value="rejected">
                      Ditolak ({branchAccounts.filter((a) => a.status === 'rejected').length})
                    </option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={openAddAccountModal}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-300 stroke-[3]" />
                  <span>Daftarkan Email Unit Baru</span>
                </button>
              </div>
            </div>

            {/* Bulk Actions Bar */}
            {branchAccounts.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white px-4 py-3 rounded-2xl">
                <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
                  <span>
                    Total Whitelist: <strong className="text-amber-300 tabular-nums">{branchAccounts.length}</strong> email
                  </span>
                  {selectedAccountIds.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white font-bold tabular-nums">
                      {selectedAccountIds.length} dipilih
                    </span>
                  )}
                  {legacyDemoAccounts.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold tabular-nums">
                      Terdeteksi {legacyDemoAccounts.length} email demo
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedAccountIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteSelectedAccounts}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Terpilih ({selectedAccountIds.length})</span>
                    </button>
                  )}

                  {legacyDemoAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllDemoAccounts}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-emerald-950 text-xs font-black cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Email Demo ({legacyDemoAccounts.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDeleteAllAccounts}
                    disabled={isProcessing}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-900/90 hover:bg-rose-700 border border-rose-500/50 disabled:opacity-50 text-rose-100 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Semua Whitelist</span>
                  </button>
                </div>
              </div>
            )}

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
              <Info className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                <span className="font-bold">Daftar Whitelist Riil:</span> Tidak ada email dummy/demo yang otomatis diisi kembali. Setelah dihapus, email langsung hilang permanen dari Cloud Firestore.
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase tracking-wider text-[11px] sm:text-xs text-slate-700">
                    <tr>
                      <th className="py-3.5 px-4 w-10">
                        <input
                          type="checkbox"
                          aria-label="Pilih semua email whitelist yang ditampilkan"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllFiltered}
                          disabled={filteredAccounts.length === 0}
                          className="w-4 h-4 rounded accent-emerald-800 cursor-pointer"
                        />
                      </th>
                      <th className="py-3.5 px-4">Pimpinan (PC / PAC / PR)</th>
                      <th className="py-3.5 px-4">Email Google Resmi</th>
                      <th className="py-3.5 px-4">Pengurus / Kontak</th>
                      <th className="py-3.5 px-4">Status Otorisasi</th>
                      <th className="py-3.5 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white text-xs sm:text-sm">
                    {filteredAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-14 text-center text-slate-500">
                          <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto mb-2" />
                          <p className="font-bold text-sm text-slate-800">
                            {branchAccounts.length === 0
                              ? 'Daftar whitelist email kosong (bersih dari data demo).'
                              : 'Tidak ada akun unit yang sesuai filter.'}
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            Klik &ldquo;Daftarkan Email Unit Baru&rdquo; untuk menambahkan email Google resmi pengurus PAC atau PR.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredAccounts.map((acc) => {
                        const isDemo = isLegacyDemoBranchAccount(acc);
                        const isSelected = selectedAccountIds.includes(acc.id);
                        return (
                          <tr
                            key={acc.id}
                            className={`transition-colors ${
                              isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-4 px-4">
                              <input
                                type="checkbox"
                                aria-label={`Pilih ${acc.email}`}
                                checked={isSelected}
                                onChange={() => toggleSelectAccount(acc.id)}
                                className="w-4 h-4 rounded accent-emerald-800 cursor-pointer"
                              />
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-extrabold text-slate-900 text-sm">{acc.organizationName}</div>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                                  {acc.organizationId}
                                </span>
                                {isDemo && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-black">
                                    EMAIL DEMO
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                                  <Mail className="w-4 h-4" />
                                </div>
                                <span className="font-bold font-mono text-slate-800 text-xs sm:text-sm select-all">
                                  {acc.email}
                                </span>
                              </div>
                              <span className="inline-block mt-1 text-[11px] font-semibold text-slate-500">
                                {formatRoleLabel(acc.role)}
                              </span>
                            </td>

                            <td className="py-4 px-4">
                              <div className="font-bold text-slate-900">{acc.adminName}</div>
                              {acc.phone ? (
                                <div className="flex items-center gap-1 text-slate-500 text-xs mt-0.5">
                                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{acc.phone}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs italic">-</span>
                              )}
                            </td>

                            <td className="py-4 px-4">
                              {acc.status === 'approved' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                                  <Check className="w-3.5 h-3.5 text-emerald-700 stroke-[3]" />
                                  <span>Aktif</span>
                                </span>
                              )}
                              {acc.status === 'pending_branch_approval' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-900 border border-amber-300">
                                  <Clock className="w-3.5 h-3.5 text-amber-700 stroke-[2.5]" />
                                  <span>Menunggu Unit</span>
                                </span>
                              )}
                              {acc.status === 'rejected' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-rose-100 text-rose-900 border border-rose-300">
                                  <X className="w-3.5 h-3.5 text-rose-700 stroke-[3]" />
                                  <span>Ditolak</span>
                                </span>
                              )}
                            </td>

                            <td className="py-4 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveOrgId(acc.organizationId);
                                    if (onNavigateToDashboard) onNavigateToDashboard();
                                    showToast(`Beralih meninjau dashboard ${acc.organizationName}`, 'info');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-all border border-emerald-200 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-emerald-700" />
                                  <span>Tinjau</span>
                                </button>

                                <button
                                  type="button"
                                  aria-label={`Ubah email ${acc.email}`}
                                  onClick={() => openEditAccountModal(acc)}
                                  className="p-2 rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                                  title="Ubah email / pengurus"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  aria-label={`Hapus izin email ${acc.email}`}
                                  onClick={() => handleDeleteAccount(acc)}
                                  disabled={isProcessing}
                                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors border border-transparent hover:border-rose-200 cursor-pointer"
                                  title="Hapus permanen"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Persetujuan Unit */}
        {activeTab === 'approvals' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 font-bold flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                <h3 className="font-black text-base text-amber-950">Otorisasi Pengurus PAC &amp; PR Kelurahan</h3>
                <p className="text-amber-900/90 leading-relaxed">
                  Daftar akun unit yang menunggu konfirmasi PAC/PR terkait. Sebagai Super Admin PC GP ANSOR Kota Pasuruan, Anda dapat menyetujui langsung setelah verifikasi SK.
                </p>
              </div>
            </div>

            {pendingBranchApprovals.length === 0 ? (
              <div className="text-center py-16 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-base font-black text-slate-800">Semua Pengajuan Telah Diproses</h4>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  Tidak ada pengajuan akun PAC/PR yang tertunda saat ini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {pendingBranchApprovals.map((req) => (
                  <div
                    key={req.id}
                    className="p-5 sm:p-6 rounded-2xl border-2 border-amber-200 bg-white shadow-xs space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-base sm:text-lg">{req.organizationName}</h4>
                          <span className="text-xs text-slate-500 font-mono">ID: {req.organizationId}</span>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 self-start sm:self-auto">
                        <Clock className="w-3.5 h-3.5 text-amber-700" />
                        <span>Menunggu Persetujuan</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-slate-500 text-xs font-semibold block mb-0.5">Email Google:</span>
                        <p className="font-bold font-mono text-slate-900">{req.email}</p>
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs font-semibold block mb-0.5">Pengurus &amp; Kontak:</span>
                        <p className="font-bold text-slate-900">{req.adminName}</p>
                        {req.phone && <p className="text-xs text-slate-500">{req.phone}</p>}
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs font-semibold block mb-0.5">Peran:</span>
                        <p className="font-bold text-emerald-800">{formatRoleLabel(req.role)}</p>
                      </div>
                    </div>

                    {req.approvalNote && (
                      <div className="text-xs sm:text-sm bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/60 text-amber-950 italic">
                        &ldquo;{req.approvalNote}&rdquo;
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleSuperAdminRejectBranchAcc(req)}
                        disabled={isProcessing}
                        className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs sm:text-sm font-bold transition-all cursor-pointer"
                      >
                        Tolak Permintaan
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSuperAdminApproveBranchAcc(req)}
                        disabled={isProcessing}
                        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm"
                      >
                        <Check className="w-4 h-4 text-amber-300 stroke-[3]" />
                        <span>Setujui Langsung (PC)</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Kelola & Petakan PR ke PAC */}
        {activeTab === 'org_mapping' && (
          <div className="p-6 sm:p-8">
            <PacPrAssignmentPanel
              allOrganizations={allOrganizations}
              adminEmail={adminEmail}
              initialPacId="pac-bangilan"
            />
          </div>
        )}

        {/* Tab 4: Tinjau Unit PAC / PR */}
        {activeTab === 'branch_view' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
                <Eye className="w-6 h-6 text-amber-300" />
              </div>
              <div className="text-xs sm:text-sm text-emerald-950 space-y-1">
                <h3 className="font-black text-base text-emerald-900">
                  Peninjauan Perspektif Pimpinan (PC · PAC · PR)
                </h3>
                <p className="text-emerald-800 leading-relaxed">
                  Pilih unit pimpinan di bawah untuk melihat metrik, kader, program kerja, dan persuratan sesuai cakupan PC Kota Pasuruan, PAC Kecamatan, atau PR Kelurahan.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="Cari nama kelurahan, kecamatan, atau kode unit..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <select
                aria-label="Filter tingkat pimpinan"
                value={unitLevelFilter}
                onChange={(e) => setUnitLevelFilter(e.target.value as 'ALL' | 'PC' | 'PAC' | 'PR')}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
              >
                <option value="ALL">Semua Tingkat ({allOrganizations.length})</option>
                <option value="PC">PC Kota Pasuruan ({pcOrgs.length})</option>
                <option value="PAC">PAC Kecamatan ({pacOrgs.length})</option>
                <option value="PR">PR Kelurahan ({prOrgs.length})</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredUnits.map((org) => {
                const isCurrent = activeOrgId === org.id;
                const parentPac = org.type === 'PR' ? resolvePrParentPac(org, allOrganizations) : null;
                const childPrCount = org.type === 'PAC' ? getPrsForPac(org.id, allOrganizations).length : 0;
                return (
                  <div
                    key={org.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-emerald-900 text-white border-emerald-700 shadow-md ring-2 ring-amber-400'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            isCurrent ? 'bg-amber-400 text-emerald-950' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {formatOrgLevelLabel(org.type)}
                        </span>
                        <span className={`text-xs font-mono ${isCurrent ? 'text-emerald-200' : 'text-slate-400'}`}>
                          {org.code}
                        </span>
                      </div>
                      <h4 className={`font-bold text-sm ${isCurrent ? 'text-white' : 'text-slate-900'}`}>
                        {org.name}
                      </h4>
                      <p className={`text-[11px] mt-0.5 ${isCurrent ? 'text-emerald-200' : 'text-slate-500'}`}>
                        {org.type === 'PAC'
                          ? `Kec. ${org.region} · ${childPrCount} PR Terhubung`
                          : org.type === 'PR'
                          ? `Induk: ${parentPac?.name || 'Belum diatur'}`
                          : org.region}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-200/40 flex items-center justify-between">
                      {isCurrent ? (
                        <span className="text-xs text-amber-300 font-bold flex items-center gap-1">
                          <Check className="w-4 h-4" /> Sedang Dilihat
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveOrgId(org.id);
                            if (onNavigateToDashboard) onNavigateToDashboard();
                            showToast(`Mode peninjauan aktif untuk ${org.name}`, 'info');
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Tinjau Unit Ini</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 5: Cadangan JSON & Pembersihan */}
        {activeTab === 'purge' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-800 text-amber-300 flex items-center justify-center shrink-0">
                <Database className="w-6 h-6" />
              </div>
              <div className="space-y-1 text-xs sm:text-sm text-emerald-950">
                <h3 className="font-black text-emerald-900 text-base">
                  Pusat Cadangan Penuh &amp; Pemulihan Seluruh Data Website (JSON)
                </h3>
                <p className="text-emerald-800/90 leading-relaxed">
                  Unduh salinan lengkap database ANSOR CONNECT (PC Kota Pasuruan, {hierarchyStats.pacCount} PAC, {hierarchyStats.prCount} PR Kelurahan, kader, surat, program kerja, talenta, dan berita) dalam format <strong>JSON</strong> atau pulihkan kembali secara aman.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 sm:p-7 rounded-3xl border-2 border-emerald-200 bg-white space-y-5 flex flex-col justify-between shadow-xs">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black shrink-0">
                      <Download className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
                        Ekspor Seluruh Data Website
                      </h4>
                      <span className="text-xs text-emerald-700 font-bold uppercase tracking-wider">
                        Cadangan Lengkap JSON (PC · {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR)
                      </span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Mengekspor seluruh koleksi database ke satu file JSON terstandar sebagai arsip resmi PC GP ANSOR Kota Pasuruan.
                  </p>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs text-slate-700">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileJson className="w-4 h-4 text-emerald-700" />
                      <span>Cakupan Koleksi Cadangan:</span>
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                      <div>✓ Struktur PC, {hierarchyStats.pacCount} PAC &amp; {hierarchyStats.prCount} PR</div>
                      <div>✓ Seluruh Data Kader &amp; Banser</div>
                      <div>✓ Direktori Alumni GP Ansor</div>
                      <div>✓ Arsip Surat &amp; Disposisi</div>
                      <div>✓ Agenda &amp; Program Kerja</div>
                      <div>✓ Direktori Talenta Kader</div>
                      <div>✓ Berita, Mitra &amp; Peluang</div>
                      <div>✓ Whitelist Email PAC/PR</div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleExportFullWebsite}
                    disabled={isExportingFull}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-md"
                  >
                    <Download className="w-4 h-4 text-amber-300" />
                    <span>{isExportingFull ? 'Menyiapkan Cadangan JSON...' : 'Unduh Cadangan Penuh Website (JSON)'}</span>
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-7 rounded-3xl border-2 border-blue-200 bg-white space-y-5 flex flex-col justify-between shadow-xs">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center font-black shrink-0">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
                        Impor &amp; Pulihkan Data Website
                      </h4>
                      <span className="text-xs text-blue-700 font-bold uppercase tracking-wider">
                        Restore Database dari Berkas JSON
                      </span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="full-backup-upload" className="block text-xs font-bold text-slate-800 mb-1.5">
                      Pilih Berkas Cadangan (.json)
                    </label>
                    <input
                      id="full-backup-upload"
                      ref={fullFileInputRef}
                      type="file"
                      accept=".json"
                      onChange={handleFullBackupFileChange}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer border border-slate-200 rounded-xl p-1"
                    />
                  </div>

                  {fullBackupPreview && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-blue-950">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-blue-600" />
                          Berkas Terverifikasi
                        </span>
                        <span className="text-[11px] font-mono text-blue-800 tabular-nums">
                          {fullBackupPreview.counts?.total || 0} Dokumen
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-700 tabular-nums">
                        <div>Kader: <strong>{fullBackupPreview.counts?.members || 0}</strong></div>
                        <div>Alumni: <strong>{fullBackupPreview.counts?.alumni || 0}</strong></div>
                        <div>Surat: <strong>{fullBackupPreview.counts?.letters || 0}</strong></div>
                        <div>Program: <strong>{fullBackupPreview.counts?.programs || 0}</strong></div>
                        <div>Talenta: <strong>{fullBackupPreview.counts?.talentProfiles || 0}</strong></div>
                        <div>Berita: <strong>{fullBackupPreview.counts?.news || 0}</strong></div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-2">
                    <span className="text-xs font-bold text-slate-800 block">Metode Pemulihan:</span>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`p-2.5 rounded-xl border text-xs cursor-pointer flex flex-col justify-between ${
                          fullRestoreMode === 'merge'
                            ? 'bg-blue-50 border-blue-400 font-bold text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name="superRestoreMode"
                            checked={fullRestoreMode === 'merge'}
                            onChange={() => setFullRestoreMode('merge')}
                            className="text-blue-600"
                          />
                          <span>Gabungkan (Merge)</span>
                        </div>
                        <span className="text-[10px] font-normal text-slate-500 mt-1">
                          Tambah/perbarui tanpa menghapus data lain
                        </span>
                      </label>

                      <label
                        className={`p-2.5 rounded-xl border text-xs cursor-pointer flex flex-col justify-between ${
                          fullRestoreMode === 'replace'
                            ? 'bg-amber-50 border-amber-400 font-bold text-amber-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name="superRestoreMode"
                            checked={fullRestoreMode === 'replace'}
                            onChange={() => setFullRestoreMode('replace')}
                            className="text-amber-600"
                          />
                          <span>Ganti Total (Replace)</span>
                        </div>
                        <span className="text-[10px] font-normal text-slate-500 mt-1">
                          Bersihkan data lama lalu isi ulang
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div>
                    <label htmlFor="full-restore-phrase" className="block text-xs font-bold text-slate-800 mb-1">
                      Ketik frase konfirmasi:{' '}
                      <code className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded font-mono font-bold">
                        PULIHKAN-SEMUA-DATA
                      </code>
                    </label>
                    <input
                      id="full-restore-phrase"
                      type="text"
                      placeholder="PULIHKAN-SEMUA-DATA"
                      value={fullRestorePhrase}
                      onChange={(e) => setFullRestorePhrase(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs sm:text-sm border-2 border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleExecuteFullRestore}
                    disabled={
                      isImportingFull || !fullBackupPreview || fullRestorePhrase.trim() !== 'PULIHKAN-SEMUA-DATA'
                    }
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-md disabled:cursor-not-allowed"
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>
                      {isImportingFull
                        ? 'Sedang Memulihkan Seluruh Database...'
                        : 'Eksekusi Pemulihan Seluruh Data Website'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="p-6 sm:p-7 rounded-3xl border-2 border-rose-200 bg-rose-50/30 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-black shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    Pembersihan Data Simulasi Transaksional
                  </h4>
                  <p className="text-xs text-slate-600">
                    Menghapus kader simulasi, surat demo, program dan berita demo agar siap diisi data riil Kota Pasuruan. Struktur PC, {hierarchyStats.pacCount} PAC, dan {hierarchyStats.prCount} PR tetap utuh.
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-rose-900 bg-white border border-rose-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={purgeIncludeWhitelist}
                  onChange={(e) => setPurgeIncludeWhitelist(e.target.checked)}
                  className="w-4 h-4 rounded accent-rose-600 cursor-pointer"
                />
                <span>
                  Sekaligus hapus permanen seluruh whitelist email PAC &amp; PR ({branchAccounts.length} email)
                </span>
              </label>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <input
                  type="text"
                  aria-label="Frase konfirmasi hapus data demo"
                  placeholder="Ketik HAPUS-DEMO-PERMANEN"
                  value={purgeSafetyPhrase}
                  onChange={(e) => setPurgeSafetyPhrase(e.target.value)}
                  className="w-full sm:flex-1 px-4 py-2 text-xs sm:text-sm border-2 border-rose-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 font-mono font-bold bg-white"
                />
                <button
                  type="button"
                  onClick={handlePurgeAllData}
                  disabled={isProcessing || purgeSafetyPhrase.trim() !== 'HAPUS-DEMO-PERMANEN'}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-sm whitespace-nowrap disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isProcessing ? 'Memproses...' : 'Hapus Bersih Data Demo'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Approve User Registration */}
      {userToApprove && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                    Setujui &amp; Tugaskan Akun Pengguna
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih unit pimpinan (PC / PAC / PR) dan hak akses pengguna.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal persetujuan pengguna"
                onClick={() => setUserToApprove(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
              <p className="font-bold text-slate-900">{userToApprove.displayName}</p>
              <p className="font-mono text-emerald-800 font-semibold">{userToApprove.email}</p>
              {userToApprove.phone && <p className="text-slate-600">WhatsApp: {userToApprove.phone}</p>}
            </div>

            <form onSubmit={handleConfirmUserApproval} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label htmlFor="assign-org-select" className="block font-bold text-slate-800 mb-1.5">
                  Tugaskan ke Organisasi (PC / PAC / PR)
                </label>
                <select
                  id="assign-org-select"
                  value={assignOrgId}
                  onChange={(e) => {
                    const nextOrgId = e.target.value;
                    setAssignOrgId(nextOrgId);
                    const matched = allOrganizations.find((o) => o.id === nextOrgId);
                    if (matched?.type === 'PC') setAssignRole('ADMIN_PC');
                    else if (matched?.type === 'PAC') setAssignRole('ADMIN_PAC');
                    else if (matched?.type === 'PR') setAssignRole('ADMIN_PR');
                  }}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <optgroup label="Pimpinan Cabang">
                    {pcOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`Pimpinan Anak Cabang (${pacOrgs.length} Kecamatan)`}>
                    {pacOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`Pimpinan Ranting (${prOrgs.length} Kelurahan)`}>
                    {prOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} — Kec. {org.region}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label htmlFor="assign-role-select" className="block font-bold text-slate-800 mb-1.5">
                  Tingkat Hak Akses / Peran
                </label>
                <select
                  id="assign-role-select"
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as UserRole)}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="ADMIN_PC">Admin PC Kota Pasuruan</option>
                  <option value="PENGURUS_PC">Pengurus PC Kota Pasuruan</option>
                  <option value="ADMIN_PAC">Admin PAC (Kecamatan)</option>
                  <option value="PENGURUS_PAC">Pengurus PAC (Kecamatan)</option>
                  <option value="ADMIN_PR">Admin Ranting (Kelurahan)</option>
                  <option value="PENGURUS_PR">Pengurus Ranting (Kelurahan)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUserToApprove(null)}
                  className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer disabled:opacity-50 shadow-md"
                >
                  <Check className="w-4 h-4 text-amber-300 stroke-[3]" />
                  <span>{isProcessing ? 'Menyetujui...' : 'Konfirmasi & Aktifkan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Branch/Unit Account */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                    {editingAccount ? 'Ubah Email Whitelist PAC / PR' : 'Atur Hak Akses Email PAC / PR'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingAccount
                      ? 'Perbarui data email Google resmi, pengurus, atau peran unit ini.'
                      : 'Tentukan email Google resmi untuk PAC Kecamatan atau PR Kelurahan.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal pendaftaran email unit"
                onClick={() => {
                  setIsAccountModalOpen(false);
                  setEditingAccount(null);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label htmlFor="unit-account-org" className="block font-bold text-slate-800 mb-1.5">
                  Pilih Pimpinan (PC · {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR Kelurahan)
                </label>
                <select
                  id="unit-account-org"
                  value={selectedOrgForAccount}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedOrgForAccount(nextId);
                    const org = allOrganizations.find((o) => o.id === nextId);
                    if (org?.type === 'PC') setAccountRole('ADMIN_PC');
                    else if (org?.type === 'PR') setAccountRole('ADMIN_PR');
                    else setAccountRole('ADMIN_PAC');
                  }}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <optgroup label="PC GP ANSOR Kota Pasuruan">
                    {pcOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`PAC (${pacOrgs.length} Unit)`}>
                    {pacOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`PR Kelurahan (${prOrgs.length} Unit)`}>
                    {prOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} — Kec. {org.region}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label htmlFor="unit-account-email" className="block font-bold text-slate-800 mb-1.5">
                  Alamat Email Google Resmi Unit
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    id="unit-account-email"
                    type="email"
                    required
                    placeholder="misal: pac.panggungrejo@gmail.com"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="unit-account-name" className="block font-bold text-slate-800 mb-1.5">
                    Nama Lengkap Pengurus
                  </label>
                  <input
                    id="unit-account-name"
                    type="text"
                    required
                    placeholder="Nama Lengkap & Gelar"
                    value={accountAdminName}
                    onChange={(e) => setAccountAdminName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="unit-account-phone" className="block font-bold text-slate-800 mb-1.5">
                    No. WhatsApp / HP
                  </label>
                  <input
                    id="unit-account-phone"
                    type="text"
                    placeholder="081234567890"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="unit-account-role" className="block font-bold text-slate-800 mb-1.5">
                  Tingkat Peran Akses
                </label>
                <select
                  id="unit-account-role"
                  value={accountRole}
                  onChange={(e) => setAccountRole(e.target.value as BranchAccount['role'])}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="ADMIN_PAC">Admin PAC (Kecamatan)</option>
                  <option value="PENGURUS_PAC">Pengurus PAC (Kecamatan)</option>
                  <option value="ADMIN_PR">Admin Ranting (Kelurahan)</option>
                  <option value="PENGURUS_PR">Pengurus Ranting (Kelurahan)</option>
                  <option value="ADMIN_PC">Admin PC (Kota Pasuruan)</option>
                  <option value="PENGURUS_PC">Pengurus PC (Kota Pasuruan)</option>
                </select>
              </div>

              <div>
                <label htmlFor="unit-account-note" className="block font-bold text-slate-800 mb-1.5">
                  Catatan / Dasar SK
                </label>
                <textarea
                  id="unit-account-note"
                  rows={2}
                  placeholder="Contoh: Email resmi sekretariat PAC/PR GP ANSOR masa khidmat 2024-2026..."
                  value={accountNote}
                  onChange={(e) => setAccountNote(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="consentCheckPage"
                  checked={requireBranchConsent}
                  onChange={(e) => setRequireBranchConsent(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded text-emerald-800 focus:ring-emerald-700 cursor-pointer"
                />
                <label htmlFor="consentCheckPage" className="text-xs text-amber-950 cursor-pointer space-y-0.5">
                  <span className="font-extrabold block">Minta Persetujuan Unit Terlebih Dahulu</span>
                  <span className="text-amber-800 block">
                    Unit PAC/PR bersangkutan akan melihat permintaan persetujuan di dashboard mereka sebelum email diaktifkan.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountModalOpen(false);
                    setEditingAccount(null);
                  }}
                  className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer disabled:opacity-50 shadow-md"
                >
                  <Send className="w-4 h-4 text-amber-300" />
                  <span>
                    {isProcessing
                      ? 'Menyimpan...'
                      : editingAccount
                      ? 'Simpan Perubahan Email Unit'
                      : 'Simpan & Daftarkan Email Unit'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
