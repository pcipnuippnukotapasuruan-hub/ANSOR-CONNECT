import React, { useState, useMemo } from 'react';
import { useAuth, SUPER_ADMIN_EMAILS } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  ShieldAlert,
  Trash2,
  RefreshCw,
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
} from 'lucide-react';
import {
  purgeAllDemoData,
  resetToInitialDemoData,
  saveBranchAccount,
  updateBranchAccountApproval,
  deleteBranchAccount,
  deleteBranchAccountsBatch,
  deleteAllBranchAccounts,
  isLegacyDemoBranchAccount,
} from '../../lib/dataService.ts';
import { formatRoleLabel, getOrganizationHierarchyStats } from '../../lib/orgUtils.ts';
import { BranchAccount } from '../../types/index.ts';

interface SuperAdminControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'accounts' | 'approvals' | 'purge';
}

export const SuperAdminControlModal: React.FC<SuperAdminControlModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'accounts',
}) => {
  const {
    isSuperAdmin,
    currentUser,
    allOrganizations,
    branchAccounts,
    pendingBranchApprovals,
    setActiveOrgId,
  } = useAuth();
  const { showToast, confirmAction, promptAction } = useFeedback();

  const [activeTab, setActiveTab] = useState<'accounts' | 'approvals' | 'purge'>(defaultTab);
  const [purgeSafetyPhrase, setPurgeSafetyPhrase] = useState('');
  const [resetSafetyPhrase, setResetSafetyPhrase] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [selectedOrgForAccount, setSelectedOrgForAccount] = useState<string>('pac-panggungrejo');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountAdminName, setAccountAdminName] = useState('');
  const [accountPhone, setAccountPhone] = useState('');
  const [accountRole, setAccountRole] = useState<BranchAccount['role']>('ADMIN_PAC');
  const [accountNote, setAccountNote] = useState('');
  const [requireBranchConsent, setRequireBranchConsent] = useState(true);

  const hierarchyStats = useMemo(
    () => getOrganizationHierarchyStats(allOrganizations),
    [allOrganizations]
  );
  const pcOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PC'), [allOrganizations]);
  const pacOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PAC'), [allOrganizations]);
  const prOrgs = useMemo(() => allOrganizations.filter((o) => o.type === 'PR'), [allOrganizations]);

  if (!isOpen || !isSuperAdmin) return null;

  const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];

  const handlePurgeAllData = async () => {
    if (purgeSafetyPhrase.trim() !== 'HAPUS-DEMO-PERMANEN') {
      showToast('Ketik frase konfirmasi "HAPUS-DEMO-PERMANEN" dengan tepat.', 'warning');
      return;
    }

    const confirmed = await confirmAction({
      title: 'Kosongkan Data Demo Permanen?',
      message:
        `Seluruh data kader simulasi, surat demo, program kerja, talenta, berita demo, dan email whitelist demo akan dihapus permanen. Struktur PC, ${hierarchyStats.pacCount} PAC, dan ${hierarchyStats.prCount} PR tetap utuh.`,
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const res = await purgeAllDemoData(adminEmail, { includeBranchAccounts: true });
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setPurgeSafetyPhrase('');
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

  const handleResetToDemo = async () => {
    if (resetSafetyPhrase.trim() !== 'RESET-DATA-DEMO') {
      showToast('Ketik frase konfirmasi "RESET-DATA-DEMO" dengan tepat.', 'warning');
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const res = await resetToInitialDemoData(adminEmail);
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setResetSafetyPhrase('');
        showToast(res.message, 'success');
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal memulihkan data awal.' });
    } finally {
      setIsProcessing(false);
    }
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
      const newAccount: BranchAccount = {
        id: `acc-${selectedOrgForAccount}-${Date.now().toString().slice(-4)}`,
        organizationId: org.id,
        organizationName: org.name,
        email: accountEmail.trim().toLowerCase(),
        adminName: accountAdminName.trim(),
        phone: accountPhone.trim(),
        role: accountRole,
        status: requireBranchConsent ? 'pending_branch_approval' : 'approved',
        requestedBy: `Super Admin PC (${currentUser?.displayName || 'Admin PC'})`,
        approvedBy: requireBranchConsent ? undefined : 'Super Admin PC (Otorisasi Langsung)',
        approvalNote:
          accountNote.trim() ||
          (requireBranchConsent
            ? 'Diajukan Super Admin PC untuk persetujuan unit PAC/Ranting'
            : 'Disetujui langsung oleh Super Admin PC'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveBranchAccount(newAccount, adminEmail);
      setIsAccountModalOpen(false);
      setAccountEmail('');
      setAccountAdminName('');
      setAccountPhone('');
      setAccountNote('');
      const msg = requireBranchConsent
        ? `Akun ${org.name} berhasil diajukan! Notifikasi persetujuan dikirim ke unit terkait.`
        : `Akun ${org.name} berhasil diaktifkan langsung oleh Super Admin PC!`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal menyimpan akun unit.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSuperAdminApprove = async (acc: BranchAccount) => {
    try {
      setIsProcessing(true);
      await updateBranchAccountApproval(
        acc.id,
        'approved',
        `Super Admin PC (${currentUser?.displayName || 'Admin PC'})`,
        adminEmail,
        'Disetujui langsung oleh Super Admin PC GP ANSOR Kota Pasuruan'
      );
      const msg = `Akun ${acc.email} untuk ${acc.organizationName} telah diaktifkan!`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menyetujui akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSuperAdminReject = async (acc: BranchAccount) => {
    const reason = await promptAction({
      title: 'Tolak Pengajuan Akun Unit',
      message: `Masukkan alasan penolakan untuk ${acc.email}:`,
      placeholder: 'Belum terverifikasi di SK kepengurusan.',
      confirmLabel: 'Tolak Akun',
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
      title: 'Hapus Hak Akses Email Unit?',
      message: `Email ${acc.email} akan dicabut izin aksesnya dari ${acc.organizationName}. Lanjutkan?`,
      confirmLabel: 'Hapus Akses',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsProcessing(true);
      await deleteBranchAccount(acc.id, adminEmail);
      const msg = `Akses email ${acc.email} berhasil dihapus dari ${acc.organizationName}.`;
      setStatusMessage({ type: 'success', text: msg });
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus akun: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const legacyDemoAccounts = branchAccounts.filter((acc) => isLegacyDemoBranchAccount(acc));

  const handleDeleteAllDemo = async () => {
    if (legacyDemoAccounts.length === 0) return;
    const confirmed = await confirmAction({
      title: `Hapus ${legacyDemoAccounts.length} Email Demo?`,
      message: 'Semua email bawaan / demo akan dihapus permanen dari Firestore.',
      confirmLabel: 'Hapus Demo',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      setIsProcessing(true);
      const count = await deleteBranchAccountsBatch(legacyDemoAccounts.map((a) => a.id), adminEmail, 'Hapus email demo dari modal');
      setStatusMessage({ type: 'success', text: `${count} email demo berhasil dihapus permanen.` });
      showToast(`${count} email demo berhasil dihapus permanen.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus email demo: ' + (err?.message || err), 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAllAccounts = async () => {
    if (branchAccounts.length === 0) return;
    const confirmed = await confirmAction({
      title: `Kosongkan Semua (${branchAccounts.length}) Whitelist Email?`,
      message: 'Seluruh email whitelist PAC & PR akan dihapus permanen dari Firestore dan tidak akan kembali otomatis.',
      confirmLabel: 'Hapus Semua',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      setIsProcessing(true);
      const count = await deleteAllBranchAccounts(adminEmail);
      setStatusMessage({ type: 'success', text: `Seluruh ${count} whitelist email berhasil dihapus permanen.` });
      showToast(`Seluruh ${count} whitelist email berhasil dihapus permanen.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus semua whitelist: ' + (err?.message || err), 'error');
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

  const approvedAccountsCount = branchAccounts.filter((a) => a.status === 'approved').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 md:p-8 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl lg:max-w-6xl max-h-[92vh] h-[850px] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white px-6 py-5 sm:px-8 sm:py-6 flex items-center justify-between border-b border-emerald-800/40 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-emerald-950 font-black flex items-center justify-center shadow-lg shrink-0">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">
                  Super Admin Control Panel — PC GP ANSOR Kota Pasuruan
                </h2>
                <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-400 text-emerald-950">
                  SUPER ADMIN
                </span>
              </div>
              <p className="text-emerald-200/90 text-xs sm:text-sm mt-0.5">
                Manajemen akses email {hierarchyStats.pacCount} PAC &amp; {hierarchyStats.prCount} PR Kelurahan, otorisasi unit, dan pemeliharaan database.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-2xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
            aria-label="Tutup Panel Kontrol"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Banner */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3.5 sm:px-8 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs shrink-0">
          <div className="flex items-center gap-3 bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-slate-500 text-[11px] font-semibold">Struktur Kota Pasuruan</p>
              <p className="font-extrabold text-slate-900 text-sm tabular-nums">
                {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-slate-500 text-[11px] font-semibold">Akun Unit Terdaftar</p>
              <p className="font-extrabold text-slate-900 text-sm tabular-nums">{approvedAccountsCount} Akun Aktif</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                pendingBranchApprovals.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-slate-500 text-[11px] font-semibold">Menunggu Persetujuan</p>
              <p className="font-extrabold text-slate-900 text-sm tabular-nums">
                {pendingBranchApprovals.length} Pengajuan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <p className="text-slate-500 text-[11px] font-semibold">Keamanan Multi-Tier</p>
              <p className="font-extrabold text-emerald-800 text-sm">Terisolasi Ketat</p>
            </div>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`px-6 sm:px-8 py-3 text-xs sm:text-sm font-bold flex items-center justify-between shrink-0 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-950 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-950 border-b border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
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

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 sm:px-8 pt-4 border-b border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-bold shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('accounts')}
            className={`px-5 py-3 rounded-t-2xl transition-all flex items-center gap-2.5 border-t-2 cursor-pointer ${
              activeTab === 'accounts'
                ? 'bg-white text-emerald-950 border-t-emerald-700 border-x border-slate-200 shadow-xs font-black'
                : 'text-slate-600 border-t-transparent hover:text-slate-900 hover:bg-slate-100/60'
            }`}
          >
            <Building2 className={`w-4 h-4 ${activeTab === 'accounts' ? 'text-emerald-700' : 'text-slate-500'}`} />
            <span>Email PAC &amp; PR ({branchAccounts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`px-5 py-3 rounded-t-2xl transition-all flex items-center gap-2.5 border-t-2 cursor-pointer ${
              activeTab === 'approvals'
                ? 'bg-white text-emerald-950 border-t-emerald-700 border-x border-slate-200 shadow-xs font-black'
                : 'text-slate-600 border-t-transparent hover:text-slate-900 hover:bg-slate-100/60'
            }`}
          >
            <UserCheck className={`w-4 h-4 ${activeTab === 'approvals' ? 'text-amber-600' : 'text-slate-500'}`} />
            <span>Persetujuan Unit</span>
            {pendingBranchApprovals.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[11px] font-black">
                {pendingBranchApprovals.length} Baru
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('purge')}
            className={`px-5 py-3 rounded-t-2xl transition-all flex items-center gap-2.5 border-t-2 cursor-pointer ${
              activeTab === 'purge'
                ? 'bg-white text-rose-900 border-t-rose-600 border-x border-slate-200 shadow-xs font-black'
                : 'text-slate-600 border-t-transparent hover:text-rose-700 hover:bg-slate-100/60'
            }`}
          >
            <Trash2 className={`w-4 h-4 ${activeTab === 'purge' ? 'text-rose-600' : 'text-slate-500'}`} />
            <span>Hapus / Reset Data Demo</span>
          </button>
        </div>

        {/* Tab 1: Accounts */}
        {activeTab === 'accounts' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col space-y-5 bg-white">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/90 p-4 rounded-2xl border border-slate-200 shrink-0">
              <div className="relative flex-1">
                <Search className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama PAC/PR, kecamatan, kelurahan, email, atau pengurus..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 bg-white text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-medium"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                  <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                  <select
                    aria-label="Filter status akun"
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-transparent text-xs sm:text-sm text-slate-700 font-semibold focus:outline-none cursor-pointer pr-2"
                  >
                    <option value="all">Semua Status ({branchAccounts.length})</option>
                    <option value="approved">
                      Aktif ({branchAccounts.filter((a) => a.status === 'approved').length})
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
                  onClick={() => setIsAccountModalOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-300 stroke-[3]" />
                  <span>Daftarkan Email Unit Baru</span>
                </button>
              </div>
            </div>

            {branchAccounts.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shrink-0">
                <span className="text-xs font-semibold">
                  Total: <strong className="text-amber-300 tabular-nums">{branchAccounts.length}</strong> email
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {legacyDemoAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllDemo}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-black cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Email Demo ({legacyDemoAccounts.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDeleteAllAccounts}
                    disabled={isProcessing}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Semua Whitelist</span>
                  </button>
                </div>
              </div>
            )}

            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3 shrink-0">
              <Info className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-emerald-950">
                <span className="font-black">Isolasi Antar-Pimpinan:</span> PAC mengawasi ranting di wilayah kecamatannya dan PR mengelola data kelurahannya. Super Admin PC dapat meninjau dashboard unit mana saja lewat tombol <em>Tinjau</em>.
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex-1 flex flex-col min-h-[320px]">
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 font-bold uppercase tracking-wider text-[11px] sm:text-xs text-slate-700">
                    <tr>
                      <th className="py-3.5 px-5">Pimpinan (PC / PAC / PR)</th>
                      <th className="py-3.5 px-5">Email Google Resmi</th>
                      <th className="py-3.5 px-5">Nama Pengurus / Kontak</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white text-xs sm:text-sm">
                    {filteredAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-500">
                          <p className="font-bold text-sm text-slate-700">Tidak ada data akun ditemukan.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredAccounts.map((acc) => (
                        <tr key={acc.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-4 px-5">
                            <div className="font-extrabold text-slate-900 text-sm">{acc.organizationName}</div>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                              {acc.organizationId}
                            </span>
                          </td>
                          <td className="py-4 px-5">
                            <div className="font-bold font-mono text-slate-800 text-xs sm:text-sm select-all">
                              {acc.email}
                            </div>
                            <span className="inline-block mt-1 text-[11px] font-semibold text-slate-500">
                              {formatRoleLabel(acc.role)}
                            </span>
                          </td>
                          <td className="py-4 px-5">
                            <div className="font-bold text-slate-900">{acc.adminName}</div>
                            {acc.phone && (
                              <div className="flex items-center gap-1 text-slate-500 text-xs mt-0.5">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{acc.phone}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-5">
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
                          <td className="py-4 px-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveOrgId(acc.organizationId);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold border border-emerald-200 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Tinjau</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus izin ${acc.email}`}
                                onClick={() => handleDeleteAccount(acc)}
                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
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
        )}

        {/* Tab 2: Approvals */}
        {activeTab === 'approvals' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-white">
            {pendingBranchApprovals.length === 0 ? (
              <div className="text-center py-16 bg-slate-50/80 rounded-3xl border border-slate-200 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-base font-black text-slate-800">Tidak Ada Pengajuan Tertunda</h4>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  Semua pengajuan akun PAC Kecamatan dan PR Kelurahan telah diproses.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {pendingBranchApprovals.map((req) => (
                  <div key={req.id} className="p-5 sm:p-6 rounded-2xl border-2 border-amber-200 bg-white space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-base">{req.organizationName}</h4>
                        <span className="text-xs text-slate-500 font-mono">
                          {req.email} · {formatRoleLabel(req.role)}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 self-start">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Menunggu Persetujuan</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => handleSuperAdminReject(req)}
                        disabled={isProcessing}
                        className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSuperAdminApprove(req)}
                        disabled={isProcessing}
                        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        <Check className="w-4 h-4 text-amber-300 stroke-[3]" />
                        <span>Setujui Langsung</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Purge / Reset */}
        {activeTab === 'purge' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-white">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-3xl border-2 border-rose-200 bg-white space-y-5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                      <Trash2 className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900">Kosongkan Data Demo</h4>
                      <span className="text-xs text-rose-600 font-bold uppercase">Pembersihan Data Simulasi</span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Menghapus data kader simulasi, surat demo, program kerja, talenta, berita demo, dan seluruh whitelist email demo. Struktur PC, {hierarchyStats.pacCount} PAC, dan {hierarchyStats.prCount} PR tetap terjaga.
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <input
                    type="text"
                    aria-label="Frase konfirmasi hapus data demo"
                    placeholder="Ketik HAPUS-DEMO-PERMANEN"
                    value={purgeSafetyPhrase}
                    onChange={(e) => setPurgeSafetyPhrase(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs sm:text-sm border-2 border-rose-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handlePurgeAllData}
                    disabled={isProcessing || purgeSafetyPhrase.trim() !== 'HAPUS-DEMO-PERMANEN'}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isProcessing ? 'Memproses...' : 'Hapus Seluruh Data Demo'}</span>
                  </button>
                </div>
              </div>

              <div className="p-6 rounded-3xl border-2 border-emerald-200 bg-white space-y-5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <RefreshCw className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900">Pulihkan Data Demo Standar</h4>
                      <span className="text-xs text-emerald-700 font-bold uppercase">Simulasi Kota Pasuruan</span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Memulihkan kembali data awal representatif PC GP ANSOR Kota Pasuruan ({hierarchyStats.pacCount} PAC &amp; {hierarchyStats.prCount} PR Kelurahan).
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <input
                    type="text"
                    aria-label="Frase konfirmasi reset data demo"
                    placeholder="Ketik RESET-DATA-DEMO"
                    value={resetSafetyPhrase}
                    onChange={(e) => setResetSafetyPhrase(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs sm:text-sm border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleResetToDemo}
                    disabled={isProcessing || resetSafetyPhrase.trim() !== 'RESET-DATA-DEMO'}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-40 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-4 h-4 text-amber-300" />
                    <span>{isProcessing ? 'Memulihkan...' : 'Pulihkan Data Demo Standar'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="bg-slate-50 px-6 sm:px-8 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 text-slate-600 font-medium">
            <Lock className="w-4 h-4 text-emerald-800" />
            <span>Setiap perubahan otorisasi dicatat dalam audit log sistem.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer text-xs sm:text-sm"
          >
            Tutup Panel Kontrol
          </button>
        </div>
      </div>

      {/* Nested Modal: Add Account */}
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
                    Atur Hak Akses Email PAC / PR
                  </h3>
                  <p className="text-xs text-slate-500">Tentukan email resmi pengurus PAC atau PR Kelurahan.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setIsAccountModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label htmlFor="modal-org-select" className="block font-bold text-slate-800 mb-1.5">
                  Pilih Pimpinan (PC · {hierarchyStats.pacCount} PAC · {hierarchyStats.prCount} PR Kelurahan)
                </label>
                <select
                  id="modal-org-select"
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
                  <optgroup label="PAC Kecamatan">
                    {pacOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="PR Kelurahan">
                    {prOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} — Kec. {org.region}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label htmlFor="modal-account-email" className="block font-bold text-slate-800 mb-1.5">
                  Alamat Email Google Resmi
                </label>
                <input
                  id="modal-account-email"
                  type="email"
                  required
                  placeholder="misal: pac.panggungrejo@gmail.com"
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="modal-account-name" className="block font-bold text-slate-800 mb-1.5">
                    Nama Lengkap Pengurus
                  </label>
                  <input
                    id="modal-account-name"
                    type="text"
                    required
                    placeholder="Nama Lengkap"
                    value={accountAdminName}
                    onChange={(e) => setAccountAdminName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="modal-account-phone" className="block font-bold text-slate-800 mb-1.5">
                    No. WhatsApp / HP
                  </label>
                  <input
                    id="modal-account-phone"
                    type="text"
                    placeholder="081234567890"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="modal-account-role" className="block font-bold text-slate-800 mb-1.5">
                  Peran Akses
                </label>
                <select
                  id="modal-account-role"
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

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="consentCheckModal"
                  checked={requireBranchConsent}
                  onChange={(e) => setRequireBranchConsent(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded text-emerald-800 cursor-pointer"
                />
                <label htmlFor="consentCheckModal" className="text-xs text-amber-950 cursor-pointer">
                  <span className="font-extrabold block">Minta Persetujuan Unit Terlebih Dahulu</span>
                  <span className="text-amber-800">Pengurus unit terkait menyetujui penugasan sebelum aktif.</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4 text-amber-300" />
                  <span>{isProcessing ? 'Menyimpan...' : 'Simpan & Daftarkan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
