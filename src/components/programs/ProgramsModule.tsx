import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  CalendarCheck,
  Plus,
  Clock,
  MapPin,
  Edit3,
  Trash2,
  TrendingUp,
  X,
  Upload,
  Camera,
} from 'lucide-react';
import { OrgType, Program, ProgramStatus } from '../../types/index.ts';
import {
  ANSOR_DEPARTMENTS,
  INITIAL_ORGANIZATIONS,
  ROOT_ORG_ID,
} from '../../data/organizationsData.ts';
import { createProgram, updateProgram, deleteProgram } from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';
import { isRecordInOrgScope } from '../../lib/orgUtils.ts';

interface ProgramsModuleProps {
  programs: Program[];
  onRefresh?: () => void;
}

export const ProgramsModule: React.FC<ProgramsModuleProps> = ({ programs, onRefresh }) => {
  const { isPcAdmin, activeOrgId, allOrganizations } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;

  const [activeTab, setActiveTab] = useState<'all' | OrgType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    department: ANSOR_DEPARTMENTS[0],
    organizationLevel: 'PC' as OrgType,
    organizationId: activeOrgId || ROOT_ORG_ID,
    personInCharge: '',
    purpose: '',
    description: '',
    targetAudience: '',
    startDate: '',
    endDate: '',
    location: 'Kota Pasuruan',
    budget: 0,
    targetParticipants: 0,
    successIndicators: '',
    status: 'planning' as ProgramStatus,
    progressPercentage: 0,
    proposalUrl: '',
    lpjUrl: '',
    documentation: '',
  });

  const scopedPrograms = programs.filter((p) =>
    isRecordInOrgScope(p.organizationId, activeOrgId, orgsSource, p.executorPcId)
  );

  const filteredPrograms = scopedPrograms.filter((p) => {
    if (activeTab !== 'all' && p.organizationLevel !== activeTab) return false;
    if (filterStatus !== 'all' && p.status !== filterStatus) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        p.title.toLowerCase().includes(term) ||
        p.department.toLowerCase().includes(term) ||
        p.location.toLowerCase().includes(term) ||
        p.organizationName.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const handleOpenAdd = () => {
    const defaultOrg = orgsSource.find((o) => o.id === activeOrgId) || orgsSource[0];
    setFormData({
      title: '',
      department: ANSOR_DEPARTMENTS[0],
      organizationLevel: defaultOrg.type || (isPcAdmin ? 'PC' : 'PAC'),
      organizationId: defaultOrg.id,
      personInCharge: '',
      purpose: '',
      description: '',
      targetAudience: 'Kader GP Ansor & Banser Kota Pasuruan',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
      location: defaultOrg.cityKabupaten || 'Kota Pasuruan',
      budget: 5000000,
      targetParticipants: 100,
      successIndicators: '',
      status: 'planning',
      progressPercentage: 0,
      proposalUrl: '',
      lpjUrl: '',
      documentation: '',
    });
    setEditingProgram(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (prog: Program) => {
    setEditingProgram(prog);
    setFormData({
      title: prog.title,
      department: prog.department,
      organizationLevel: prog.organizationLevel,
      organizationId: prog.organizationId,
      personInCharge: prog.personInCharge,
      purpose: prog.purpose,
      description: prog.description,
      targetAudience: prog.targetAudience,
      startDate: prog.startDate,
      endDate: prog.endDate,
      location: prog.location,
      budget: prog.budget,
      targetParticipants: prog.targetParticipants,
      successIndicators: prog.successIndicators,
      status: prog.status,
      progressPercentage: prog.progressPercentage,
      proposalUrl: prog.proposalUrl || '',
      lpjUrl: prog.lpjUrl || '',
      documentation: prog.documentation || '',
    });
    setIsAddModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingPhoto(true);
      const dataUrl = await processImageUpload(file, 900, 600, 0.82);
      setFormData((prev) => ({ ...prev, documentation: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses foto dokumentasi.', 'error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const org = orgsSource.find((o) => o.id === formData.organizationId) || orgsSource[0];
    setIsSaving(true);

    try {
      if (editingProgram) {
        await updateProgram(editingProgram.id, {
          ...formData,
          organizationName: org.name,
          organizationLevel: org.type,
        });
        showToast(`Program kerja "${formData.title}" berhasil diperbarui.`, 'success');
      } else {
        await createProgram({
          ...formData,
          organizationName: org.name,
          organizationLevel: org.type,
        });
        showToast(`Program kerja "${formData.title}" berhasil ditambahkan.`, 'success');
      }

      setIsAddModalOpen(false);
      setEditingProgram(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan program: ' + (err.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const confirmed = await confirmAction({
      title: 'Hapus Program Kerja?',
      message: `Yakin ingin menghapus program kerja "${title}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteProgram(id);
      showToast(`Program kerja "${title}" berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus program: ' + (err.message || err), 'error');
    }
  };

  const handleQuickProgressUpdate = async (id: string, currentVal: number, delta: number) => {
    const newVal = Math.min(100, Math.max(0, currentVal + delta));
    const newStatus: ProgramStatus =
      newVal === 100 ? 'completed' : newVal > 0 ? 'in_progress' : 'planning';
    try {
      await updateProgram(id, { progressPercentage: newVal, status: newStatus });
      showToast(`Progres diperbarui ke ${newVal}%.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal memperbarui progres: ' + (err.message || err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-emerald-800" />
            <h1 className="text-xl font-bold text-slate-900">
              Program Kerja PC, PAC &amp; PR GP ANSOR Kota Pasuruan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Monitoring realisasi kegiatan kaderisasi, MDS Rijalul Ansor, Banser, Bagana, dan pelaporan organisasi.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4 text-amber-300" />
          <span>Buat Program Baru</span>
        </button>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${scopedPrograms.length})` },
              { id: 'PC', label: 'Tingkat PC' },
              { id: 'PAC', label: 'Tingkat PAC' },
              { id: 'PR', label: 'Tingkat PR' },
            ] as const
          ).map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Cari program kerja..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-48 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
          />

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium"
          >
            <option value="all">Semua Status</option>
            <option value="planning">Perencanaan</option>
            <option value="approved">Disetujui</option>
            <option value="in_progress">Sedang Berjalan</option>
            <option value="completed">Selesai</option>
          </select>
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPrograms.map((prog) => (
          <div
            key={prog.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
          >
            <div>
              {prog.documentation && (
                <div className="w-full h-36 rounded-xl overflow-hidden mb-3 border border-slate-100 relative">
                  <img
                    src={prog.documentation}
                    alt={prog.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
                    Dokumentasi Kegiatan
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {prog.organizationLevel} • {prog.department}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {prog.organizationName}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm mt-1.5 leading-snug">
                    {prog.title}
                  </h3>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                    prog.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : prog.status === 'in_progress'
                      ? 'bg-blue-100 text-blue-800'
                      : prog.status === 'approved'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {prog.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>

              <p className="text-xs text-slate-600 mt-2 line-clamp-2">{prog.description}</p>

              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                    Progres Realisasi
                  </span>
                  <span className="text-emerald-800">{prog.progressPercentage}%</span>
                </div>

                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                    style={{ width: `${prog.progressPercentage}%` }}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-400">Update Cepat:</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleQuickProgressUpdate(prog.id, prog.progressPercentage, -10)}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold hover:bg-slate-100 cursor-pointer"
                    >
                      -10%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickProgressUpdate(prog.id, prog.progressPercentage, 10)}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold hover:bg-slate-100 cursor-pointer"
                    >
                      +10%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickProgressUpdate(
                          prog.id,
                          prog.progressPercentage,
                          100 - prog.progressPercentage
                        )
                      }
                      className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold hover:bg-emerald-800 cursor-pointer"
                    >
                      100%
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    {prog.startDate} s/d {prog.endDate}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{prog.location}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500 font-medium truncate">
                PJ: <strong className="text-slate-800">{prog.personInCharge}</strong>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(prog)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(prog.id, prog.title)}
                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  title="Hapus Program"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add / Edit Program */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingProgram ? 'Edit Program Kerja GP ANSOR' : 'Buat Program Kerja GP ANSOR'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                <div className="w-24 h-16 rounded-lg bg-white border border-dashed border-emerald-300 flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                  {formData.documentation ? (
                    <img
                      src={formData.documentation}
                      alt="Dokumentasi"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-1">
                      <Camera className="w-5 h-5 text-emerald-600 mx-auto mb-0.5" />
                      <span className="text-[8px] text-slate-400 font-medium">Foto/Poster</span>
                    </div>
                  )}
                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[8px] font-bold">
                      Kompres...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-medium text-xs shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {formData.documentation ? 'Ganti Foto' : 'Unggah Foto/Poster Kegiatan'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhoto}
                      />
                    </label>
                    {formData.documentation && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, documentation: '' }))}
                        className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Unggah poster atau foto dokumentasi pelaksanaan kegiatan.
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Program Kerja *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: PKD & Diklatsar Banser Kota Pasuruan"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Unit Penyelenggara *
                  </label>
                  <select
                    value={formData.organizationId}
                    onChange={(e) => {
                      const chosen = orgsSource.find((o) => o.id === e.target.value);
                      setFormData({
                        ...formData,
                        organizationId: e.target.value,
                        organizationLevel: chosen?.type || 'PC',
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50"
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
                    Bidang / Satuan Pelaksana
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50"
                  >
                    {ANSOR_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lokasi Kegiatan</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: Gedung PCNU Kota Pasuruan / Ponpes"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Penanggung Jawab (PJ)
                </label>
                <input
                  type="text"
                  value={formData.personInCharge}
                  onChange={(e) => setFormData({ ...formData, personInCharge: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Deskripsi Kegiatan
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status Program</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as ProgramStatus })
                    }
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="planning">Perencanaan</option>
                    <option value="approved">Disetujui</option>
                    <option value="in_progress">Sedang Berjalan</option>
                    <option value="completed">Selesai</option>
                    <option value="postponed">Ditunda</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Progres (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formData.progressPercentage}
                    onChange={(e) =>
                      setFormData({ ...formData, progressPercentage: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  {isSaving
                    ? 'Menyimpan...'
                    : editingProgram
                    ? 'Simpan Perubahan'
                    : 'Buat Program'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
