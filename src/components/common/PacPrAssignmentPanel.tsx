import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Edit3,
  GitBranch,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Member, Organization } from '../../types/index.ts';
import { assignPrsToPac } from '../../lib/dataService.ts';
import {
  buildReassignedPrPatch,
  countMembersByOrganization,
  getPrsForPac,
  resolvePrParentPac,
} from '../../lib/orgUtils.ts';
import { ANSOR_LOGO_PATH } from '../../data/organizationsData.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';

interface PacPrAssignmentPanelProps {
  allOrganizations: Organization[];
  adminEmail: string;
  initialPacId?: string;
  members?: Member[];
  compactHeader?: boolean;
}

export const PacPrAssignmentPanel: React.FC<PacPrAssignmentPanelProps> = ({
  allOrganizations,
  adminEmail,
  initialPacId,
  members = [],
  compactHeader = false,
}) => {
  const { createOrg, saveOrg, deleteOrg } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const pacList = useMemo(
    () => allOrganizations.filter((o) => o.type === 'PAC'),
    [allOrganizations]
  );

  const prList = useMemo(
    () =>
      allOrganizations
        .filter((o) => o.type === 'PR')
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [allOrganizations]
  );

  const [selectedPacId, setSelectedPacId] = useState<string>(() => {
    if (initialPacId && pacList.some((p) => p.id === initialPacId)) return initialPacId;
    const bangilan = pacList.find((p) => p.id === 'pac-bangilan');
    return bangilan?.id || pacList[0]?.id || '';
  });

  const [prFilterMode, setPrFilterMode] = useState<'all' | 'in_pac' | 'other_pac'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [checkedPrIds, setCheckedPrIds] = useState<string[]>([]);
  const [bulkTargetPacId, setBulkTargetPacId] = useState<string>('');
  const [isBusy, setIsBusy] = useState(false);

  // Quick Add PR modal
  const [isAddPrOpen, setIsAddPrOpen] = useState(false);
  const [newPrName, setNewPrName] = useState('');
  const [newPrCode, setNewPrCode] = useState('');
  const [newPrChairman, setNewPrChairman] = useState('');
  const [newPrSecretary, setNewPrSecretary] = useState('');

  // Quick Edit PR modal
  const [editingPr, setEditingPr] = useState<Organization | null>(null);

  const liveMemberCounts = useMemo(() => countMembersByOrganization(members), [members]);

  const activePac = pacList.find((p) => p.id === selectedPacId) || pacList[0] || null;
  const effectiveBulkTargetId = bulkTargetPacId || activePac?.id || '';

  const pacPrCounts = useMemo(() => {
    const map: Record<string, number> = {};
    pacList.forEach((pac) => {
      map[pac.id] = getPrsForPac(pac.id, allOrganizations).length;
    });
    return map;
  }, [allOrganizations, pacList]);

  const filteredPrs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return prList.filter((pr) => {
      const parentPac = resolvePrParentPac(pr, allOrganizations);
      if (prFilterMode === 'in_pac' && parentPac?.id !== activePac?.id) return false;
      if (prFilterMode === 'other_pac' && parentPac?.id === activePac?.id) return false;
      if (q) {
        const hay = `${pr.name} ${pr.code} ${pr.region} ${parentPac?.name || ''} ${pr.chairman}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePac?.id, allOrganizations, prFilterMode, prList, searchTerm]);

  const allVisibleChecked =
    filteredPrs.length > 0 && filteredPrs.every((pr) => checkedPrIds.includes(pr.id));

  const toggleCheck = (prId: string) => {
    setCheckedPrIds((prev) =>
      prev.includes(prId) ? prev.filter((id) => id !== prId) : [...prev, prId]
    );
  };

  const toggleCheckAllVisible = () => {
    if (allVisibleChecked) {
      const visibleSet = new Set(filteredPrs.map((p) => p.id));
      setCheckedPrIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const next = new Set(checkedPrIds);
      filteredPrs.forEach((p) => next.add(p.id));
      setCheckedPrIds(Array.from(next));
    }
  };

  const handleMoveSinglePr = async (pr: Organization, nextPacId: string) => {
    const currentParent = resolvePrParentPac(pr, allOrganizations);
    if (currentParent?.id === nextPacId) return;
    const targetPac = pacList.find((p) => p.id === nextPacId);
    if (!targetPac) return;

    setIsBusy(true);
    try {
      await assignPrsToPac([pr.id], targetPac, allOrganizations, adminEmail);
      showToast(`${pr.name} berhasil dipindahkan ke ${targetPac.name}.`, 'success');
    } catch (err: any) {
      showToast('Gagal memindahkan PR: ' + (err?.message || err), 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleBulkMove = async () => {
    if (checkedPrIds.length === 0) return;
    const targetPac = pacList.find((p) => p.id === effectiveBulkTargetId);
    if (!targetPac) {
      showToast('Pilih PAC tujuan terlebih dahulu.', 'warning');
      return;
    }

    const ok = await confirmAction({
      title: `Pindahkan ${checkedPrIds.length} PR ke ${targetPac.name}?`,
      message: `Seluruh PR terpilih akan berada di bawah naungan ${targetPac.name} (Kec. ${targetPac.region}) dan izin akses akun PAC otomatis mengikuti.`,
      confirmLabel: 'Pindahkan Sekarang',
      tone: 'primary',
    });
    if (!ok) return;

    setIsBusy(true);
    try {
      const count = await assignPrsToPac(checkedPrIds, targetPac, allOrganizations, adminEmail);
      setCheckedPrIds([]);
      showToast(`${count} PR berhasil dipindahkan ke ${targetPac.name}.`, 'success');
    } catch (err: any) {
      showToast('Gagal memindahkan PR terpilih: ' + (err?.message || err), 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreatePr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePac) return;
    const cleanName = newPrName.trim();
    if (!cleanName) {
      showToast('Nama kelurahan / ranting wajib diisi.', 'warning');
      return;
    }
    const formattedName = /^PR\s+/i.test(cleanName) ? cleanName : `PR GP ANSOR ${cleanName}`;
    const shortKel = cleanName.replace(/^PR\s+(GP\s+ANSOR\s+)?/i, '').trim();
    const generatedCode =
      newPrCode.trim().toUpperCase() ||
      `PR-${shortKel.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`;

    setIsBusy(true);
    try {
      await createOrg({
        name: formattedName,
        code: generatedCode,
        type: 'PR',
        parentOrgId: activePac.id,
        region: activePac.region,
        cityKabupaten: `Kel. ${shortKel}, Kec. ${activePac.region}, Kota Pasuruan`,
        address: `Sekretariat Ranting Kel. ${shortKel}, Kec. ${activePac.region}, Kota Pasuruan`,
        email: '',
        phone: '',
        chairman: newPrChairman.trim(),
        secretary: newPrSecretary.trim(),
        treasurer: '',
        period: '2024-2026',
        status: 'active',
        logoUrl: ANSOR_LOGO_PATH,
        memberCount: 0,
        alumniCount: 0,
        programCount: 0,
      });
      setNewPrName('');
      setNewPrCode('');
      setNewPrChairman('');
      setNewPrSecretary('');
      setIsAddPrOpen(false);
      showToast(`${formattedName} berhasil ditambahkan di bawah ${activePac.name}.`, 'success');
    } catch (err: any) {
      showToast('Gagal menambahkan PR baru: ' + (err?.message || err), 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveEditedPr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPr) return;
    setIsBusy(true);
    try {
      const targetPac = pacList.find((p) => p.id === editingPr.parentOrgId);
      const payload = targetPac
        ? { ...editingPr, ...buildReassignedPrPatch(editingPr, targetPac) }
        : editingPr;
      await saveOrg(payload);
      setEditingPr(null);
      showToast(`Data ${payload.name} berhasil disimpan.`, 'success');
    } catch (err: any) {
      showToast('Gagal menyimpan perubahan PR: ' + (err?.message || err), 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeletePr = async (pr: Organization) => {
    const ok = await confirmAction({
      title: `Hapus ${pr.name}?`,
      message: `Data pimpinan ranting ${pr.name} (${pr.code}) akan dihapus permanen dari Firestore.`,
      confirmLabel: 'Hapus PR',
      tone: 'danger',
    });
    if (!ok) return;

    setIsBusy(true);
    try {
      await deleteOrg(pr.id);
      setCheckedPrIds((prev) => prev.filter((id) => id !== pr.id));
      showToast(`${pr.name} berhasil dihapus.`, 'success');
    } catch (err: any) {
      showToast('Gagal menghapus PR: ' + (err?.message || err), 'error');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {!compactHeader && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-800 text-amber-300 flex items-center justify-center shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
          <div className="text-xs sm:text-sm text-emerald-950 space-y-1">
            <h3 className="font-black text-base text-emerald-900">
              Pemetaan Pimpinan Ranting (PR) ke PAC Kecamatan
            </h3>
            <p className="text-emerald-800 leading-relaxed">
              Pilih PAC tujuan (termasuk <strong>PAC GP ANSOR Bangilan</strong>), lalu tentukan PR kelurahan mana saja yang masuk di bawah naungan PAC tersebut. Perubahan langsung menyinkronkan <strong>induk organisasi</strong> dan <strong>hak akses admin PAC</strong> di Cloud Firestore.
            </p>
          </div>
        </div>
      )}

      {/* PAC Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {pacList.map((pac) => {
          const isSelected = pac.id === activePac?.id;
          const count = pacPrCounts[pac.id] || 0;
          return (
            <button
              key={pac.id}
              type="button"
              onClick={() => {
                setSelectedPacId(pac.id);
                setBulkTargetPacId(pac.id);
              }}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-900 text-white border-emerald-700 shadow-md ring-2 ring-amber-400'
                  : 'bg-white hover:bg-emerald-50/60 border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    isSelected ? 'bg-amber-400 text-emerald-950' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pac.code}
                </span>
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                    isSelected
                      ? 'bg-emerald-800 text-amber-300'
                      : count === 0
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {count} PR
                </span>
              </div>
              <p className={`text-xs font-bold mt-2 truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                {pac.region}
              </p>
              <p className={`text-[10px] truncate mt-0.5 ${isSelected ? 'text-emerald-200' : 'text-slate-500'}`}>
                {pac.name}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected PAC Controls & Filter Bar */}
      {activePac && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-800" />
                <h4 className="font-extrabold text-slate-900 text-sm">{activePac.name}</h4>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                  {pacPrCounts[activePac.id] || 0} PR Terhubung
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Kelola daftar PR yang berada di wilayah <strong>Kec. {activePac.region}</strong> atau pindahkan PR dari PAC lain ke sini.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAddPrOpen(true)}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Tambah PR di {activePac.region}</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama kelurahan, kode PR, atau PAC asal..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua PR (${prList.length})` },
                  { id: 'in_pac', label: `Di ${activePac.region} (${pacPrCounts[activePac.id] || 0})` },
                  {
                    id: 'other_pac',
                    label: `Di PAC Lain (${prList.length - (pacPrCounts[activePac.id] || 0)})`,
                  },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setPrFilterMode(mode.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    prFilterMode === mode.id
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bulk Move Bar */}
          {checkedPrIds.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-300">
              <div className="flex items-center gap-2 text-xs text-amber-950 font-bold">
                <Check className="w-4 h-4 text-emerald-700" />
                <span>{checkedPrIds.length} PR dipilih untuk dipindahkan</span>
                <button
                  type="button"
                  onClick={() => setCheckedPrIds([])}
                  className="text-amber-800 underline font-semibold cursor-pointer"
                >
                  Batal pilih
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Pilih PAC tujuan pemindahan massal"
                  value={effectiveBulkTargetId}
                  onChange={(e) => setBulkTargetPacId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-bold text-slate-800"
                >
                  {pacList.map((pac) => (
                    <option key={pac.id} value={pac.id}>
                      {pac.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleBulkMove}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isBusy ? 'Memindahkan...' : `Pindahkan (${checkedPrIds.length})`}</span>
                </button>
              </div>
            </div>
          )}

          {/* PR Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-bold">
                  <tr>
                    <th className="py-3 px-3 w-10">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua PR yang tampil"
                        checked={allVisibleChecked}
                        onChange={toggleCheckAllVisible}
                        className="w-4 h-4 rounded text-emerald-800 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">Pimpinan Ranting (PR)</th>
                    <th className="py-3 px-3">Status di {activePac.region}</th>
                    <th className="py-3 px-3">Tentukan Induk PAC</th>
                    <th className="py-3 px-3 text-center">Kader</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPrs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500 text-xs">
                        {prFilterMode === 'in_pac'
                          ? `Belum ada PR yang dimasukkan ke ${activePac.name}. Gunakan tab "Semua PR" untuk memindahkan PR atau klik "Tambah PR di ${activePac.region}".`
                          : 'Tidak ada PR yang sesuai pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    filteredPrs.map((pr) => {
                      const parentPac = resolvePrParentPac(pr, allOrganizations);
                      const isInActivePac = parentPac?.id === activePac.id;
                      const isChecked = checkedPrIds.includes(pr.id);
                      const memberCount = liveMemberCounts[pr.id] || 0;

                      return (
                        <tr
                          key={pr.id}
                          className={`transition-colors ${
                            isChecked
                              ? 'bg-amber-50/60'
                              : isInActivePac
                              ? 'bg-emerald-50/35 hover:bg-emerald-50/60'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-3">
                            <input
                              type="checkbox"
                              aria-label={`Pilih ${pr.name}`}
                              checked={isChecked}
                              onChange={() => toggleCheck(pr.id)}
                              className="w-4 h-4 rounded text-emerald-800 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold shrink-0">
                                {pr.code}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">{pr.name}</p>
                                <p className="text-[10px] text-slate-500 truncate">
                                  Ketua: {pr.chairman || '-'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {isInActivePac ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200 whitespace-nowrap">
                                <Check className="w-3 h-3" /> Termasuk
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 whitespace-nowrap">
                                {parentPac ? parentPac.region : 'Belum diatur'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <select
                              aria-label={`Induk PAC untuk ${pr.name}`}
                              disabled={isBusy}
                              value={parentPac?.id || ''}
                              onChange={(e) => handleMoveSinglePr(pr, e.target.value)}
                              className="w-full min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-60 cursor-pointer"
                            >
                              {!parentPac && <option value="">-- Pilih PAC --</option>}
                              {pacList.map((pac) => (
                                <option key={pac.id} value={pac.id}>
                                  {pac.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-slate-700 tabular-nums">
                            {memberCount}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                aria-label={`Edit ${pr.name}`}
                                onClick={() => setEditingPr(pr)}
                                className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                title="Edit data PR"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus ${pr.name}`}
                                onClick={() => handleDeletePr(pr)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Hapus PR"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal Tambah PR Baru di PAC Aktif */}
      {isAddPrOpen && activePac && (
        <div className="fixed inset-0 z-60 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Tambah PR Baru di {activePac.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Otomatis terhubung ke Kec. {activePac.region}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal tambah PR"
                onClick={() => setIsAddPrOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePr} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Kelurahan / Ranting *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bangilan Timur"
                  value={newPrName}
                  onChange={(e) => setNewPrName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Kode Unit (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: PR-BGLT"
                  value={newPrCode}
                  onChange={(e) => setNewPrCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ketua (opsional)</label>
                  <input
                    type="text"
                    value={newPrChairman}
                    onChange={(e) => setNewPrChairman(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sekretaris (opsional)</label>
                  <input
                    type="text"
                    value={newPrSecretary}
                    onChange={(e) => setNewPrSecretary(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddPrOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isBusy ? 'Menyimpan...' : 'Simpan PR Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit PR Cepat */}
      {editingPr && (
        <div className="fixed inset-0 z-60 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-sm">Edit {editingPr.name}</h3>
              <button
                type="button"
                aria-label="Tutup modal edit PR"
                onClick={() => setEditingPr(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedPr} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Induk PAC *</label>
                <select
                  value={resolvePrParentPac(editingPr, allOrganizations)?.id || ''}
                  onChange={(e) => {
                    const nextPac = pacList.find((p) => p.id === e.target.value);
                    if (nextPac) {
                      setEditingPr({
                        ...editingPr,
                        ...buildReassignedPrPatch(editingPr, nextPac),
                      });
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                >
                  {pacList.map((pac) => (
                    <option key={pac.id} value={pac.id}>
                      {pac.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama PR *</label>
                  <input
                    type="text"
                    required
                    value={editingPr.name}
                    onChange={(e) => setEditingPr({ ...editingPr, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kode Unit *</label>
                  <input
                    type="text"
                    required
                    value={editingPr.code}
                    onChange={(e) =>
                      setEditingPr({ ...editingPr, code: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ketua</label>
                  <input
                    type="text"
                    value={editingPr.chairman}
                    onChange={(e) => setEditingPr({ ...editingPr, chairman: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sekretaris</label>
                  <input
                    type="text"
                    value={editingPr.secretary}
                    onChange={(e) => setEditingPr({ ...editingPr, secretary: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Masa Khidmat</label>
                <input
                  type="text"
                  value={editingPr.period}
                  onChange={(e) => setEditingPr({ ...editingPr, period: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingPr(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isBusy ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
