import React from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Bell, Building2, LogOut, LogIn, Lock } from 'lucide-react';
import { ANSOR_LOGO_PATH, ROOT_ORG_ID } from '../../data/organizationsData.ts';
import { formatRoleLabel } from '../../lib/orgUtils.ts';

interface NavbarProps {
  onToggleSidebar?: () => void;
  activeModule: string;
  onOpenNotifications: () => void;
  unreadCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onOpenNotifications,
  unreadCount,
}) => {
  const {
    currentUser,
    userProfile,
    loginWithGoogle,
    logout,
    isSuperAdmin,
    isPcAdmin,
    activeOrgId,
    setActiveOrgId,
    allOrganizations,
    currentOrganization,
  } = useAuth();

  const pacOrgs = allOrganizations.filter((o) => o.type === 'PAC');
  const prOrgs = allOrganizations.filter((o) => o.type === 'PR');

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-emerald-900/10 px-4 lg:px-8 py-3 flex items-center justify-between shadow-xs gap-3">
      {/* Mobile Toggle & Brand */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg text-emerald-900 hover:bg-emerald-50 focus:outline-none shrink-0"
            aria-label="Buka Menu Navigasi"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}

        <div className="lg:hidden flex items-center gap-2 shrink-0">
          <img
            src={ANSOR_LOGO_PATH}
            alt="Logo GP ANSOR"
            className="w-8 h-8 object-contain"
          />
          <span className="font-extrabold text-xs text-emerald-950 tracking-wide whitespace-nowrap">
            ANSOR CONNECT
          </span>
        </div>

        {/* Perspective / Organization selector for PC Admin or Locked Badge for PAC/PR */}
        {isSuperAdmin || isPcAdmin ? (
          <div className="flex items-center gap-2 bg-emerald-50/90 border border-emerald-200 rounded-xl px-3 py-1.5 text-xs text-emerald-950 min-w-0">
            <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-semibold text-emerald-800 hidden md:inline whitespace-nowrap">
              Unit Pimpinan:
            </span>
            <select
              aria-label="Pilih Perspektif Unit Pimpinan"
              value={activeOrgId}
              onChange={(e) => setActiveOrgId(e.target.value)}
              className="bg-transparent font-bold text-emerald-900 focus:outline-none cursor-pointer max-w-[180px] sm:max-w-[260px] truncate"
            >
              <option value={ROOT_ORG_ID}>
                PC GP ANSOR Kota Pasuruan ({pacOrgs.length} PAC &amp; {prOrgs.length} PR)
              </option>
              <optgroup label={`Pimpinan Anak Cabang (${pacOrgs.length} PAC)`}>
                {pacOrgs.map((pac) => (
                  <option key={pac.id} value={pac.id}>
                    {pac.name} ({pac.code})
                  </option>
                ))}
              </optgroup>
              <optgroup label={`Pimpinan Ranting (${prOrgs.length} PR Kelurahan)`}>
                {prOrgs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name} — Kec. {pr.region}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 min-w-0">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="font-bold truncate">{currentOrganization.name}</span>
          </div>
        )}
      </div>

      {/* Center Status Summary */}
      <div className="hidden xl:flex items-center gap-2 text-xs font-medium text-slate-600 shrink-0">
        <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          Kota Pasuruan: 1 PC · {pacOrgs.length} PAC · {prOrgs.length} PR
        </span>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative p-2 rounded-xl text-slate-600 hover:text-emerald-900 hover:bg-emerald-50/80 transition-colors cursor-pointer"
          aria-label="Notifikasi Masuk"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>

        {currentUser ? (
          <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
            <div className="flex items-center gap-2">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'User'}
                  className="w-9 h-9 rounded-full ring-2 ring-emerald-600/30 object-cover shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-sm ring-2 ring-emerald-600/30 shrink-0">
                  {(currentUser.displayName || currentUser.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block text-left max-w-[170px]">
                <p className="text-xs font-bold text-slate-900 leading-tight truncate">
                  {currentUser.displayName || currentUser.email}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded whitespace-nowrap">
                    {formatRoleLabel(userProfile?.role)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => logout()}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              aria-label="Keluar dari akun"
              title="Keluar (Logout)"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => loginWithGoogle()}
            className="flex items-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white font-medium text-xs px-4 py-2 rounded-xl shadow-xs whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 text-amber-300" />
            <span>Login Google</span>
          </button>
        )}
      </div>
    </header>
  );
};
