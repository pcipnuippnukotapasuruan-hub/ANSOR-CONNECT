import React from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { ArrowLeft, Eye } from 'lucide-react';

export const SuperAdminBranchBanner: React.FC = () => {
  const { isViewingAsBranch, currentOrganization, resetToRootView, isSuperAdmin, isPcAdmin } = useAuth();

  if ((!isSuperAdmin && !isPcAdmin) || !isViewingAsBranch) return null;

  return (
    <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-emerald-800 text-slate-950 px-4 sm:px-8 py-2.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-300">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="p-1.5 rounded-lg bg-emerald-950 text-amber-300 shrink-0">
          <Eye className="w-4 h-4" />
        </span>
        <div className="text-xs min-w-0">
          <span className="font-extrabold uppercase tracking-wide text-emerald-950">
            Mode Peninjauan Unit:
          </span>{' '}
          <span className="font-bold text-white">
            {currentOrganization.name} ({currentOrganization.code})
          </span>
          <span className="hidden md:inline text-white/85 ml-2">
            — Data kader, surat, dan program disesuaikan ke unit {currentOrganization.type} ini.
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={resetToRootView}
        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs shadow-xs transition-colors cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
      >
        <ArrowLeft className="w-3.5 h-3.5 text-amber-300" />
        <span>Kembali ke PC Kota Pasuruan</span>
      </button>
    </div>
  );
};
