import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  ShieldAlert,
  Clock,
  Mail,
  LogOut,
  Send,
  CheckCircle2,
  AlertTriangle,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { ANSOR_LOGO_PATH, ROOT_ORG_ID } from '../../data/organizationsData.ts';

export const PendingApprovalView: React.FC = () => {
  const { currentUser, userProfile, logout, updateMyRequest, allOrganizations } = useAuth();
  const { showToast } = useFeedback();

  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    userProfile?.requestedOrgId || 'pac-panggungrejo'
  );
  const [phoneNumber, setPhoneNumber] = useState<string>(userProfile?.phone || '');
  const [note, setNote] = useState<string>(userProfile?.requestedNote || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const pacOrgs = allOrganizations.filter((o) => o.type === 'PAC');
  const prOrgs = allOrganizations.filter((o) => o.type === 'PR');

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSaveSuccess(false);
    try {
      const org = allOrganizations.find((o) => o.id === selectedOrgId);
      await updateMyRequest({
        phone: phoneNumber.trim(),
        requestedOrgId: selectedOrgId,
        requestedOrgName: org?.name || 'GP ANSOR Kota Pasuruan',
        requestedNote: note.trim(),
      });
      setSaveSuccess(true);
      showToast('Permohonan verifikasi berhasil dikirim ke Admin PC GP ANSOR Kota Pasuruan.', 'success');
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      showToast('Gagal memperbarui permohonan: ' + (err?.message || err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isRejected = userProfile?.status === 'rejected';

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 flex flex-col items-center justify-center p-4 sm:p-6 text-slate-800">
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-emerald-900/20">
        <div className="bg-gradient-to-r from-emerald-950 to-teal-950 p-6 sm:p-8 text-white text-center">
          <div className="w-20 h-20 rounded-2xl bg-white p-2 shadow-xl mx-auto mb-4 flex items-center justify-center">
            <img
              src={ANSOR_LOGO_PATH}
              alt="Logo Resmi GP ANSOR"
              className="w-full h-full object-contain"
            />
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            ANSOR CONNECT
          </h1>
          <p className="text-xs sm:text-sm text-emerald-200 font-medium mt-1">
            PC GP ANSOR Kota Pasuruan — {pacOrgs.length} PAC &amp; {prOrgs.length} Pimpinan Ranting
          </p>

          <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-black bg-amber-400 text-emerald-950 shadow-sm">
            {isRejected ? (
              <>
                <AlertTriangle className="w-4 h-4 text-rose-700" />
                <span>AKSES PERMOHONAN DITOLAK</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4" />
                <span>MENUNGGU PERSETUJUAN ADMIN PC</span>
              </>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed ${
              isRejected
                ? 'bg-rose-50 border-rose-200 text-rose-950'
                : 'bg-amber-50/80 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {isRejected ? (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-extrabold">
                  {isRejected
                    ? 'Permohonan Akses Belum Disetujui'
                    : 'Kebijakan Keamanan & Otorisasi Akun'}
                </p>
                <p className="text-xs opacity-90">
                  {isRejected
                    ? userProfile?.rejectionReason ||
                      'Akun Anda belum disetujui. Hubungi Sekretariat PC GP ANSOR Kota Pasuruan untuk konfirmasi.'
                    : `Untuk menjaga kerahasiaan data kader di ${pacOrgs.length} PAC dan ${prOrgs.length} Pimpinan Ranting se-Kota Pasuruan, akun Google Anda harus diverifikasi terlebih dahulu oleh Super Admin PC GP ANSOR Kota Pasuruan.`}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt="Avatar"
                className="w-12 h-12 rounded-full ring-2 ring-emerald-600/30 object-cover shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-base shrink-0">
                {(currentUser?.displayName || currentUser?.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900 text-sm truncate">
                {currentUser?.displayName || 'Pengguna Baru'}
              </p>
              <p className="text-xs text-slate-600 font-mono flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate">{currentUser?.email}</span>
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                  Status: {userProfile?.status === 'approved' ? 'Disetujui' : 'Menunggu Verifikasi'}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmitRequest} className="space-y-4 text-xs sm:text-sm">
            <div className="space-y-1">
              <label htmlFor="pending-org-select" className="block font-bold text-slate-800 text-xs">
                Asal Pimpinan Cabang / PAC / Ranting Anda
              </label>
              <select
                id="pending-org-select"
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl bg-white font-medium text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <option value={ROOT_ORG_ID}>PC GP ANSOR Kota Pasuruan (Pimpinan Cabang)</option>
                <optgroup label={`Pimpinan Anak Cabang (${pacOrgs.length} PAC)`}>
                  {pacOrgs.map((pac) => (
                    <option key={pac.id} value={pac.id}>
                      {pac.name} ({pac.code})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Pimpinan Ranting (34 PR Kelurahan)">
                  {prOrgs.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name} — Kec. {pr.region}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="pending-phone" className="block font-bold text-slate-800 text-xs">
                Nomor WhatsApp / HP Aktif
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  id="pending-phone"
                  type="text"
                  required
                  placeholder="081234567890"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="pending-note" className="block font-bold text-slate-800 text-xs">
                Keterangan / Jabatan di Organisasi
              </label>
              <textarea
                id="pending-note"
                rows={2}
                placeholder="Contoh: Sekretaris PAC GP ANSOR Panggungrejo masa khidmat 2024-2026..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 text-xs sm:text-sm"
              />
            </div>

            {saveSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Permohonan verifikasi berhasil dikirimkan ke Admin PC!</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4 text-amber-300" />
              <span>{isSubmitting ? 'Mengirim Data...' : 'Kirim / Perbarui Permohonan Verifikasi'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="text-xs text-slate-600 hover:text-emerald-800 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cek Status Sekarang</span>
            </button>

            <button
              type="button"
              onClick={() => logout()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-rose-700 hover:bg-rose-50 border border-rose-200 font-bold text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar / Ganti Akun</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
