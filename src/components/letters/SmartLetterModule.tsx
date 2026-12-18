import React, { useMemo, useState } from 'react';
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
  FileText,
  Check,
  Clock,
  Building2,
} from 'lucide-react';
import { Disposition, Letter, LetterStatus, LetterType, OrgType } from '../../types/index.ts';
import {
  ANSOR_LOGO_PATH,
  INITIAL_ORGANIZATIONS,
  LETTER_INDEX_STANDARDS,
  ROOT_ORG_ID,
} from '../../data/organizationsData.ts';
import {
  confirmLetterReceipt,
  createDisposition,
  createLetter,
  deleteLetter,
  updateDispositionStatus,
  updateLetter,
  updateLetterStatusByRecipient,
} from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';
import { generateAnsorLetterNumber, isRecordInOrgScope } from '../../lib/orgUtils.ts';
import {
  buildValidatedLetterPayload,
  EXTERNAL_ORG_ID,
  getDestinationOptionsForOrg,
  getLetterDirectionForOrg,
  isBroadcastDestination,
  isLetterReceivedByOrg,
  isLetterVisibleToOrg,
  matchOrganizationByName,
  sanitizeOrgId,
} from '../../lib/letterUtils.ts';

interface SmartLetterModuleProps {
  letters: Letter[];
  dispositions?: Disposition[];
  onRefresh?: () => void;
}

const LETTER_STATUS_LABELS: Record<LetterStatus, { label: string; badgeClass: string }> = {
  draft: { label: 'Draf', badgeClass: 'bg-slate-100 text-slate-700' },
  sent: { label: 'Terkirim', badgeClass: 'bg-sky-100 text-sky-800' },
  received: { label: 'Diterima', badgeClass: 'bg-emerald-100 text-emerald-800' },
  verified: { label: 'Terverifikasi', badgeClass: 'bg-teal-100 text-teal-800' },
  dispositioned: { label: 'Didisposisikan', badgeClass: 'bg-purple-100 text-purple-800' },
  processed: { label: 'Diproses', badgeClass: 'bg-amber-100 text-amber-800' },
  archived: { label: 'Diarsipkan', badgeClass: 'bg-slate-200 text-slate-700' },
};

