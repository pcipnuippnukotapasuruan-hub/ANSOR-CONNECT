import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Briefcase,
  Sparkles,
  Building2,
  MapPin,
  Phone,
  Plus,
  X,
  Edit3,
  Trash2,
} from 'lucide-react';
import { TalentProfile, Partner, Opportunity } from '../../types/index.ts';
import { TALENT_DOMAINS, ROOT_ORG_ID } from '../../data/organizationsData.ts';
import { isRecordInOrgScope } from '../../lib/orgUtils.ts';
import {
  createTalentProfile,
  updateTalentProfile,
  deleteTalentProfile,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
  createPartner,
  updatePartner,
  deletePartner,
} from '../../lib/dataService.ts';

interface TalentConnectModuleProps {
  talents: TalentProfile[];
  partners: Partner[];
  opportunities: Opportunity[];
  onRefresh?: () => void;
}

export const TalentConnectModule: React.FC<TalentConnectModuleProps> = ({
  talents,
  partners,
  opportunities,
  onRefresh,
}) => {
  const { isPcAdmin, activeOrgId, allOrganizations } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const [activeTab, setActiveTab] = useState<'talents' | 'opportunities' | 'partners'>('talents');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // AI Matching state
  const [selectedOppForMatching, setSelectedOppForMatching] = useState<Opportunity | null>(null);
  const [isAiMatching, setIsAiMatching] = useState(false);
  const [matchingResults, setMatchingResults] = useState<any[] | null>(null);

  // Modals
  const [isAddTalentOpen, setIsAddTalentOpen] = useState(false);
  const [editingTalent, setEditingTalent] = useState<TalentProfile | null>(null);

  const [isOppModalOpen, setIsOppModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);

  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

  const defaultOrgId = activeOrgId || ROOT_ORG_ID;

  // Form States
  const [talentForm, setTalentForm] = useState<{
    fullName: string;
    organizationId: string;
    education: string;
    skills: string;
    competencies: string;
    certifications: string;
    workExperience: string;
    portfolio: string;
    careerInterests: string;
    potentialField: string;
    domicile: string;
    contact: string;
    availabilityStatus: 'available' | 'placed' | 'studying' | 'employed';
    consentForMatching: boolean;
    distributionStatus:
      | 'terdata'
      | 'siap_direkomendasikan'
      | 'dalam_seleksi'
      | 'direkomendasikan'
      | 'diterima'
      | 'ditempatkan'
      | 'tidak_lolos'
      | 'selesai';
  }>({
    fullName: '',
    organizationId: defaultOrgId,
    education: 'S1 Sistem Informasi / Teknik Informatika',
    skills: 'React, Node.js, Cloud Firestore, Desain Grafis',
    competencies: 'Pengembangan Aplikasi & Pengelolaan Sistem Informasi',
    certifications: 'Sertifikasi Kompetensi Digital',
    workExperience: '2 tahun Pengembang Web & Media Dakwah',
    portfolio: 'https://github.com/kader-ansor',
    careerInterests: 'Software Engineer / Konsultan Transformasi Digital',
    potentialField: TALENT_DOMAINS[0],
    domicile: 'Kota Pasuruan',
    contact: '081234567890',
    availabilityStatus: 'available',
    consentForMatching: true,
    distributionStatus: 'siap_direkomendasikan',
  });

  const [oppForm, setOppForm] = useState<{
    partnerId: string;
    partnerName: string;
    title: string;
    type: 'job' | 'internship' | 'scholarship' | 'training';
    fieldCategory: string;
    location: string;
    requirements: string;
    deadline: string;
    description: string;
    status: 'open' | 'closed';
  }>({
    partnerId: partners[0]?.id || 'ptn-pemkot-pasuruan',
    partnerName: partners[0]?.name || 'Pemkot Kota Pasuruan / Mitra UMKM',
    title: '',
    type: 'internship',
    fieldCategory: TALENT_DOMAINS[0],
    location: 'Kota Pasuruan',
    requirements: 'Kader GP ANSOR Kota Pasuruan, memiliki portofolio atau sertifikat pelatihan sesuai bidang',
    deadline: new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10),
    description: '',
    status: 'open',
  });

  const [partnerForm, setPartnerForm] = useState<{
    name: string;
    category:
      | 'Pemerintah / Birokrasi'
      | 'BUMN / BUMD'
      | 'Swasta / Korporasi'
      | 'Pesantren / Kampus'
      | 'Lembaga / NGO'
      | 'UMKM';
    contactPerson: string;
    email: string;
    phone: string;
    address: string;
    notes: string;
  }>({
    name: '',
    category: 'Swasta / Korporasi',
    contactPerson: '',
    email: '',
    phone: '',
    address: 'Kota Pasuruan',
    notes: 'Kemitraan strategis pemberdayaan karier, magang, dan kemandirian ekonomi kader GP ANSOR Kota Pasuruan',
  });

  const filteredTalents = talents.filter((t) => {
    if (!isRecordInOrgScope(t.organizationId, activeOrgId, allOrganizations)) return false;
    if (selectedDomain !== 'all' && t.potentialField !== selectedDomain) return false;
    if (selectedStatus !== 'all' && t.distributionStatus !== selectedStatus) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        t.fullName.toLowerCase().includes(term) ||
        t.skills.toLowerCase().includes(term) ||
        t.education.toLowerCase().includes(term) ||
        t.potentialField.toLowerCase().includes(term)
      );
    }
    return true;
  });

  // Call Server-Side AI Talent Matching
  const handleRunAiMatching = async (opp: Opportunity) => {
    setSelectedOppForMatching(opp);
    setIsAiMatching(true);
    setMatchingResults(null);

    try {
      const candidates = talents.filter((t) => t.consentForMatching);
      if (candidates.length === 0) {
        showToast('Belum ada kader yang mengaktifkan persetujuan pencocokan AI.', 'warning');
        setSelectedOppForMatching(null);
        return;
      }

      const response = await fetch('/api/talent/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunity: opp,
          candidates,
        }),
      });

      const resJson = await response.json();
      if (resJson.success) {
        setMatchingResults(resJson.matches || []);
      } else {
        throw new Error(resJson.error || 'Gagal mencocokkan talenta.');
      }
    } catch (err: any) {
      console.error(err);
      showToast('AI Matching gagal: ' + (err.message || 'Terjadi kesalahan server.'), 'error');
      setSelectedOppForMatching(null);
    } finally {
      setIsAiMatching(false);
    }
  };

  // Talent CRUD
  const handleOpenAddTalent = () => {
    setEditingTalent(null);
    setTalentForm({
      fullName: '',
      organizationId: activeOrgId || ROOT_ORG_ID,
      education: 'S1 / D4 / Lulusan Pesantren',
      skills: 'Manajemen Organisasi, Digital Marketing, Desain Grafis',
      competencies: 'Kepemimpinan & Kemandirian Ekonomi Kader',
      certifications: 'Sertifikat PKD / Diklatsar Banser',
      workExperience: '2 tahun pengalaman organisasi & kewirausahaan',
      portfolio: 'https://github.com/kader-ansor',
      careerInterests: 'Pengembangan UMKM / Profesional IT',
      potentialField: TALENT_DOMAINS[0],
      domicile: 'Kota Pasuruan',
      contact: '081234567890',
      availabilityStatus: 'available',
      consentForMatching: true,
      distributionStatus: 'siap_direkomendasikan',
    });
    setIsAddTalentOpen(true);
  };

  const handleOpenEditTalent = (t: TalentProfile) => {
    setEditingTalent(t);
    setTalentForm({
      fullName: t.fullName,
      organizationId: t.organizationId,
      education: t.education,
      skills: t.skills,
      competencies: t.competencies,
      certifications: t.certifications || '',
      workExperience: t.workExperience || '',
      portfolio: t.portfolio || '',
      careerInterests: t.careerInterests,
      potentialField: t.potentialField,
      domicile: t.domicile,
      contact: t.contact,
      availabilityStatus: t.availabilityStatus,
      consentForMatching: t.consentForMatching,
      distributionStatus: t.distributionStatus,
    });
    setIsAddTalentOpen(true);
  };

  const handleSaveTalentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const org = allOrganizations.find((o) => o.id === talentForm.organizationId) || allOrganizations[0];

    try {
      if (editingTalent) {
        await updateTalentProfile(editingTalent.id, {
          ...talentForm,
          organizationName: org.name,
        });
        showToast('Data talenta kader berhasil diperbarui.', 'success');
      } else {
        await createTalentProfile({
          ...talentForm,
          organizationName: org.name,
        });
        showToast('Profil talenta kader berhasil didaftarkan ke sistem pemetaan.', 'success');
      }
      setIsAddTalentOpen(false);
      setEditingTalent(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan talenta: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleDeleteTalent = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: 'Hapus Profil Talenta',
      message: `Yakin ingin menghapus data talenta kader "${name}" dari direktori?`,
      confirmLabel: 'Hapus Talenta',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await deleteTalentProfile(id);
      showToast(`Profil talenta "${name}" berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus talenta: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleUpdateStatus = async (talentId: string, newStatus: TalentProfile['distributionStatus']) => {
    try {
      await updateTalentProfile(talentId, { distributionStatus: newStatus });
      showToast('Status distribusi talenta diperbarui.', 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal memperbarui status: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  // Opportunity CRUD
  const handleOpenAddOpp = () => {
    setEditingOpp(null);
    setOppForm({
      partnerId: partners[0]?.id || 'ptn-pemkot-pasuruan',
      partnerName: partners[0]?.name || 'Pemerintah Kota Pasuruan',
      title: '',
      type: 'internship',
      fieldCategory: TALENT_DOMAINS[0],
      location: 'Kota Pasuruan',
      requirements: 'Kader GP ANSOR Kota Pasuruan, memiliki keahlian relevan dan surat rekomendasi PC/PAC',
      deadline: new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10),
      description: '',
      status: 'open',
    });
    setIsOppModalOpen(true);
  };

  const handleOpenEditOpp = (opp: Opportunity) => {
    setEditingOpp(opp);
    setOppForm({
      partnerId: opp.partnerId,
      partnerName: opp.partnerName,
      title: opp.title,
      type: opp.type,
      fieldCategory: opp.fieldCategory || TALENT_DOMAINS[0],
      location: opp.location,
      requirements: opp.requirements,
      deadline: opp.deadline,
      description: opp.description,
      status: opp.status,
    });
    setIsOppModalOpen(true);
  };

  const handleSaveOppSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingOpp) {
        await updateOpportunity(editingOpp.id, oppForm);
        showToast('Peluang karier & kemitraan berhasil diperbarui.', 'success');
      } else {
        await createOpportunity(oppForm);
        showToast('Peluang karier baru berhasil diterbitkan.', 'success');
      }
      setIsOppModalOpen(false);
      setEditingOpp(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan peluang: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleDeleteOpp = async (id: string, title: string) => {
    const ok = await confirmAction({
      title: 'Hapus Peluang Karier',
      message: `Yakin ingin menghapus peluang "${title}"?`,
      confirmLabel: 'Hapus Peluang',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await deleteOpportunity(id);
      showToast(`Peluang "${title}" berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus peluang: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  // Partner CRUD
  const handleOpenAddPartner = () => {
    setEditingPartner(null);
    setPartnerForm({
      name: '',
      category: 'Swasta / Korporasi',
      contactPerson: '',
      email: '',
      phone: '',
      address: 'Kota Pasuruan',
      notes: 'Kemitraan strategis program magang, pelatihan kerja, dan pemberdayaan ekonomi kader GP Ansor',
    });
    setIsPartnerModalOpen(true);
  };

  const handleOpenEditPartner = (ptn: Partner) => {
    setEditingPartner(ptn);
    setPartnerForm({
      name: ptn.name,
      category: ptn.category,
      contactPerson: ptn.contactPerson,
      email: ptn.email,
      phone: ptn.phone,
      address: ptn.address,
      notes: ptn.notes || '',
    });
    setIsPartnerModalOpen(true);
  };

  const handleSavePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPartner) {
        await updatePartner(editingPartner.id, partnerForm);
        showToast('Data mitra instansi berhasil diperbarui.', 'success');
      } else {
        await createPartner(partnerForm);
        showToast('Mitra instansi baru berhasil ditambahkan.', 'success');
      }
      setIsPartnerModalOpen(false);
      setEditingPartner(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan mitra: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleDeletePartner = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: 'Hapus Mitra Instansi',
      message: `Yakin ingin menghapus mitra instansi "${name}"?`,
      confirmLabel: 'Hapus Mitra',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await deletePartner(id);
      showToast(`Mitra "${name}" berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus mitra: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-emerald-800" />
            <h1 className="text-xl font-bold text-slate-900">
              ANSOR TALENT &amp; CAREER CONNECT
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pemetaan potensi kader GP ANSOR Kota Pasuruan (PC, 4 PAC &amp; 34 PR) serta pencocokan cerdas dengan peluang kerja, magang, UMKM, dan beasiswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'talents' && (
            <button
              type="button"
              onClick={handleOpenAddTalent}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Daftarkan Potensi Kader</span>
            </button>
          )}

          {activeTab === 'opportunities' && (
            <button
              type="button"
              onClick={handleOpenAddOpp}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Tambah Peluang Karier</span>
            </button>
          )}

          {activeTab === 'partners' && (
            <button
              type="button"
              onClick={handleOpenAddPartner}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Tambah Mitra Instansi</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('talents')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'talents'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Direktori Talenta ({filteredTalents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('opportunities')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'opportunities'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Peluang Karier &amp; Magang ({opportunities.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('partners')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'partners'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mitra Instansi &amp; UMKM ({partners.length})
          </button>
        </div>

        {activeTab === 'talents' && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <input
              type="text"
              placeholder="Cari keahlian, nama..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 sm:w-44 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
            />
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium max-w-[200px]"
            >
              <option value="all">Semua 16 Bidang</option>
              {TALENT_DOMAINS.map((dom) => (
                <option key={dom} value={dom}>
                  {dom}
                </option>
              ))}
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium"
            >
              <option value="all">Semua Status</option>
              <option value="terdata">Terdata</option>
              <option value="siap_direkomendasikan">Siap Direkomendasikan</option>
              <option value="dalam_seleksi">Dalam Seleksi</option>
              <option value="direkomendasikan">Direkomendasikan</option>
              <option value="diterima">Diterima</option>
              <option value="ditempatkan">Ditempatkan</option>
            </select>
          </div>
        )}
      </div>

      {/* Tab 1: Direktori Talenta */}
      {activeTab === 'talents' && (
        filteredTalents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">Belum Ada Profil Talenta Sesuai Filter</h3>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian/filter atau daftarkan potensi kader GP ANSOR Kota Pasuruan baru.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTalents.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {t.potentialField}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-1.5">{t.fullName}</h3>
                      <p className="text-[11px] text-slate-500 font-medium">{t.organizationName}</p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditTalent(t)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        title="Edit Profil Talenta"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTalent(t.id, t.fullName)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Hapus Talenta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                    <p className="font-bold text-slate-800">{t.education}</p>
                    <p className="text-slate-600 text-[11px]">
                      Keahlian: <span className="font-semibold">{t.skills}</span>
                    </p>
                    <p className="text-slate-500 text-[11px]">Minat: {t.careerInterests}</p>
                  </div>

                  <div className="text-[11px] text-slate-500 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> Domisili: {t.domicile}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> WA: {t.contact}
                    </p>
                  </div>
                </div>

                {/* Status transition dropdown for PC Admin */}
                {isPcAdmin && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[10px] text-slate-400 font-semibold">Status Distribusi:</span>
                    <select
                      value={t.distributionStatus}
                      onChange={(e) =>
                        handleUpdateStatus(t.id, e.target.value as TalentProfile['distributionStatus'])
                      }
                      className="px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="terdata">Terdata</option>
                      <option value="siap_direkomendasikan">Siap Direkomendasikan</option>
                      <option value="dalam_seleksi">Dalam Seleksi</option>
                      <option value="direkomendasikan">Direkomendasikan</option>
                      <option value="diterima">Diterima</option>
                      <option value="ditempatkan">Ditempatkan</option>
                      <option value="tidak_lolos">Tidak Lolos</option>
                      <option value="selesai">Selesai</option>
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* Tab 2: Peluang Karier & Magang with AI Matching */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          {opportunities.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <Sparkles className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">Belum Ada Peluang Karier atau Magang</h3>
              <p className="text-xs text-slate-500">
                Tambahkan peluang kerja, magang, atau beasiswa dari mitra Kota Pasuruan dan Jawa Timur.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 uppercase">
                        {opp.type}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditOpp(opp)}
                          className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                          title="Edit Peluang"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOpp(opp.id, opp.title)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Hapus Peluang"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{opp.title}</h3>
                    <p className="text-xs text-emerald-800 font-semibold flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{opp.partnerName}</span>
                    </p>

                    <p className="text-xs text-slate-600 mt-2">{opp.description}</p>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600">
                      <strong>Syarat:</strong> {opp.requirements}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Lokasi: {opp.location} • Batas: {opp.deadline}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleRunAiMatching(opp)}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Cocokkan Talenta dengan AI</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AI Matching Results Modal */}
          {selectedOppForMatching && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-700" />
                    <h3 className="font-bold text-slate-900 text-sm">
                      Hasil Rekomendasi AI — {selectedOppForMatching.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup"
                    onClick={() => {
                      setSelectedOppForMatching(null);
                      setMatchingResults(null);
                    }}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {isAiMatching ? (
                  <div className="py-12 text-center space-y-2">
                    <Sparkles className="w-8 h-8 text-purple-600 animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">
                      Menganalisis profil kader GP ANSOR Kota Pasuruan dengan AI...
                    </p>
                  </div>
                ) : matchingResults && matchingResults.length > 0 ? (
                  <div className="space-y-3">
                    {matchingResults.map((m: any, idx: number) => (
                      <div
                        key={m.candidateId || idx}
                        className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-slate-900 text-sm">
                                {m.candidateName || m.fullName}
                              </p>
                              {m.suitabilityRating && (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  {m.suitabilityRating}
                                </span>
                              )}
                              {typeof m.recommendationPriority === 'number' && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                  Prioritas #{m.recommendationPriority}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-700 text-xs leading-relaxed">
                              {m.rationale || m.reason || m.matchingReason || 'Profil sesuai kebutuhan posisi ini.'}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-purple-700 text-white font-bold text-xs shrink-0">
                            Match: {m.matchScore ?? m.score ?? 0}%
                          </span>
                        </div>

                        {Array.isArray(m.strengths) && m.strengths.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {m.strengths.map((str: string, sIdx: number) => (
                              <span
                                key={sIdx}
                                className="px-2 py-0.5 rounded-md bg-white border border-purple-200 text-purple-900 text-[10px] font-semibold"
                              >
                                {str}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6">
                    Belum ditemukan kandidat yang cocok untuk peluang ini.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Mitra Instansi & UMKM */}
      {activeTab === 'partners' && (
        partners.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">Belum Ada Mitra Instansi</h3>
            <p className="text-xs text-slate-500">
              Tambahkan instansi pemerintah, pesantren, perusahaan, atau UMKM mitra GP ANSOR Kota Pasuruan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {partners.map((ptn) => (
              <div
                key={ptn.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                      {ptn.category}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditPartner(ptn)}
                        className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                        title="Edit Mitra"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePartner(ptn.id, ptn.name)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Hapus Mitra"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{ptn.name}</h3>
                  <p className="text-xs text-slate-600">{ptn.notes}</p>
                  <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 space-y-1">
                    <p>
                      Kontak: <strong className="text-slate-800">{ptn.contactPerson}</strong>
                    </p>
                    <p>Email: {ptn.email}</p>
                    <p>Telepon: {ptn.phone}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Modal Add / Edit Talent Profile */}
      {isAddTalentOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingTalent ? 'Edit Profil Talenta Kader' : 'Daftarkan Profil & Portofolio Kader'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsAddTalentOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTalentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap Kader *</label>
                <input
                  type="text"
                  required
                  value={talentForm.fullName}
                  onChange={(e) => setTalentForm({ ...talentForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Nama Lengkap"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pimpinan Asal (PC/PAC/PR) *</label>
                  <select
                    value={talentForm.organizationId}
                    onChange={(e) => setTalentForm({ ...talentForm, organizationId: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50"
                  >
                    {allOrganizations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Domain Bidang Potensi *</label>
                  <select
                    value={talentForm.potentialField}
                    onChange={(e) => setTalentForm({ ...talentForm, potentialField: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                  >
                    {TALENT_DOMAINS.map((dom) => (
                      <option key={dom} value={dom}>
                        {dom}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pendidikan Terakhir</label>
                <input
                  type="text"
                  value={talentForm.education}
                  onChange={(e) => setTalentForm({ ...talentForm, education: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: S1 Ilmu Komputer / Pondok Pesantren Salafiyah"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keahlian &amp; Kemampuan Teknis</label>
                <input
                  type="text"
                  value={talentForm.skills}
                  onChange={(e) => setTalentForm({ ...talentForm, skills: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: Desain Grafis, Manajemen Bisnis, Public Speaking"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pengalaman &amp; Portofolio</label>
                <textarea
                  rows={2}
                  value={talentForm.workExperience}
                  onChange={(e) => setTalentForm({ ...talentForm, workExperience: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Pengalaman magang / kerja / usaha..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor Kontak / WhatsApp</label>
                  <input
                    type="text"
                    value={talentForm.contact}
                    onChange={(e) => setTalentForm({ ...talentForm, contact: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kecamatan / Domisili</label>
                  <input
                    type="text"
                    value={talentForm.domicile}
                    onChange={(e) => setTalentForm({ ...talentForm, domicile: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="consent"
                  checked={talentForm.consentForMatching}
                  onChange={(e) => setTalentForm({ ...talentForm, consentForMatching: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
                <label htmlFor="consent" className="text-xs text-slate-700 font-medium cursor-pointer">
                  Kader menyetujui datanya direkomendasikan kepada mitra instansi &amp; perusahaan
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddTalentOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  {editingTalent ? 'Simpan Perubahan' : 'Simpan Talenta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Opportunity */}
      {isOppModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingOpp ? 'Edit Peluang Karier / Magang' : 'Tambah Peluang Karier / Magang'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsOppModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOppSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul Peluang *</label>
                <input
                  type="text"
                  required
                  value={oppForm.title}
                  onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: Staf IT / Pendamping UMKM Kota Pasuruan"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Mitra / Instansi</label>
                  <input
                    type="text"
                    required
                    value={oppForm.partnerName}
                    onChange={(e) => setOppForm({ ...oppForm, partnerName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Peluang</label>
                  <select
                    value={oppForm.type}
                    onChange={(e) => setOppForm({ ...oppForm, type: e.target.value as Opportunity['type'] })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="internship">Magang (Internship)</option>
                    <option value="job">Lowongan Kerja</option>
                    <option value="scholarship">Beasiswa Pendidikan</option>
                    <option value="training">Pelatihan &amp; Sertifikasi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bidang / Kategori</label>
                <input
                  type="text"
                  value={oppForm.fieldCategory}
                  onChange={(e) => setOppForm({ ...oppForm, fieldCategory: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: Teknologi & IT / Kewirausahaan"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={oppForm.description}
                  onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Ringkasan peran atau program..."
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Persyaratan &amp; Kualifikasi</label>
                <textarea
                  rows={2}
                  value={oppForm.requirements}
                  onChange={(e) => setOppForm({ ...oppForm, requirements: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lokasi Kerja</label>
                  <input
                    type="text"
                    value={oppForm.location}
                    onChange={(e) => setOppForm({ ...oppForm, location: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batas Pendaftaran</label>
                  <input
                    type="date"
                    value={oppForm.deadline}
                    onChange={(e) => setOppForm({ ...oppForm, deadline: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsOppModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  {editingOpp ? 'Simpan Perubahan' : 'Terbitkan Peluang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Partner */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingPartner ? 'Edit Mitra Instansi / Korporasi' : 'Tambah Mitra Instansi Baru'}
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setIsPartnerModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePartnerSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Instansi / Perusahaan *</label>
                <input
                  type="text"
                  required
                  value={partnerForm.name}
                  onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Contoh: Pemkot Pasuruan / Koperasi Ansor Sejahtera"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori Mitra</label>
                  <select
                    value={partnerForm.category}
                    onChange={(e) =>
                      setPartnerForm({ ...partnerForm, category: e.target.value as Partner['category'] })
                    }
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="Pemerintah / Birokrasi">Pemerintah (Pemkot / Dinas)</option>
                    <option value="BUMN / BUMD">BUMN / BUMD</option>
                    <option value="Swasta / Korporasi">Korporasi Swasta</option>
                    <option value="Pesantren / Kampus">Pesantren / Perguruan Tinggi</option>
                    <option value="Lembaga / NGO">Lembaga / NGO</option>
                    <option value="UMKM">UMKM &amp; Koperasi</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Kontak Person</label>
                  <input
                    type="text"
                    value={partnerForm.contactPerson}
                    onChange={(e) => setPartnerForm({ ...partnerForm, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Resmi</label>
                  <input
                    type="email"
                    value={partnerForm.email}
                    onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor Telepon</label>
                  <input
                    type="text"
                    value={partnerForm.phone}
                    onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan Kerja Sama / MoU</label>
                <textarea
                  rows={2}
                  value={partnerForm.notes}
                  onChange={(e) => setPartnerForm({ ...partnerForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  {editingPartner ? 'Simpan Perubahan' : 'Simpan Mitra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
