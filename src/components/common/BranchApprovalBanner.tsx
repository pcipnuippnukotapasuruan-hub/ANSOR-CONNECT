import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import { UserCheck, Check } from 'lucide-react';
import { updateBranchAccountApproval } from '../../lib/dataService.ts';
import { BranchAccount } from '../../types/index.ts';

export const BranchApprovalBanner: React.FC = () => {
  const { userProfile, pendingBranchApprovals, currentUser } = useAuth();
  const { showToast, promptAction } = useFeedback();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const pcPendingRequests = pendingBranchApprovals.filter(
    (req) => req.organizationId === userProfile?.organizationId
  );

  if (pcPendingRequests.length === 0) return null;

  const approverEmail = currentUser?.email || userProfile?.email || 'admin@ansorkotapasuruan.or.id';
  const approverName = userProfile?.displayName || 'Pimpinan Unit GP ANSOR';

  const handleApprove = async (account: BranchAccount) => {
    try {
      setProcessingId(account.id);
      await updateBranchAccountApproval(
        account.id,
        'approved',
        approverName,
        approverEmail,
        `Disetujui secara resmi oleh ${approverName} (${account.organizationName})`
      );
      showToast(`Akses email ${account.email} telah disetujui untuk ${account.organizationName}.`, 'success');
    } catch (err: any) {
      showToast('Gagal menyetujui akun: ' + (err?.message || err), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (account: BranchAccount) => {
    const reason = await promptAction({
      title: 'Tolak Permintaan Akun Unit',
      message: `Masukkan alasan penolakan permintaan akses email ${account.email} (${account.organizationName}):`,
      placeholder: 'Contoh: Email tidak terdaftar dalam SK kepengurusan',
      confirmLabel: 'Tolak Akses',
    });
    if (!reason) return;

    try {
      setProcessingId(account.id);
      await updateBranchAccountApproval(account.id, 'rejected', approverName, approverEmail, reason);
      showToast(`Permintaan akun untuk ${account.email} telah ditolak.`, 'info');
    } catch (err: any) {
      showToast('Gagal menolak akun: ' + (err?.message || err), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {pcPendingRequests.map((req) => (
        <div
          key={req.id}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 text-slate-900 p-5 shadow-md border border-amber-300"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white text-amber-800 font-black flex items-center justify-center shrink-0 shadow-xs">
                <UserCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-950 text-amber-100 font-bold text-[10px]">
                  Persetujuan Akun PAC/Ranting Diperlukan
                </span>
                <h3 className="font-extrabold text-white text-base">
                  Permintaan Otorisasi Akun dari Super Admin PC
                </h3>
                <p className="text-white/95 text-xs max-w-2xl leading-relaxed">
                  Super Admin PC mengajukan pendaftaran email{' '}
                  <span className="font-bold underline text-amber-100">{req.email}</span> (Nama: {req.adminName})
                  untuk mengelola dashboard <span className="font-bold">{req.organizationName}</span>.
                </p>
                {req.approvalNote && (
                  <p className="text-xs text-amber-950 font-medium bg-white/40 px-3 py-1.5 rounded-lg italic">
                    Catatan Super Admin: &ldquo;{req.approvalNote}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
              <button
                type="button"
                onClick={() => handleReject(req)}
                disabled={processingId === req.id}
                className="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                Tolak Akses
              </button>
              <button
                type="button"
                onClick={() => handleApprove(req)}
                disabled={processingId === req.id}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-white hover:bg-amber-50 text-amber-950 font-black text-xs shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-emerald-700" />
                <span>{processingId === req.id ? 'Memproses...' : 'Setujui Akun'}</span>
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
