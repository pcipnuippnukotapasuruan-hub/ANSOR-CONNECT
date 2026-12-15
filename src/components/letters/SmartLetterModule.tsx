import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Mail,
  Sparkles,
  Plus,
  Upload,
  Inbox,
  Send,
  Archive,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  X,
  FileCheck,
  Eye,
  Edit3,
  Trash2,
  Camera,
} from 'lucide-react';
import { Letter, LetterType, LetterStatus, OrgType } from '../../types/index.ts';
import {
  ANSOR_LOGO_PATH,
  INITIAL_ORGANIZATIONS,
  LETTER_INDEX_STANDARDS,
  ROOT_ORG_ID,
} from '../../data/organizationsData.ts';
import {
  createLetter,
  updateLetter,
  deleteLetter,
  createDisposition,
} from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';
import {
  generateAnsorLetterNumber,
  isRecordInOrgScope,
} from '../../lib/orgUtils.ts';

interface SmartLetterModuleProps {
  letters: Letter[];
  onRefresh?: () => void;
}

export const SmartLetterModule: React.FC<SmartLetterModuleProps> = ({ letters, onRefresh }) => {
  const { isPcAdmin, isSuperAdmin, activeOrgId, allOrganizations, currentOrganization } =
    useAuth();
  const { showToast, confirmAction } = useFeedback();

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;

  const [activeTab, setActiveTab] = useState<'masuk' | 'keluar' | 'arsip'>('masuk');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterIndex, setFilterIndex] = useState('all');
  const [selectedLetterDetail, setSelectedLetterDetail] = useState<Letter | null>(null);

  // AI OCR Scanner State
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual / Edit Form State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingLetter, setEditingLetter] = useState<Letter | null>(null);
  const [isUploadingLetterFile, setIsUploadingLetterFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const createDefaultLetterForm = (type: LetterType = 'keluar') => {
    const level: OrgType = currentOrganization?.type || 'PC';
    const seq = letters.length + 1;
    return {
      indexCode: 'A',
      letterNumber: generateAnsorLetterNumber({
        sequenceNumber: seq,
        level,
        indexCode: 'A',
      }),
      letterType: type,
      organizationLevel: level,
      originOrgId: currentOrganization?.id || ROOT_ORG_ID,
      originOrgName: currentOrganization?.name || 'PC GP ANSOR Kota Pasuruan',
      destinationOrgId: type === 'keluar' ? 'all-pac-pr' : ROOT_ORG_ID,
      destinationOrgName:
        type === 'keluar' ? 'Seluruh PAC & PR Se-Kota Pasuruan' : 'PC GP ANSOR Kota Pasuruan',
      subject: '',
      activityName: '',
      issueDate: new Date().toISOString().slice(0, 10),
      activityDate: '',
      activityTime: '',
      activityLocation: 'Kota Pasuruan',
      personInCharge: '',
      signerName: currentOrganization?.chairman || '',
      signerTitle: 'Ketua',
      attachments: '1 Berkas',
      notes: '',
      status: (type === 'keluar' ? 'sent' : 'received') as LetterStatus,
      summary: '',
      confidenceScore: 1.0,
      extractedByAi: false,
      needsVerificationFields: [] as string[],
      fileUrl: '',
    };
  };

  const [letterForm, setLetterForm] = useState(() => createDefaultLetterForm('masuk'));

  // Disposition State
  const [isDispModalOpen, setIsDispModalOpen] = useState(false);
  const [dispLetter, setDispLetter] = useState<Letter | null>(null);
  const [dispForm, setDispForm] = useState({
    instructions: '',
    priority: 'penting' as 'normal' | 'penting' | 'segera' | 'rahasia',
    deadline: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
    targetUserName: 'Sekretaris PC GP ANSOR Kota Pasuruan',
    notes: '',
  });

  const scopedLetters = letters.filter((l) => {
    if (
      activeOrgId === ROOT_ORG_ID ||
      l.destinationOrgId === 'all-pac-pr' ||
      l.destinationOrgId === 'all-units'
    ) {
      if (isSuperAdmin || isPcAdmin || activeOrgId !== ROOT_ORG_ID) {
        if (activeOrgId === ROOT_ORG_ID) return true;
      }
    }
    return isRecordInOrgScope(l.originOrgId, activeOrgId, orgsSource, l.destinationOrgId);
  });

  const filteredLetters = scopedLetters.filter((l) => {
    if (activeTab === 'masuk' && l.letterType !== 'masuk') return false;
    if (activeTab === 'keluar' && l.letterType !== 'keluar') return false;
    if (filterIndex !== 'all' && l.indexCode !== filterIndex) return false;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        l.letterNumber.toLowerCase().includes(term) ||
        l.subject.toLowerCase().includes(term) ||
        l.originOrgName.toLowerCase().includes(term) ||
        l.destinationOrgName.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const handleLetterFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingLetterFile(true);
      const dataUrl = await processImageUpload(file, 1000, 1400, 0.82);
      setLetterForm((prev) => ({ ...prev, fileUrl: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses file scan surat.', 'error');
    } finally {
      setIsUploadingLetterFile(false);
    }
  };

  const handleOpenAddOut = () => {
    setEditingLetter(null);
    setLetterForm(createDefaultLetterForm('keluar'));
    setIsManualModalOpen(true);
  };

  const handleOpenEditLetter = (ltr: Letter) => {
    setEditingLetter(ltr);
    setLetterForm({
      indexCode: ltr.indexCode,
      letterNumber: ltr.letterNumber,
      letterType: ltr.letterType,
      organizationLevel: ltr.organizationLevel,
      originOrgId: ltr.originOrgId,
      originOrgName: ltr.originOrgName,
      destinationOrgId: ltr.destinationOrgId,
      destinationOrgName: ltr.destinationOrgName,
      subject: ltr.subject,
      activityName: ltr.activityName || '',
      issueDate: ltr.issueDate,
      activityDate: ltr.activityDate || '',
      activityTime: ltr.activityTime || '',
      activityLocation: ltr.activityLocation || '',
      personInCharge: ltr.personInCharge || '',
      signerName: ltr.signerName || '',
      signerTitle: ltr.signerTitle || 'Ketua',
      attachments: ltr.attachments || '1 Berkas',
      notes: ltr.notes || '',
      status: ltr.status,
      summary: ltr.summary || '',
      confidenceScore: ltr.confidenceScore || 1.0,
      extractedByAi: !!ltr.extractedByAi,
      needsVerificationFields: ltr.needsVerificationFields || [],
      fileUrl: ltr.fileUrl || '',
    });
    setIsManualModalOpen(true);
  };

  const handleDeleteLetter = async (id: string, letterNo: string) => {
    const confirmed = await confirmAction({
      title: 'Hapus Arsip Surat?',
      message: `Yakin ingin menghapus arsip surat "${letterNo}"?`,
      confirmLabel: 'Hapus Surat',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteLetter(id);
      if (selectedLetterDetail?.id === id) setSelectedLetterDetail(null);
      showToast(`Arsip surat ${letterNo} berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus surat: ' + (err.message || err), 'error');
    }
  };

  const handleConfirmAndSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingLetter) {
        await updateLetter(editingLetter.id, { ...letterForm });
        showToast('Perubahan arsip surat berhasil disimpan.', 'success');
      } else {
        await createLetter({ ...letterForm });
        showToast('Surat resmi berhasil disimpan ke arsip digital GP ANSOR.', 'success');
      }
      setIsAiModalOpen(false);
      setIsManualModalOpen(false);
      setEditingLetter(null);
      setScanResult(null);
      setSelectedFile(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan surat: ' + (err.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setScanError(null);
    setScanResult(null);

    if (file.type === 'application/pdf' && file.size > 4_000_000) {
      setFileBase64(null);
      setScanError('Ukuran PDF melebihi 4 MB. Silakan kompres PDF terlebih dahulu sebelum dipindai.');
      return;
    }

    if (file.type.startsWith('image/') && file.size > 1_200_000) {
      try {
        const compressed = await processImageUpload(file, 1400, 1800, 0.85, 950_000);
        setFileBase64(compressed);
        return;
      } catch (err: any) {
        setScanError(err?.message || 'Gagal mengompresi gambar surat.');
        return;
      }
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFileBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleProcessWithAi = async () => {
    if (!fileBase64 || !selectedFile) return;

    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetch('/api/smart-letter/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64,
          mimeType: selectedFile.type.startsWith('image/') && fileBase64.startsWith('data:image/jpeg')
            ? 'image/jpeg'
            : selectedFile.type,
          fileName: selectedFile.name,
        }),
      });

      const resJson = await response.json();
      if (!response.ok || !resJson.success) {
        throw new Error(resJson.error || 'Gagal membaca dokumen dengan AI OCR.');
      }

      const extracted = resJson.data;
      setScanResult(extracted);

      setLetterForm({
        indexCode: extracted.indexCode || 'A',
        letterNumber: extracted.letterNumber || '',
        letterType: 'masuk',
        organizationLevel: currentOrganization?.type || 'PC',
        originOrgId: 'external-or-pac',
        originOrgName: extracted.originOrg || 'Pengirim Surat',
        destinationOrgId: currentOrganization?.id || ROOT_ORG_ID,
        destinationOrgName:
          extracted.destinationOrg || currentOrganization?.name || 'PC GP ANSOR Kota Pasuruan',
        subject: extracted.subject || '',
        activityName: extracted.activityName || '',
        issueDate: extracted.issueDate || new Date().toISOString().slice(0, 10),
        activityDate: extracted.activityDate || '',
        activityTime: extracted.activityTime || '',
        activityLocation: extracted.activityLocation || '',
        personInCharge: extracted.personInCharge || '',
        signerName: extracted.signerName || '',
        signerTitle: extracted.signerTitle || 'Ketua',
        attachments: extracted.attachments || '1 Berkas',
        notes: extracted.summary || '',
        status: 'received',
        summary: extracted.summary || '',
        confidenceScore: extracted.confidence || 0.9,
        extractedByAi: true,
        needsVerificationFields: extracted.needsVerificationFields || [],
        fileUrl: selectedFile.type.startsWith('image/') ? fileBase64 : '',
      });
    } catch (err: any) {
      setScanError(err.message || 'Terjadi kesalahan saat memproses OCR.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleOpenDisposition = (ltr: Letter) => {
    setDispLetter(ltr);
    setDispForm({
      instructions: `Tindak lanjuti perihal: ${ltr.subject}. Koordinasikan dengan ${ltr.originOrgName}.`,
      priority: 'penting',
      deadline: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
      targetUserName: 'Sekretaris PC GP ANSOR Kota Pasuruan',
      notes: '',
    });
    setIsDispModalOpen(true);
  };

  const handleSubmitDisposition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispLetter) return;

    setIsSaving(true);
    try {
      await createDisposition({
        letterId: dispLetter.id,
        letterNumber: dispLetter.letterNumber,
        senderOrgId: dispLetter.originOrgId,
        instructions: dispForm.instructions,
        priority: dispForm.priority,
        deadline: dispForm.deadline,
        targetUserName: dispForm.targetUserName,
        status: 'didisposisikan',
        notes: dispForm.notes,
      });

      setIsDispModalOpen(false);
      setDispLetter(null);
      showToast('Disposisi pimpinan berhasil diterbitkan.', 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menerbitkan disposisi: ' + (err.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="w-6 h-6 text-purple-700" />
            <h1 className="text-xl font-bold text-slate-900">
              ANSOR SMART LETTER — Persuratan Digital Kota Pasuruan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Sistem persuratan digital PC, 4 PAC, dan 34 PR Kelurahan Kota Pasuruan dengan pembacaan otomatis Gemini AI OCR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsAiModalOpen(true);
              setScanResult(null);
              setSelectedFile(null);
              setScanError(null);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-800 hover:from-purple-800 hover:to-indigo-900 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>AI OCR Surat Reader</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddOut}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Buat Surat Keluar</span>
          </button>
        </div>
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('masuk')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'masuk'
                ? 'bg-purple-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Surat Masuk ({scopedLetters.filter((l) => l.letterType === 'masuk').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('keluar')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'keluar'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Surat Keluar ({scopedLetters.filter((l) => l.letterType === 'keluar').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('arsip')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'arsip'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>Semua Arsip ({scopedLetters.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Cari nomor surat, perihal, asal..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-56 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
          />

          <select
            value={filterIndex}
            onChange={(e) => setFilterIndex(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium"
          >
            <option value="all">Semua Indeks (A-L)</option>
            {LETTER_INDEX_STANDARDS.map((idx) => (
              <option key={idx.code} value={idx.code}>
                {idx.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Indeks &amp; Nomor Surat</th>
                <th className="py-3 px-4">Asal &amp; Tujuan</th>
                <th className="py-3 px-4">Perihal / Kegiatan</th>
                <th className="py-3 px-4">Tanggal Terbit</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLetters.length > 0 ? (
                filteredLetters.map((ltr) => (
                  <tr key={ltr.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-900 font-bold text-xs flex items-center justify-center font-mono shrink-0">
                          {ltr.indexCode}
                        </span>
                        <div>
                          <p className="font-mono font-bold text-slate-900 text-xs">
                            {ltr.letterNumber}
                          </p>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              ltr.letterType === 'masuk'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            Surat {ltr.letterType}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800">Dari: {ltr.originOrgName}</p>
                      <p className="text-[11px] text-slate-500">Ke: {ltr.destinationOrgName}</p>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-bold text-slate-900 line-clamp-1">{ltr.subject}</p>
                      {ltr.activityName && (
                        <p className="text-[10px] text-purple-700 font-medium truncate">
                          Acara: {ltr.activityName}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{ltr.issueDate}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {ltr.status.toUpperCase()}
                        </span>
                        {ltr.extractedByAi && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                            <Sparkles className="w-2.5 h-2.5" /> AI OCR Verified
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedLetterDetail(ltr)}
                          className="p-1.5 text-slate-600 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                          title="Lihat Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditLetter(ltr)}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Surat"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLetter(ltr.id, ltr.letterNumber)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Hapus Surat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        {isPcAdmin && ltr.letterType === 'masuk' && (
                          <button
                            type="button"
                            onClick={() => handleOpenDisposition(ltr)}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Disposisi"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Mail className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">Tidak ada arsip surat ditemukan</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Gunakan AI OCR Scanner atau tombol Buat Surat Keluar untuk menambah arsip.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: AI OCR SCANNER */}
      {isAiModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl p-1 bg-white border border-amber-400 shadow-sm flex items-center justify-center shrink-0">
                  <img
                    src={ANSOR_LOGO_PATH}
                    alt="Logo GP ANSOR"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    AI Smart Letter OCR &amp; Auto-Extraction
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Sistem Pembacaan Dokumen Resmi PC GP ANSOR Kota Pasuruan
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsAiModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!scanResult && (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-purple-200 hover:border-purple-400 bg-purple-50/30 rounded-2xl p-8 text-center transition-all">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                    id="letter-file-input"
                  />
                  <label htmlFor="letter-file-input" className="cursor-pointer space-y-2 block">
                    <Upload className="w-10 h-10 text-purple-600 mx-auto" />
                    <p className="font-bold text-slate-800 text-sm">
                      Pilih Dokumen Surat Resmi GP ANSOR
                    </p>
                    <p className="text-xs text-slate-500">
                      Mendukung PDF hasil scan, JPG, JPEG, dan PNG (maksimal 25MB)
                    </p>
                    {selectedFile && (
                      <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-100 text-purple-900 text-xs font-bold border border-purple-300">
                        <FileCheck className="w-4 h-4" />
                        <span>
                          {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                    )}
                  </label>
                </div>

                {scanError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{scanError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAiModalOpen(false)}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!selectedFile || isScanning}
                    onClick={handleProcessWithAi}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-800 hover:bg-purple-900 text-white font-bold text-xs shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {isScanning ? 'Menganalisis Surat...' : 'Ekstrak Isi Surat Otomatis'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {scanResult && (
              <form onSubmit={handleConfirmAndSaveLetter} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-purple-700" />
                    <div>
                      <p className="text-xs font-bold text-purple-950">
                        Ekstraksi Gemini Berhasil — Akurasi{' '}
                        {((scanResult.confidence || 0.9) * 100).toFixed(0)}%
                      </p>
                      <p className="text-[11px] text-purple-700">
                        Periksa hasil ekstraksi sebelum menyimpan ke database arsip.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScanResult(null)}
                    className="text-xs font-bold text-purple-800 underline hover:text-purple-950 cursor-pointer"
                  >
                    Pindai Ulang
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Kode Indeks Surat *
                    </label>
                    <select
                      value={letterForm.indexCode}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, indexCode: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                    >
                      {LETTER_INDEX_STANDARDS.map((idx) => (
                        <option key={idx.code} value={idx.code}>
                          {idx.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nomor Surat Resmi *
                    </label>
                    <input
                      type="text"
                      required
                      value={letterForm.letterNumber}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, letterNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Asal Pengirim *
                    </label>
                    <input
                      type="text"
                      required
                      value={letterForm.originOrgName}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, originOrgName: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tujuan Penerima *
                    </label>
                    <input
                      type="text"
                      required
                      value={letterForm.destinationOrgName}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, destinationOrgName: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl font-semibold"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Perihal Surat *
                    </label>
                    <input
                      type="text"
                      required
                      value={letterForm.subject}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, subject: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tanggal Terbit
                    </label>
                    <input
                      type="date"
                      value={letterForm.issueDate}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, issueDate: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tanggal Pelaksanaan
                    </label>
                    <input
                      type="date"
                      value={letterForm.activityDate}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, activityDate: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Penandatangan
                    </label>
                    <input
                      type="text"
                      value={letterForm.signerName}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, signerName: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Jabatan Penandatangan
                    </label>
                    <input
                      type="text"
                      value={letterForm.signerTitle}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, signerTitle: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Ringkasan Isi Surat
                    </label>
                    <textarea
                      rows={2}
                      value={letterForm.summary}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, summary: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAiModalOpen(false)}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-md cursor-pointer flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    <span>
                      {isSaving ? 'Menyimpan...' : 'Konfirmasi & Simpan Surat Resmi'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: DETAIL SURAT */}
      {selectedLetterDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl p-1 bg-white border border-amber-400 shadow-sm flex items-center justify-center shrink-0">
                  <img
                    src={ANSOR_LOGO_PATH}
                    alt="Logo GP ANSOR"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Arsip Persuratan Digital GP ANSOR
                  </h3>
                  <p className="text-[10px] text-emerald-800 font-semibold">
                    PC GP ANSOR Kota Pasuruan
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedLetterDetail(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Nomor Surat Resmi</p>
                <p className="font-mono font-bold text-sm text-purple-950">
                  {selectedLetterDetail.letterNumber}
                </p>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {selectedLetterDetail.subject}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-slate-400 text-[10px]">Asal Pengirim</p>
                  <p className="font-bold text-slate-800">{selectedLetterDetail.originOrgName}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Tujuan Penerima</p>
                  <p className="font-bold text-slate-800">
                    {selectedLetterDetail.destinationOrgName}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Tanggal Surat</p>
                  <p className="font-semibold text-slate-800">{selectedLetterDetail.issueDate}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Status Berkas</p>
                  <p className="font-bold text-emerald-700 uppercase">
                    {selectedLetterDetail.status}
                  </p>
                </div>
              </div>

              {selectedLetterDetail.summary && (
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Ringkasan Surat</p>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 mt-1">
                    {selectedLetterDetail.summary}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ltr = selectedLetterDetail;
                      setSelectedLetterDetail(null);
                      handleOpenEditLetter(ltr);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Surat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteLetter(selectedLetterDetail.id, selectedLetterDetail.letterNumber)
                    }
                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>

                  {isPcAdmin && selectedLetterDetail.letterType === 'masuk' && (
                    <button
                      type="button"
                      onClick={() => {
                        const ltr = selectedLetterDetail;
                        setSelectedLetterDetail(null);
                        handleOpenDisposition(ltr);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs cursor-pointer"
                    >
                      Disposisi
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLetterDetail(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DISPOSISI */}
      {isDispModalOpen && dispLetter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                Lembar Disposisi Pimpinan Cabang
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsDispModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Surat Terkait: <strong className="text-slate-900">{dispLetter.letterNumber}</strong>{' '}
              — {dispLetter.subject}
            </p>

            <form onSubmit={handleSubmitDisposition} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Diteruskan Kepada *
                </label>
                <input
                  type="text"
                  required
                  value={dispForm.targetUserName}
                  onChange={(e) => setDispForm({ ...dispForm, targetUserName: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Instruksi Pimpinan *
                </label>
                <textarea
                  rows={3}
                  required
                  value={dispForm.instructions}
                  onChange={(e) => setDispForm({ ...dispForm, instructions: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prioritas</label>
                  <select
                    value={dispForm.priority}
                    onChange={(e) =>
                      setDispForm({ ...dispForm, priority: e.target.value as any })
                    }
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="normal">Normal</option>
                    <option value="penting">Penting</option>
                    <option value="segera">Segera (Urgent)</option>
                    <option value="rahasia">Rahasia</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batas Waktu</label>
                  <input
                    type="date"
                    value={dispForm.deadline}
                    onChange={(e) => setDispForm({ ...dispForm, deadline: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDispModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Mengirim...' : 'Kirim Disposisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: MANUAL / EDIT SURAT */}
      {isManualModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingLetter ? 'Edit Arsip Surat Resmi' : 'Penerbitan Surat Keluar GP ANSOR'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => {
                  setIsManualModalOpen(false);
                  setEditingLetter(null);
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAndSaveLetter} className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                <div className="w-20 h-24 rounded-lg bg-white border border-dashed border-purple-300 flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                  {letterForm.fileUrl ? (
                    <img
                      src={letterForm.fileUrl}
                      alt="Scan Surat"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-1">
                      <Camera className="w-5 h-5 text-purple-600 mx-auto mb-0.5" />
                      <span className="text-[8px] text-slate-400 font-medium">Scan/Foto</span>
                    </div>
                  )}
                  {isUploadingLetterFile && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[8px] font-bold">
                      Kompres...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-medium text-xs shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {letterForm.fileUrl ? 'Ganti Foto Scan' : 'Unggah Foto/Scan Surat'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLetterFileUpload}
                        disabled={isUploadingLetterFile}
                      />
                    </label>
                    {letterForm.fileUrl && (
                      <button
                        type="button"
                        onClick={() => setLetterForm((prev) => ({ ...prev, fileUrl: '' }))}
                        className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Unggah foto berkas surat asli atau bukti fisik scan dokumen.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Indeks *</label>
                  <select
                    value={letterForm.indexCode}
                    onChange={(e) => {
                      const newIdx = e.target.value;
                      const newNo = editingLetter
                        ? letterForm.letterNumber
                        : generateAnsorLetterNumber({
                            sequenceNumber: letters.length + 1,
                            level: letterForm.organizationLevel,
                            indexCode: newIdx,
                          });
                      setLetterForm({ ...letterForm, indexCode: newIdx, letterNumber: newNo });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                  >
                    {LETTER_INDEX_STANDARDS.map((idx) => (
                      <option key={idx.code} value={idx.code}>
                        {idx.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nomor Surat Resmi
                  </label>
                  <input
                    type="text"
                    required
                    value={letterForm.letterNumber}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, letterNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Asal Pengirim *
                  </label>
                  <input
                    type="text"
                    required
                    value={letterForm.originOrgName}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, originOrgName: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tujuan Surat *
                  </label>
                  <input
                    type="text"
                    required
                    value={letterForm.destinationOrgName}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, destinationOrgName: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Perihal Surat *</label>
                <input
                  type="text"
                  required
                  value={letterForm.subject}
                  onChange={(e) => setLetterForm({ ...letterForm, subject: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-semibold"
                  placeholder="Contoh: Undangan Rapat Pleno PC GP ANSOR Kota Pasuruan"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={letterForm.issueDate}
                    onChange={(e) => setLetterForm({ ...letterForm, issueDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Penandatangan</label>
                  <input
                    type="text"
                    value={letterForm.signerName}
                    onChange={(e) => setLetterForm({ ...letterForm, signerName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                    placeholder="Nama Ketua / Sekretaris"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Ringkasan / Catatan
                </label>
                <textarea
                  rows={2}
                  value={letterForm.summary}
                  onChange={(e) => setLetterForm({ ...letterForm, summary: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsManualModalOpen(false);
                    setEditingLetter(null);
                  }}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer"
                >
                  {isSaving
                    ? 'Menyimpan...'
                    : editingLetter
                    ? 'Simpan Perubahan'
                    : 'Terbitkan Surat Keluar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