export const SmartLetterModule: React.FC<SmartLetterModuleProps> = ({
  letters,
  dispositions = [],
  onRefresh,
}) => {
  const { isPcAdmin, isSuperAdmin, activeOrgId, allOrganizations, currentOrganization } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;
  const activeOrg =
    orgsSource.find((o) => o.id === activeOrgId) || currentOrganization || INITIAL_ORGANIZATIONS[0];

  const [activeTab, setActiveTab] = useState<'masuk' | 'keluar' | 'arsip'>('masuk');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterIndex, setFilterIndex] = useState('all');
  const [selectedLetterDetail, setSelectedLetterDetail] = useState<Letter | null>(null);

  // AI OCR Scanner State
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [ocrBase64, setOcrBase64] = useState<string | null>(null);
  const [ocrMimeType, setOcrMimeType] = useState<string>('');
  const [archiveScanBase64, setArchiveScanBase64] = useState<string>('');
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual / Edit Form State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingLetter, setEditingLetter] = useState<Letter | null>(null);
  const [isUploadingLetterFile, setIsUploadingLetterFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingReceiptId, setConfirmingReceiptId] = useState<string | null>(null);

  const destinationOptions = useMemo(
    () => getDestinationOptionsForOrg(activeOrg, orgsSource),
    [activeOrg, orgsSource]
  );

  const createDefaultLetterForm = (type: LetterType = 'keluar') => {
    const level: OrgType = activeOrg?.type || 'PC';
    const unitOutgoingCount = letters.filter((l) => l.originOrgId === activeOrg.id).length;
    const seq = unitOutgoingCount + 1;
    const defaultDest =
      type === 'keluar'
        ? activeOrg.type === 'PC'
          ? { id: 'all-pac-pr', name: 'Seluruh PAC & PR Se-Kota Pasuruan' }
          : activeOrg.type === 'PAC'
          ? { id: ROOT_ORG_ID, name: 'PC GP ANSOR Kota Pasuruan' }
          : {
              id: activeOrg.parentOrgId || ROOT_ORG_ID,
              name:
                orgsSource.find((o) => o.id === activeOrg.parentOrgId)?.name ||
                'PC GP ANSOR Kota Pasuruan',
            }
        : { id: activeOrg.id, name: activeOrg.name };

    return {
      indexCode: type === 'keluar' ? 'A' : 'J',
      letterNumber:
        type === 'keluar'
          ? generateAnsorLetterNumber({
              sequenceNumber: seq,
              level,
              indexCode: 'A',
            })
          : '',
      letterType: type,
      organizationLevel: level,
      originOrgId: type === 'keluar' ? activeOrg.id : EXTERNAL_ORG_ID,
      originOrgName: type === 'keluar' ? activeOrg.name : '',
      destinationOrgId: defaultDest.id,
      destinationOrgName: defaultDest.name,
      subject: '',
      activityName: '',
      issueDate: new Date().toISOString().slice(0, 10),
      activityDate: '',
      activityTime: '',
      activityLocation: 'Kota Pasuruan',
      personInCharge: '',
      signerName: type === 'keluar' ? activeOrg.chairman || '' : '',
      signerTitle: 'Ketua',
      attachments: '1 Berkas',
      notes: '',
      status: (type === 'keluar' ? 'sent' : 'received') as LetterStatus,
      summary: '',
      confidenceScore: 1.0,
      extractedByAi: false,
      needsVerificationFields: [] as string[],
      fileUrl: '',
      receivedByOrgIds: type === 'masuk' ? [activeOrg.id] : ([] as string[]),
    };
  };

  const [letterForm, setLetterForm] = useState(() => createDefaultLetterForm('keluar'));

  // Disposition State
  const [isDispModalOpen, setIsDispModalOpen] = useState(false);
  const [dispLetter, setDispLetter] = useState<Letter | null>(null);
  const [dispForm, setDispForm] = useState({
    instructions: '',
    priority: 'penting' as 'normal' | 'penting' | 'segera' | 'rahasia',
    deadline: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
    targetUserName: `Sekretaris ${activeOrg.name}`,
    notes: '',
  });

  // Perspective-aware scoping & counts
  const scopedLetters = useMemo(() => {
    return letters
      .filter((l) => isLetterVisibleToOrg(l, activeOrgId, orgsSource))
      .slice()
      .sort((a, b) =>
        (b.createdAt || b.issueDate || '').localeCompare(a.createdAt || a.issueDate || '')
      );
  }, [letters, activeOrgId, orgsSource]);

  const masukCount = useMemo(
    () =>
      scopedLetters.filter(
        (l) => getLetterDirectionForOrg(l, activeOrgId, orgsSource) === 'masuk'
      ).length,
    [scopedLetters, activeOrgId, orgsSource]
  );

  const keluarCount = useMemo(
    () =>
      scopedLetters.filter(
        (l) => getLetterDirectionForOrg(l, activeOrgId, orgsSource) === 'keluar'
      ).length,
    [scopedLetters, activeOrgId, orgsSource]
  );

  const filteredLetters = useMemo(() => {
    return scopedLetters.filter((l) => {
      const effectiveDir = getLetterDirectionForOrg(l, activeOrgId, orgsSource);
      if (activeTab === 'masuk' && effectiveDir !== 'masuk') return false;
      if (activeTab === 'keluar' && effectiveDir !== 'keluar') return false;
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
  }, [scopedLetters, activeTab, filterIndex, searchTerm, activeOrgId, orgsSource]);

  const canManageLetter = (ltr: Letter): boolean => {
    if (isSuperAdmin || isPcAdmin) return true;
    if (isRecordInOrgScope(ltr.originOrgId, activeOrgId, orgsSource)) return true;
    if (
      ltr.letterType === 'masuk' &&
      isRecordInOrgScope(ltr.destinationOrgId, activeOrgId, orgsSource)
    ) {
      return true;
    }
    return false;
  };

  const handleLetterFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingLetterFile(true);
      const dataUrl = await processImageUpload(file, 960, 1360, 0.78, 220_000);
      setLetterForm((prev) => ({ ...prev, fileUrl: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses foto scan surat.', 'error');
    } finally {
      setIsUploadingLetterFile(false);
    }
  };

  const handleOpenCreateLetter = (type: LetterType) => {
    setEditingLetter(null);
    setLetterForm(createDefaultLetterForm(type));
    setIsManualModalOpen(true);
  };

  const handleOpenEditLetter = (ltr: Letter) => {
    setEditingLetter(ltr);
    setLetterForm({
      indexCode: ltr.indexCode || 'A',
      letterNumber: ltr.letterNumber,
      letterType: ltr.letterType,
      organizationLevel: ltr.organizationLevel || activeOrg.type,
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
      receivedByOrgIds: ltr.receivedByOrgIds || [],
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

  const handleConfirmReceipt = async (ltr: Letter) => {
    setConfirmingReceiptId(ltr.id);
    try {
      await confirmLetterReceipt(ltr, activeOrgId);
      showToast(
        `Surat ${ltr.letterNumber} dikonfirmasi diterima oleh ${activeOrg.name}.`,
        'success'
      );
      if (selectedLetterDetail?.id === ltr.id) {
        const nextReceived = Array.from(
          new Set([...(ltr.receivedByOrgIds || []), activeOrgId])
        );
        setSelectedLetterDetail({
          ...ltr,
          status:
            !isBroadcastDestination(ltr.destinationOrgId) && ltr.status === 'sent'
              ? 'received'
              : ltr.status,
          receivedByOrgIds: nextReceived,
        });
      }
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal mengonfirmasi penerimaan surat: ' + (err.message || err), 'error');
    } finally {
      setConfirmingReceiptId(null);
    }
  };

  const handleRecipientStatusChange = async (ltr: Letter, nextStatus: LetterStatus) => {
    setConfirmingReceiptId(ltr.id);
    try {
      await updateLetterStatusByRecipient(ltr.id, nextStatus, activeOrgId, ltr.notes);
      showToast(
        `Status surat diperbarui menjadi ${LETTER_STATUS_LABELS[nextStatus]?.label || nextStatus}.`,
        'success'
      );
      if (selectedLetterDetail?.id === ltr.id) {
        setSelectedLetterDetail({
          ...ltr,
          status: nextStatus,
          receivedByOrgIds: Array.from(
            new Set([...(ltr.receivedByOrgIds || []), activeOrgId])
          ),
        });
      }
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal memperbarui status surat: ' + (err.message || err), 'error');
    } finally {
      setConfirmingReceiptId(null);
    }
  };

  const handleConfirmAndSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!letterForm.letterNumber.trim() || !letterForm.subject.trim()) {
      showToast('Nomor surat dan perihal wajib diisi.', 'warning');
      return;
    }
    if (!letterForm.originOrgName.trim() || !letterForm.destinationOrgName.trim()) {
      showToast('Asal pengirim dan tujuan penerima surat wajib diisi.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const payload = buildValidatedLetterPayload({
        ...letterForm,
        organizationLevel: editingLetter
          ? letterForm.organizationLevel
          : activeOrg.type || letterForm.organizationLevel,
      });

      if (editingLetter) {
        const {
          originOrgId: _immutableOrigin,
          ...editableFields
        } = payload;
        await updateLetter(editingLetter.id, editableFields);
        showToast('Perubahan arsip surat berhasil disimpan.', 'success');
      } else {
        await createLetter(payload);
        showToast(
          payload.letterType === 'keluar'
            ? `Surat ${payload.letterNumber} berhasil diterbitkan & dikirim ke ${payload.destinationOrgName}.`
            : `Surat masuk ${payload.letterNumber} berhasil dicatat di arsip ${activeOrg.name}.`,
          'success'
        );
      }
      setIsAiModalOpen(false);
      setIsManualModalOpen(false);
      setEditingLetter(null);
      setScanResult(null);
      setSelectedFile(null);
      setOcrBase64(null);
      setArchiveScanBase64('');
      setActiveTab(payload.letterType);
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
    setOcrBase64(null);
    setArchiveScanBase64('');

    const isPdf = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');

    if (!isPdf && !isImage) {
      setScanError('Format file tidak didukung. Pilih file gambar (JPG/PNG/WEBP) atau PDF.');
      return;
    }

    if (isPdf) {
      if (file.size > 3_000_000) {
        setScanError(
          'Ukuran PDF melebihi 3 MB. Kompres PDF di bawah 3 MB agar pemindaian AI berjalan lancar.'
        );
        return;
      }
      setIsPreparingFile(true);
      const reader = new FileReader();
      reader.onerror = () => {
        setIsPreparingFile(false);
        setScanError('Gagal membaca dokumen PDF.');
      };
      reader.onloadend = () => {
        setOcrBase64(reader.result as string);
        setOcrMimeType('application/pdf');
        setArchiveScanBase64('');
        setIsPreparingFile(false);
      };
      reader.readAsDataURL(file);
      return;
    }

    // Image upload: generate high-legibility JPEG for OCR + compact JPEG for Firestore archive
    setIsPreparingFile(true);
    try {
      const [forOcr, forArchive] = await Promise.all([
        processImageUpload(file, 1400, 1900, 0.85, 850_000),
        processImageUpload(file, 960, 1360, 0.76, 220_000),
      ]);
      setOcrBase64(forOcr);
      setOcrMimeType('image/jpeg');
      setArchiveScanBase64(forArchive);
    } catch (err: any) {
      setScanError(err?.message || 'Gagal menyiapkan gambar untuk pemindaian OCR.');
    } finally {
      setIsPreparingFile(false);
    }
  };

  const handleProcessWithAi = async () => {
    if (!ocrBase64 || !selectedFile || !ocrMimeType) return;

    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetch('/api/smart-letter/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: ocrBase64,
          mimeType: ocrMimeType,
          fileName: selectedFile.name,
        }),
      });

      const rawText = await response.text();
      let resJson: any = {};
      try {
        resJson = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(
          response.status === 413
            ? 'Ukuran berkas terlalu besar untuk server. Gunakan berkas di bawah 3 MB.'
            : `Respons server tidak valid (HTTP ${response.status}). Silakan coba lagi.`
        );
      }

      if (!response.ok || !resJson.success) {
        throw new Error(resJson.error || `Gagal membaca dokumen (HTTP ${response.status}).`);
      }

      const extracted = resJson.data || {};
      setScanResult(extracted);

      const matchedOrigin = matchOrganizationByName(extracted.originOrg, orgsSource);
      const matchedDest = matchOrganizationByName(extracted.destinationOrg, orgsSource);

      const resolvedOriginId = matchedOrigin ? matchedOrigin.id : EXTERNAL_ORG_ID;
      const resolvedOriginName =
        extracted.originOrg || matchedOrigin?.name || 'Pengirim Surat';

      const isSelfOrigin = resolvedOriginId === activeOrg.id;
      const resolvedLetterType: LetterType = isSelfOrigin ? 'keluar' : 'masuk';

      const resolvedDestId =
        resolvedLetterType === 'masuk'
          ? activeOrg.id
          : matchedDest?.id || ROOT_ORG_ID;
      const resolvedDestName =
        resolvedLetterType === 'masuk'
          ? activeOrg.name
          : extracted.destinationOrg || matchedDest?.name || 'PC GP ANSOR Kota Pasuruan';

      setLetterForm({
        indexCode: extracted.indexCode || 'A',
        letterNumber:
          extracted.letterNumber ||
          `OCR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
        letterType: resolvedLetterType,
        organizationLevel: activeOrg.type || 'PC',
        originOrgId: resolvedOriginId,
        originOrgName: resolvedOriginName,
        destinationOrgId: resolvedDestId,
        destinationOrgName: resolvedDestName,
        subject: extracted.subject || 'Surat Tanpa Perihal (Hasil Scan OCR)',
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
        status: resolvedLetterType === 'masuk' ? 'received' : 'sent',
        summary: extracted.summary || '',
        confidenceScore: extracted.confidence ?? 0.9,
        extractedByAi: true,
        needsVerificationFields: extracted.needsVerificationFields || [],
        fileUrl: archiveScanBase64,
        receivedByOrgIds: resolvedLetterType === 'masuk' ? [activeOrg.id] : [],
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
      targetUserName: `Sekretaris ${activeOrg.name}`,
      notes: '',
    });
    setIsDispModalOpen(true);
  };

  const handleSubmitDisposition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispLetter) return;

    setIsSaving(true);
    try {
      await createDisposition(
        {
          letterId: dispLetter.id,
          letterNumber: dispLetter.letterNumber,
          senderOrgId: activeOrgId,
          instructions: dispForm.instructions,
          priority: dispForm.priority,
          deadline: dispForm.deadline,
          targetUserName: dispForm.targetUserName,
          status: 'didisposisikan',
          notes: dispForm.notes,
        },
        {
          isBroadcast: isBroadcastDestination(dispLetter.destinationOrgId),
          issuerOrgId: activeOrgId,
        }
      );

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

  const handleUpdateDisposition = async (dispId: string, status: Disposition['status']) => {
    try {
      await updateDispositionStatus(dispId, status);
      showToast(`Status disposisi diperbarui (${status}).`, 'success');
    } catch (err: any) {
      showToast('Gagal memperbarui disposisi: ' + (err.message || err), 'error');
    }
  };

  const selectedLetterDispositions = useMemo(() => {
    if (!selectedLetterDetail) return [];
    return dispositions.filter((d) => d.letterId === selectedLetterDetail.id);
  }, [dispositions, selectedLetterDetail]);

  const resolveOrgNames = (orgIds?: string[]) => {
    if (!orgIds || orgIds.length === 0) return [];
    return orgIds.map((id) => orgsSource.find((o) => o.id === id)?.name || id);
  };

  const selectableOriginOrgs = useMemo(() => {
    return orgsSource
      .slice()
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  }, [orgsSource]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="w-6 h-6 text-purple-700 shrink-0" />
            <h1 className="text-xl font-bold text-slate-900">
              ANSOR SMART LETTER — Persuratan Digital Kota Pasuruan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Unit aktif:{' '}
            <strong className="text-emerald-800">{activeOrg.name}</strong> ({activeOrg.type}) ·
            Kirim, terima, dan disposisi surat antar PC, 4 PAC, dan 34 PR dengan AI OCR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsAiModalOpen(true);
              setScanResult(null);
              setSelectedFile(null);
              setOcrBase64(null);
              setArchiveScanBase64('');
              setScanError(null);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-800 hover:from-purple-800 hover:to-indigo-900 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>AI OCR Surat Reader</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateLetter('masuk')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Inbox className="w-4 h-4 text-amber-300" />
            <span>Catat Surat Masuk</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateLetter('keluar')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Buat &amp; Kirim Surat</span>
          </button>
        </div>
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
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
            <span>Surat Masuk ({masukCount})</span>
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
            <span>Surat Keluar ({keluarCount})</span>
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
                filteredLetters.map((ltr) => {
                  const effectiveDir = getLetterDirectionForOrg(ltr, activeOrgId, orgsSource);
                  const isReceivedHere = isLetterReceivedByOrg(ltr, activeOrgId);
                  const isTargetedToCurrent =
                    effectiveDir === 'masuk' &&
                    (ltr.destinationOrgId === activeOrgId ||
                      isBroadcastDestination(ltr.destinationOrgId));
                  const statusMeta = LETTER_STATUS_LABELS[ltr.status] || {
                    label: ltr.status,
                    badgeClass: 'bg-slate-100 text-slate-700',
                  };
                  const ltrDispCount = dispositions.filter((d) => d.letterId === ltr.id).length;

                  return (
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
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              <span
                                className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  effectiveDir === 'masuk'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                Surat {effectiveDir}
                              </span>
                              {ltrDispCount > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                                  {ltrDispCount} Disposisi
                                </span>
                              )}
                            </div>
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
                      <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                        {ltr.issueDate}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                          {effectiveDir === 'keluar' &&
                            (ltr.receivedByOrgIds?.length || 0) > 0 && (
                              <span className="text-[9px] font-bold text-emerald-700">
                                Dibaca {ltr.receivedByOrgIds!.length} unit
                              </span>
                            )}
                          {isTargetedToCurrent && !isReceivedHere && (
                            <button
                              type="button"
                              disabled={confirmingReceiptId === ltr.id}
                              onClick={() => handleConfirmReceipt(ltr)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>
                                {confirmingReceiptId === ltr.id ? 'Memproses...' : 'Terima Surat'}
                              </span>
                            </button>
                          )}
                          {ltr.extractedByAi && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                              <Sparkles className="w-2.5 h-2.5" /> AI OCR
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedLetterDetail(ltr)}
                            className="p-1.5 text-slate-600 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                            title="Lihat Detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {effectiveDir === 'masuk' && (
                            <button
                              type="button"
                              onClick={() => handleOpenDisposition(ltr)}
                              className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                              title="Buat Disposisi"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}

                          {canManageLetter(ltr) && (
                            <>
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
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Mail className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">Tidak ada arsip surat ditemukan</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Gunakan AI OCR Surat Reader, Catat Surat Masuk, atau Buat &amp; Kirim Surat.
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
                    Pemindaian Otomatis Surat Resmi untuk {activeOrg.name}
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
                      Pilih Dokumen Surat Resmi (Foto / Scan / PDF)
                    </p>
                    <p className="text-xs text-slate-500">
                      Mendukung JPG, PNG, WEBP (otomatis dikompres) dan PDF maksimal 3 MB
                    </p>
                    {selectedFile && (
                      <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-100 text-purple-900 text-xs font-bold border border-purple-300">
                        <FileCheck className="w-4 h-4" />
                        <span>
                          {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
                          {isPreparingFile ? ' — Menyiapkan berkas...' : ''}
                        </span>
                      </div>
                    )}
                  </label>
                </div>

                {archiveScanBase64 && (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <img
                      src={archiveScanBase64}
                      alt="Pratinjau surat"
                      className="w-16 h-20 object-cover rounded-lg border border-slate-200 shrink-0"
                    />
                    <div className="text-xs text-slate-600">
                      <p className="font-bold text-slate-800">Gambar siap dipindai AI OCR</p>
                      <p className="text-[11px] text-slate-500">
                        Lampiran gambar otomatis dioptimalkan agar tersimpan aman di arsip digital.
                      </p>
                    </div>
                  </div>
                )}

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
                    disabled={!ocrBase64 || isPreparingFile || isScanning}
                    onClick={handleProcessWithAi}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-800 hover:bg-purple-900 text-white font-bold text-xs shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {isPreparingFile
                        ? 'Menyiapkan Berkas...'
                        : isScanning
                        ? 'Menganalisis Surat...'
                        : 'Ekstrak Isi Surat Otomatis'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {scanResult && (
              <form onSubmit={handleConfirmAndSaveLetter} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-purple-700 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-purple-950">
                        Ekstraksi Gemini Berhasil — Akurasi{' '}
                        {((scanResult.confidence || 0.9) * 100).toFixed(0)}%
                      </p>
                      <p className="text-[11px] text-purple-700">
                        Periksa asal pengirim, tujuan penerima, nomor surat, dan perihal sebelum menyimpan.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScanResult(null)}
                    className="text-xs font-bold text-purple-800 underline hover:text-purple-950 cursor-pointer self-start sm:self-auto"
                  >
                    Pindai Ulang
                  </button>
                </div>

                {letterForm.needsVerificationFields?.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                    <span className="font-bold">Perlu cek ulang: </span>
                    {letterForm.needsVerificationFields.join(', ')}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Kategori Arah Surat
                    </label>
                    <select
                      value={letterForm.letterType}
                      onChange={(e) => {
                        const nextType = e.target.value as LetterType;
                        setLetterForm((prev) => ({
                          ...prev,
                          letterType: nextType,
                          status: nextType === 'masuk' ? 'received' : 'sent',
                          originOrgId: nextType === 'keluar' ? activeOrg.id : prev.originOrgId,
                          originOrgName: nextType === 'keluar' ? activeOrg.name : prev.originOrgName,
                          destinationOrgId:
                            nextType === 'masuk' ? activeOrg.id : prev.destinationOrgId,
                          destinationOrgName:
                            nextType === 'masuk' ? activeOrg.name : prev.destinationOrgName,
                        }));
                      }}
                      className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                    >
                      <option value="masuk">Surat Masuk (Diterima {activeOrg.name})</option>
                      <option value="keluar">Surat Keluar (Dikirim {activeOrg.name})</option>
                    </select>
                  </div>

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

                  <div className="md:col-span-2">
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
                      Unit Pengirim *
                    </label>
                    <select
                      value={letterForm.originOrgId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const matched = orgsSource.find((o) => o.id === nextId);
                        setLetterForm((prev) => ({
                          ...prev,
                          originOrgId: nextId,
                          originOrgName: matched
                            ? matched.name
                            : nextId === EXTERNAL_ORG_ID &&
                              orgsSource.some((o) => o.name === prev.originOrgName)
                            ? ''
                            : prev.originOrgName,
                        }));
                      }}
                      className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold mb-1.5"
                    >
                      <option value={EXTERNAL_ORG_ID}>Pihak Eksternal / Instansi Luar</option>
                      {selectableOriginOrgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          [{o.type}] {o.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={letterForm.originOrgName}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, originOrgName: e.target.value })
                      }
                      placeholder="Nama instansi / pimpinan pengirim"
                      className="w-full px-3 py-2 border rounded-xl font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unit Tujuan Penerima *
                    </label>
                    <select
                      value={letterForm.destinationOrgId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const matchedOrg = orgsSource.find((o) => o.id === nextId);
                        const matchedOpt = destinationOptions.find((o) => o.id === nextId);
                        setLetterForm((prev) => ({
                          ...prev,
                          destinationOrgId: nextId,
                          destinationOrgName:
                            matchedOrg?.name || matchedOpt?.name || prev.destinationOrgName,
                        }));
                      }}
                      className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold mb-1.5"
                    >
                      <option value={activeOrg.id}>
                        [{activeOrg.type}] {activeOrg.name} (Unit Ini)
                      </option>
                      {destinationOptions
                        .filter((opt) => opt.id !== activeOrg.id)
                        .map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            [{opt.group}] {opt.name}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={letterForm.destinationOrgName}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, destinationOrgName: e.target.value })
                      }
                      placeholder="Nama pimpinan / instansi penerima"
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
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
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
                    {selectedLetterDetail.originOrgName}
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

            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">
                    Nomor Surat Resmi [{selectedLetterDetail.indexCode}]
                  </p>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      LETTER_STATUS_LABELS[selectedLetterDetail.status]?.badgeClass ||
                      'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {LETTER_STATUS_LABELS[selectedLetterDetail.status]?.label ||
                      selectedLetterDetail.status}
                  </span>
                </div>
                <p className="font-mono font-bold text-sm text-purple-950">
                  {selectedLetterDetail.letterNumber}
                </p>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {selectedLetterDetail.subject}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Asal Pengirim</p>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {selectedLetterDetail.originOrgName}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Tujuan Penerima</p>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {selectedLetterDetail.destinationOrgName}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Tanggal Surat</p>
                  <p className="font-semibold text-slate-800">{selectedLetterDetail.issueDate}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Penandatangan</p>
                  <p className="font-semibold text-slate-800">
                    {selectedLetterDetail.signerName || '-'} ({selectedLetterDetail.signerTitle || 'Pimpinan'})
                  </p>
                </div>
                {selectedLetterDetail.activityDate && (
                  <div>
                    <p className="text-slate-400 text-[10px]">Jadwal Kegiatan</p>
                    <p className="font-semibold text-slate-800">
                      {selectedLetterDetail.activityDate}{' '}
                      {selectedLetterDetail.activityTime ? `• ${selectedLetterDetail.activityTime}` : ''}
                    </p>
                  </div>
                )}
                {selectedLetterDetail.activityLocation && (
                  <div>
                    <p className="text-slate-400 text-[10px]">Lokasi Kegiatan</p>
                    <p className="font-semibold text-slate-800">
                      {selectedLetterDetail.activityLocation}
                    </p>
                  </div>
                )}
              </div>

              {selectedLetterDetail.summary && (
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold">
                    Ringkasan / Catatan Surat
                  </p>
                  <p className="text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 mt-1">
                    {selectedLetterDetail.summary}
                  </p>
                </div>
              )}

              {selectedLetterDetail.fileUrl && (
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold mb-1.5">
                    Lampiran Foto / Scan Dokumen
                  </p>
                  <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 max-h-72 flex items-center justify-center">
                    <img
                      src={selectedLetterDetail.fileUrl}
                      alt={`Scan ${selectedLetterDetail.letterNumber}`}
                      className="max-h-72 w-auto object-contain"
                    />
                  </div>
                </div>
              )}

              {(selectedLetterDetail.receivedByOrgIds?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <p className="text-[10px] font-bold uppercase text-emerald-800 mb-1">
                    Konfirmasi Penerimaan Unit ({selectedLetterDetail.receivedByOrgIds!.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {resolveOrgNames(selectedLetterDetail.receivedByOrgIds).map((name, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-900 font-semibold text-[10px]"
                      >
                        ✓ {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Riwayat Disposisi Pimpinan */}
              <div className="space-y-2">
                <p className="text-slate-500 text-[10px] uppercase font-bold flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-purple-700" />
                  <span>Riwayat Disposisi Pimpinan ({selectedLetterDispositions.length})</span>
                </p>
                {selectedLetterDispositions.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                    Belum ada disposisi pimpinan untuk surat ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedLetterDispositions.map((dsp) => (
                      <div
                        key={dsp.id}
                        className="p-3 rounded-xl bg-purple-50/60 border border-purple-200 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-purple-950">
                            Kepada: {dsp.targetUserName || 'Pengurus'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px] uppercase">
                              {dsp.priority}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-purple-800 text-white font-bold text-[10px] uppercase">
                              {dsp.status}
                            </span>
                          </div>
                        </div>
                        <p className="text-slate-700">{dsp.instructions}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 pt-1">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Tenggat: {dsp.deadline || '-'}
                          </span>
                          {dsp.status !== 'selesai' && (
                            <div className="flex items-center gap-1.5">
                              {dsp.status !== 'diproses' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateDisposition(dsp.id, 'diproses')}
                                  className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                                >
                                  Proses
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleUpdateDisposition(dsp.id, 'selesai')}
                                className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
                              >
                                Tandai Selesai
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {getLetterDirectionForOrg(selectedLetterDetail, activeOrgId, orgsSource) ===
                    'masuk' && (
                    <>
                      {!isLetterReceivedByOrg(selectedLetterDetail, activeOrgId) && (
                        <button
                          type="button"
                          disabled={confirmingReceiptId === selectedLetterDetail.id}
                          onClick={() => handleConfirmReceipt(selectedLetterDetail)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Konfirmasi Terima</span>
                        </button>
                      )}

                      {!isBroadcastDestination(selectedLetterDetail.destinationOrgId) &&
                        selectedLetterDetail.destinationOrgId === activeOrgId &&
                        selectedLetterDetail.status !== 'processed' && (
                          <button
                            type="button"
                            disabled={confirmingReceiptId === selectedLetterDetail.id}
                            onClick={() =>
                              handleRecipientStatusChange(selectedLetterDetail, 'processed')
                            }
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer"
                          >
                            Tandai Diproses
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => {
                          const ltr = selectedLetterDetail;
                          setSelectedLetterDetail(null);
                          handleOpenDisposition(ltr);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs cursor-pointer"
                      >
                        Disposisi Pimpinan
                      </button>
                    </>
                  )}

                  {canManageLetter(selectedLetterDetail) && (
                    <>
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
                          handleDeleteLetter(
                            selectedLetterDetail.id,
                            selectedLetterDetail.letterNumber
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </>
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
                Lembar Disposisi — {activeOrg.name}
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

      {/* MODAL 4: BUAT / CATAT / EDIT SURAT */}
      {isManualModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingLetter
                    ? 'Edit Arsip Surat Resmi'
                    : letterForm.letterType === 'keluar'
                    ? `Buat & Kirim Surat Keluar — ${activeOrg.name}`
                    : `Catat Surat Masuk — ${activeOrg.name}`}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pilih unit tujuan atau asal surat agar pengiriman &amp; penerimaan antar pimpinan otomatis sinkron.
                </p>
              </div>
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
              {!editingLetter && (
                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setLetterForm(createDefaultLetterForm('keluar'))}
                    className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      letterForm.letterType === 'keluar'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Surat Keluar (Kirim)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLetterForm(createDefaultLetterForm('masuk'))}
                    className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      letterForm.letterType === 'masuk'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Inbox className="w-3.5 h-3.5" />
                    <span>Surat Masuk (Catat)</span>
                  </button>
                </div>
              )}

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
                    Foto scan otomatis dikompres agar pengiriman dan penyimpanan selalu berhasil.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Indeks *</label>
                  <select
                    value={letterForm.indexCode}
                    onChange={(e) => {
                      const newIdx = e.target.value;
                      const unitSeq =
                        letters.filter((l) => l.originOrgId === activeOrg.id).length + 1;
                      const newNo =
                        editingLetter || letterForm.letterType === 'masuk'
                          ? letterForm.letterNumber
                          : generateAnsorLetterNumber({
                              sequenceNumber: unitSeq,
                              level: activeOrg.type || letterForm.organizationLevel,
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
                    Nomor Surat Resmi *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 001/PAC/XII-09/A/XII/2026"
                    value={letterForm.letterNumber}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, letterNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* ORIGIN */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Asal Pengirim *</span>
                  </label>

                  {letterForm.letterType === 'keluar' ? (
                    <div className="px-3 py-2 border rounded-xl bg-emerald-50 border-emerald-200 font-bold text-emerald-950">
                      {letterForm.originOrgName}
                    </div>
                  ) : (
                    <>
                      <select
                        value={letterForm.originOrgId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          const matched = orgsSource.find((o) => o.id === nextId);
                          setLetterForm((prev) => ({
                            ...prev,
                            originOrgId: nextId,
                            originOrgName: matched
                              ? matched.name
                              : nextId === EXTERNAL_ORG_ID &&
                                orgsSource.some((o) => o.name === prev.originOrgName)
                              ? ''
                              : prev.originOrgName,
                          }));
                        }}
                        className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold mb-1.5"
                      >
                        <option value={EXTERNAL_ORG_ID}>Pihak Eksternal / Instansi Luar</option>
                        {selectableOriginOrgs
                          .filter((o) => o.id !== activeOrg.id)
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              [{o.type}] {o.name}
                            </option>
                          ))}
                      </select>
                      {(letterForm.originOrgId === EXTERNAL_ORG_ID ||
                        !orgsSource.some((o) => o.id === letterForm.originOrgId)) && (
                        <input
                          type="text"
                          required
                          placeholder="Nama instansi pengirim (mis. Pemkot Pasuruan / PCNU)"
                          value={letterForm.originOrgName}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, originOrgName: e.target.value })
                          }
                          className="w-full px-3 py-2 border rounded-xl"
                        />
                      )}
                    </>
                  )}
                </div>

                {/* DESTINATION */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Send className="w-3.5 h-3.5 text-purple-700" />
                    <span>Tujuan Penerima *</span>
                  </label>

                  {letterForm.letterType === 'masuk' && !isPcAdmin ? (
                    <div className="px-3 py-2 border rounded-xl bg-blue-50 border-blue-200 font-bold text-blue-950">
                      {letterForm.destinationOrgName}
                    </div>
                  ) : (
                    <>
                      <select
                        value={letterForm.destinationOrgId}
                        onChange={(e) => {
                          const nextId = sanitizeOrgId(e.target.value, ROOT_ORG_ID);
                          const matchedOrg = orgsSource.find((o) => o.id === nextId);
                          const matchedOpt = destinationOptions.find((o) => o.id === nextId);
                          setLetterForm((prev) => ({
                            ...prev,
                            destinationOrgId: nextId,
                            destinationOrgName:
                              nextId === EXTERNAL_ORG_ID
                                ? orgsSource.some((o) => o.name === prev.destinationOrgName) ||
                                  destinationOptions.some((o) => o.name === prev.destinationOrgName)
                                  ? ''
                                  : prev.destinationOrgName
                                : matchedOrg?.name || matchedOpt?.name || prev.destinationOrgName,
                          }));
                        }}
                        className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold mb-1.5"
                      >
                        {letterForm.letterType === 'masuk' && (
                          <option value={activeOrg.id}>
                            [{activeOrg.type}] {activeOrg.name}
                          </option>
                        )}
                        {(['Broadcast', 'PC', 'PAC', 'PR', 'Eksternal'] as const).map((grp) => {
                          const groupItems = destinationOptions.filter((o) => o.group === grp);
                          if (groupItems.length === 0) return null;
                          return (
                            <optgroup key={grp} label={grp}>
                              {groupItems.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.name}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>

                      {letterForm.destinationOrgId === EXTERNAL_ORG_ID && (
                        <input
                          type="text"
                          required
                          placeholder="Ketik nama instansi / tujuan eksternal"
                          value={letterForm.destinationOrgName}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, destinationOrgName: e.target.value })
                          }
                          className="w-full px-3 py-2 border rounded-xl"
                        />
                      )}
                    </>
                  )}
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
                  placeholder="Contoh: Undangan Rapat Koordinasi Pimpinan"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jabatan</label>
                  <input
                    type="text"
                    value={letterForm.signerTitle}
                    onChange={(e) => setLetterForm({ ...letterForm, signerTitle: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                    placeholder="Ketua / Sekretaris"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal Kegiatan (Opsional)
                  </label>
                  <input
                    type="date"
                    value={letterForm.activityDate}
                    onChange={(e) => setLetterForm({ ...letterForm, activityDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Lokasi Kegiatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={letterForm.activityLocation}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, activityLocation: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                    placeholder="Tempat / Sekretariat"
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
                  disabled={isSaving || isUploadingLetterFile}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer"
                >
                  {isSaving
                    ? 'Menyimpan...'
                    : editingLetter
                    ? 'Simpan Perubahan'
                    : letterForm.letterType === 'keluar'
                    ? 'Terbitkan & Kirim Surat'
                    : 'Simpan Surat Masuk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
