import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  GraduationCap,
  Search,
  Briefcase,
  Phone,
  MapPin,
  CheckCircle2,
  Download,
  Award,
  Plus,
  Edit3,
  Trash2,
  Upload,
  Camera,
  X,
} from 'lucide-react';
import { Alumni } from '../../types/index.ts';
import {
  INITIAL_ORGANIZATIONS,
  ROOT_ORG_ID,
  TALENT_DOMAINS,
} from '../../data/organizationsData.ts';
import { createAlumni, updateAlumni, deleteAlumni } from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';
import { isRecordInOrgScope } from '../../lib/orgUtils.ts';

interface AlumniModuleProps {
  alumni: Alumni[];
  onRefresh?: () => void;
}

export const AlumniModule: React.FC<AlumniModuleProps> = ({ alumni, onRefresh }) => {
  const { isPcAdmin, activeOrgId, allOrganizations } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const orgsSource = allOrganizations.length > 0 ? allOrganizations : INITIAL_ORGANIZATIONS;

  const [searchTerm, setSearchTerm] = useState('');
  const [filterUnit, setFilterUnit] = useState('all');
  const [filterExpertise, setFilterExpertise] = useState('all');
  const [selectedAlumniDetail, setSelectedAlumniDetail] = useState<Alumni | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAlumni, setEditingAlumni] = useState<Alumni | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    organizationId: activeOrgId || ROOT_ORG_ID,
    lastRoleTitle: 'Ketua PAC',
    servicePeriod: '2020-2024',
    lastEducation: 'S1',
    currentJob: '',
    institution: 'Kota Pasuruan',
    jobTitle: '',
    expertiseArea: TALENT_DOMAINS[4],
    competencies: 'Kepemimpinan, Pemberdayaan Masyarakat',
    cadreHistory: 'PKD 2016, PKL 2018, Diklatsar Banser',
    domicile: 'Kota Pasuruan',
    whatsapp: '081234567890',
    email: 'alumni@ansorkotapasuruan.or.id',
    willingToContribute: true,
    photoUrl: '',
  });

  const handleOpenAdd = () => {
    setEditingAlumni(null);
    setFormData({
      fullName: '',
      organizationId: activeOrgId || ROOT_ORG_ID,
      lastRoleTitle: 'Pengurus PC / PAC',
      servicePeriod: '2020-2024',
      lastEducation: 'S1',
      currentJob: '',
      institution: 'Kota Pasuruan',
      jobTitle: '',
      expertiseArea: TALENT_DOMAINS[4],
      competencies: 'Kepemimpinan, Pengabdian Sosial',
      cadreHistory: 'PKD 2017, PKL 2019',
      domicile: 'Kota Pasuruan',
      whatsapp: '081234567890',
      email: 'alumni@ansorkotapasuruan.or.id',
      willingToContribute: true,
      photoUrl: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (a: Alumni) => {
    setEditingAlumni(a);
    setFormData({
      fullName: a.fullName,
      organizationId: a.organizationId,
      lastRoleTitle: a.lastRoleTitle,
      servicePeriod: a.servicePeriod,
      lastEducation: a.lastEducation,
      currentJob: a.currentJob,
      institution: a.institution,
      jobTitle: a.jobTitle,
      expertiseArea: a.expertiseArea,
      competencies: a.competencies,
      cadreHistory: a.cadreHistory,
      domicile: a.domicile,
      whatsapp: a.whatsapp,
      email: a.email,
      willingToContribute: a.willingToContribute,
      photoUrl: a.photoUrl || '',
    });
    setIsModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingPhoto(true);
      const dataUrl = await processImageUpload(file, 600, 600, 0.82);
      setFormData((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses foto alumni.', 'error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const org = orgsSource.find((o) => o.id === formData.organizationId) || orgsSource[0];
    setIsSaving(true);
    try {
      if (editingAlumni) {
        await updateAlumni(editingAlumni.id, {
          ...formData,
          organizationName: org.name,
        });
        showToast(`Profil alumni ${formData.fullName} berhasil diperbarui.`, 'success');
      } else {
        await createAlumni({
          ...formData,
          organizationName: org.name,
          joinYear: formData.servicePeriod ? formData.servicePeriod.slice(0, 4) : '2020',
          status: 'active',
        });
        showToast(`Data alumni ${formData.fullName} berhasil ditambahkan.`, 'success');
      }

      setIsModalOpen(false);
      setEditingAlumni(null);
      onRefresh?.();
    } catch (error: any) {
      showToast('Gagal menyimpan data alumni: ' + (error.message || error), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const confirmed = await confirmAction({
      title: 'Hapus Data Alumni?',
      message: `Yakin ingin menghapus profil alumni "${name}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteAlumni(id);
      if (selectedAlumniDetail?.id === id) setSelectedAlumniDetail(null);
      showToast(`Data alumni ${name} berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus alumni: ' + (err.message || err), 'error');
    }
  };

  const filteredAlumni = alumni.filter((a) => {
    if (!isRecordInOrgScope(a.organizationId, activeOrgId, orgsSource)) return false;
    if (isPcAdmin && activeOrgId === ROOT_ORG_ID && filterUnit !== 'all' && a.organizationId !== filterUnit) {
      return false;
    }
    if (filterExpertise !== 'all' && a.expertiseArea !== filterExpertise) return false;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        a.fullName.toLowerCase().includes(term) ||
        (a.currentJob || '').toLowerCase().includes(term) ||
        (a.institution || '').toLowerCase().includes(term) ||
        (a.competencies || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const handleExportCSV = () => {
    const headers = [
      'Nama Lengkap,Asal Unit,Jabatan Terakhir,Pendidikan Terakhir,Pekerjaan,Instansi,Bidang Keahlian,WhatsApp,Email,Siap Kontribusi',
    ];
    const rows = filteredAlumni.map(
      (a) =>
        `"${a.fullName}","${a.organizationName}","${a.lastRoleTitle}","${a.lastEducation}","${a.currentJob}","${a.institution}","${a.expertiseArea}","${a.whatsapp}","${a.email}","${a.willingToContribute ? 'Ya' : 'Tidak'}"`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Database_Alumni_GP_Ansor_Kota_Pasuruan_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Berkas CSV alumni berhasil diunduh.', 'info');
  };

  const totalWillingContributors = filteredAlumni.filter((a) => a.willingToContribute).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-amber-600" />
            <h1 className="text-xl font-bold text-slate-900">
              Direktori &amp; Jejaring Alumni GP ANSOR Kota Pasuruan
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Database purna pengurus dan alumni GP Ansor &amp; Banser Kota Pasuruan untuk jejaring profesional, dakwah, dan kolaborasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Tambah Data Alumni</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Alumni Terdata</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              {filteredAlumni.length} Orang
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Siap Berkontribusi</p>
            <p className="text-xl font-bold text-emerald-700 mt-0.5">
              {totalWillingContributors} Alumni
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Jangkauan Wilayah</p>
            <p className="text-xl font-bold text-blue-700 mt-0.5">4 PAC • 34 Kelurahan</p>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama alumni, profesi, instansi, atau keahlian..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>

        {isPcAdmin && activeOrgId === ROOT_ORG_ID && (
          <select
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700"
          >
            <option value="all">Semua Unit Asal</option>
            {orgsSource.map((o) => (
              <option key={o.id} value={o.id}>
                [{o.type}] {o.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={filterExpertise}
          onChange={(e) => setFilterExpertise(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-700"
        >
          <option value="all">Semua Bidang Keahlian</option>
          {TALENT_DOMAINS.map((dom) => (
            <option key={dom} value={dom}>
              {dom}
            </option>
          ))}
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAlumni.map((a) => (
          <div
            key={a.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-900 text-amber-300 font-bold flex items-center justify-center text-base shadow-xs overflow-hidden shrink-0 border border-emerald-700">
                    {a.photoUrl ? (
                      <img
                        src={a.photoUrl}
                        alt={a.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{a.fullName.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{a.fullName}</h3>
                    <p className="text-[11px] text-emerald-800 font-semibold">
                      {a.organizationName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(a)}
                    className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                    title="Edit Alumni"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id, a.fullName)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title="Hapus Alumni"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {a.willingToContribute && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" /> Siap Kolaborasi
                </span>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1.5">
                <div className="flex items-center gap-2 text-slate-700 font-bold">
                  <Briefcase className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">
                    {a.jobTitle} • {a.institution}
                  </span>
                </div>
                <p className="text-slate-500 text-[11px]">
                  Keahlian: <span className="font-medium text-slate-700">{a.expertiseArea}</span>
                </p>
                <p className="text-slate-500 text-[11px]">
                  Riwayat:{' '}
                  <span className="text-slate-700">
                    {a.lastRoleTitle} ({a.servicePeriod})
                  </span>
                </p>
              </div>

              <div className="text-[11px] text-slate-600 space-y-1">
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> Domisili: {a.domicile}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> WA: {a.whatsapp}
                </p>
              </div>
            </div>

            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-medium">
                Alumni GP ANSOR Kota Pasuruan
              </span>
              <button
                type="button"
                onClick={() => setSelectedAlumniDetail(a)}
                className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
              >
                Lihat Portofolio
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add / Edit Alumni */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingAlumni ? 'Edit Profil Alumni GP ANSOR' : 'Tambah Data Alumni GP ANSOR'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-20 h-24 rounded-lg bg-white border border-dashed border-emerald-300 flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                  {formData.photoUrl ? (
                    <img
                      src={formData.photoUrl}
                      alt="Preview Foto Alumni"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-2">
                      <Camera className="w-6 h-6 text-amber-600 mx-auto mb-1" />
                      <span className="text-[9px] text-slate-400 font-medium">Foto Profil</span>
                    </div>
                  )}
                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[9px] font-bold">
                      Memproses...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-medium text-xs shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>{formData.photoUrl ? 'Ganti Foto' : 'Unggah Foto Alumni'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhoto}
                      />
                    </label>
                    {formData.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, photoUrl: '' }))}
                        className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Format JPG/PNG, otomatis dikompresi untuk database alumni.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nama Lengkap &amp; Gelar *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                    placeholder="Contoh: H. Saifuddin Zuhri, M.Pd"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Unit Pimpinan Asal *
                  </label>
                  <select
                    value={formData.organizationId}
                    onChange={(e) =>
                      setFormData({ ...formData, organizationId: e.target.value })
                    }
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
                    Profesi / Sektor Pekerjaan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.currentJob}
                    onChange={(e) => setFormData({ ...formData, currentJob: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Instansi / Perusahaan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.institution}
                    onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jabatan Saat Ini
                  </label>
                  <input
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bidang Keahlian</label>
                  <select
                    value={formData.expertiseArea}
                    onChange={(e) => setFormData({ ...formData, expertiseArea: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50"
                  >
                    {TALENT_DOMAINS.map((dom) => (
                      <option key={dom} value={dom}>
                        {dom}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jabatan Terakhir di GP Ansor
                  </label>
                  <input
                    type="text"
                    value={formData.lastRoleTitle}
                    onChange={(e) => setFormData({ ...formData, lastRoleTitle: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Masa Khidmat</label>
                  <input
                    type="text"
                    value={formData.servicePeriod}
                    onChange={(e) => setFormData({ ...formData, servicePeriod: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pendidikan Terakhir
                  </label>
                  <input
                    type="text"
                    value={formData.lastEducation}
                    onChange={(e) => setFormData({ ...formData, lastEducation: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Domisili</label>
                  <input
                    type="text"
                    value={formData.domicile}
                    onChange={(e) => setFormData({ ...formData, domicile: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">WhatsApp Aktif</label>
                  <input
                    type="text"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kompetensi Utama</label>
                <input
                  type="text"
                  value={formData.competencies}
                  onChange={(e) => setFormData({ ...formData, competencies: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Riwayat Kaderisasi
                </label>
                <input
                  type="text"
                  value={formData.cadreHistory}
                  onChange={(e) => setFormData({ ...formData, cadreHistory: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="willingToContribute"
                  checked={formData.willingToContribute}
                  onChange={(e) =>
                    setFormData({ ...formData, willingToContribute: e.target.checked })
                  }
                  className="rounded text-emerald-800"
                />
                <label
                  htmlFor="willingToContribute"
                  className="font-semibold text-slate-700 cursor-pointer"
                >
                  Bersedia menjadi mentor / mitra kolaborasi program GP ANSOR Kota Pasuruan
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow-xs cursor-pointer"
                >
                  {isSaving
                    ? 'Menyimpan...'
                    : editingAlumni
                    ? 'Perbarui Alumni'
                    : 'Simpan Alumni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Alumni */}
      {selectedAlumniDetail && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                Profil &amp; Jejak Pengabdian Alumni GP ANSOR
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedAlumniDetail(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-emerald-900 text-amber-300 font-bold flex items-center justify-center text-xl shadow-xs overflow-hidden shrink-0 border border-emerald-700">
                  {selectedAlumniDetail.photoUrl ? (
                    <img
                      src={selectedAlumniDetail.photoUrl}
                      alt={selectedAlumniDetail.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{selectedAlumniDetail.fullName.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Nama Lengkap</p>
                  <p className="text-base font-bold text-slate-900">
                    {selectedAlumniDetail.fullName}
                  </p>
                  <p className="text-emerald-800 font-semibold">
                    {selectedAlumniDetail.organizationName}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-slate-400 text-[10px]">Pekerjaan Saat Ini</p>
                  <p className="font-bold text-slate-800">{selectedAlumniDetail.currentJob}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Instansi / Usaha</p>
                  <p className="font-bold text-slate-800">{selectedAlumniDetail.institution}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Jabatan Terakhir di Ansor</p>
                  <p className="font-bold text-slate-800">{selectedAlumniDetail.lastRoleTitle}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px]">Masa Khidmat</p>
                  <p className="font-bold text-slate-800">{selectedAlumniDetail.servicePeriod}</p>
                </div>
              </div>

              <div>
                <p className="text-slate-400 text-[10px] uppercase font-bold">Kompetensi Utama</p>
                <p className="text-slate-800 font-medium mt-1">
                  {selectedAlumniDetail.competencies}
                </p>
              </div>

              <div>
                <p className="text-slate-400 text-[10px] uppercase font-bold">Riwayat Kaderisasi</p>
                <p className="text-slate-800 mt-0.5">{selectedAlumniDetail.cadreHistory}</p>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    const toEdit = selectedAlumniDetail;
                    setSelectedAlumniDetail(null);
                    handleOpenEdit(toEdit);
                  }}
                  className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profil</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedAlumniDetail(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
