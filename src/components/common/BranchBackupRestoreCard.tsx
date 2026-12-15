import React, { useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Download,
  Upload,
  FileCheck,
  AlertTriangle,
  CheckCircle2,
  FileJson,
  X,
} from 'lucide-react';
import {
  exportBranchData,
  importBranchData,
  BranchBackupData,
} from '../../lib/backupService.ts';

export const BranchBackupRestoreCard: React.FC = () => {
  const { currentOrganization, currentUser } = useAuth();
  const { confirmAction } = useFeedback();

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedBackup, setParsedBackup] = useState<BranchBackupData | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const userEmail = currentUser?.email || 'admin@ansorkotapasuruan.or.id';
  const branchId = currentOrganization.id;
  const branchName = currentOrganization.name;

  const handleExport = async () => {
    setIsExporting(true);
    setStatusMessage(null);
    try {
      await exportBranchData(branchId, branchName, userEmail);
      setStatusMessage({
        type: 'success',
        text: `Cadangan data ${branchName} berhasil diunduh dalam format JSON.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Gagal mengekspor data unit: ' + (err?.message || err),
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text) as BranchBackupData;
        if (parsed.type !== 'BRANCH_BACKUP' || !parsed.data) {
          throw new Error('Berkas bukan cadangan data unit GP ANSOR yang sah.');
        }
        setParsedBackup(parsed);
      } catch (err: any) {
        setStatusMessage({
          type: 'error',
          text: 'Format berkas tidak valid: ' + (err?.message || 'Bukan file JSON cadangan ANSOR CONNECT.'),
        });
        setParsedBackup(null);
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = async () => {
    if (!parsedBackup) return;

    if (restoreMode === 'replace') {
      const confirmed = await confirmAction({
        title: 'Konfirmasi Timpa Data Unit',
        message: `Mode "Timpa Penuh" akan menghapus data lama ${branchName} sebelum memulihkan dari berkas cadangan ini. Lanjutkan?`,
        confirmLabel: 'Ya, Timpa & Pulihkan',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setIsImporting(true);
    setStatusMessage(null);
    try {
      const res = await importBranchData(parsedBackup, branchId, userEmail, restoreMode);
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setParsedBackup(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Gagal memulihkan cadangan: ' + (err?.message || err),
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <FileJson className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
              Pencadangan &amp; Pemulihan Data Unit (JSON)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cadangkan dan pulihkan data <strong className="text-emerald-900">{branchName}</strong> dalam format JSON resmi ANSOR CONNECT.
            </p>
          </div>
        </div>

        <span className="self-start sm:self-auto px-3 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          Kode: {currentOrganization.code}
        </span>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
              : 'bg-rose-50 text-rose-950 border border-rose-200'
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
            aria-label="Tutup pesan"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 sm:p-6 rounded-2xl border-2 border-emerald-100 bg-emerald-50/30 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-800 text-white flex items-center justify-center font-bold">
                <Download className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  Ekspor Cadangan Data Unit
                </h4>
                <p className="text-[11px] text-emerald-800 font-bold">Unduh Berkas JSON (.json)</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Mengekspor data milik <strong>{branchName}</strong> meliputi kader, alumni, surat masuk/keluar, program kerja, talenta, dan berita ke dalam satu file JSON.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>{isExporting ? 'Mengekspor Data Unit...' : 'Unduh Cadangan JSON Unit Ini'}</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl border-2 border-blue-100 bg-blue-50/30 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-700 text-white flex items-center justify-center font-bold">
                <Upload className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  Impor &amp; Pulihkan Data Unit
                </h4>
                <p className="text-[11px] text-blue-800 font-bold">Kembalikan Data dari Berkas JSON</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Unggah file cadangan JSON untuk memulihkan data PAC atau Ranting jika terjadi kesalahan input.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              aria-label="Pilih berkas JSON cadangan unit"
              onChange={handleFileChange}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-100 file:text-blue-900 hover:file:bg-blue-200 cursor-pointer"
            />

            {parsedBackup && (
              <div className="p-3.5 rounded-xl bg-white border border-blue-200 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-blue-950 font-bold">
                  <FileCheck className="w-4 h-4 text-emerald-600" />
                  <span>Cadangan Terverifikasi: {parsedBackup.branchName}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-600 tabular-nums">
                  <span>Kader: <strong>{parsedBackup.counts.members}</strong></span>
                  <span>Alumni: <strong>{parsedBackup.counts.alumni}</strong></span>
                  <span>Surat: <strong>{parsedBackup.counts.letters}</strong></span>
                  <span>Program: <strong>{parsedBackup.counts.programs}</strong></span>
                  <span>Talenta: <strong>{parsedBackup.counts.talentProfiles}</strong></span>
                  <span>Berita: <strong>{parsedBackup.counts.news}</strong></span>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <span className="block text-[11px] font-bold text-slate-700 mb-1">Metode Pemulihan:</span>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="branchRestoreMode"
                        checked={restoreMode === 'merge'}
                        onChange={() => setRestoreMode('merge')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span>Gabungkan (Merge)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="branchRestoreMode"
                        checked={restoreMode === 'replace'}
                        onChange={() => setRestoreMode('replace')}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span className="text-rose-700 font-bold">Timpa Penuh (Replace)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExecuteImport}
            disabled={isImporting || !parsedBackup}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <Upload className="w-4 h-4 text-amber-300" />
            <span>{isImporting ? 'Memulihkan Data Unit...' : 'Pulihkan Data Unit dari JSON'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
