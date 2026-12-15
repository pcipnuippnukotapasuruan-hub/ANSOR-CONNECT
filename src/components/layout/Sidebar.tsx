import React from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck,
  Mail,
  Briefcase,
  Newspaper,
  Settings,
  ShieldAlert,
  ChevronRight,
  X,
} from 'lucide-react';
import { ANSOR_LOGO_PATH } from '../../data/organizationsData.ts';

interface SidebarProps {
  currentModule: string;
  onSelectModule: (module: string) => void;
  isOpen: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentModule,
  onSelectModule,
  isOpen,
  onClose,
}) => {
  const { isSuperAdmin, pendingBranchApprovals, pendingUserApprovals } = useAuth();
  const totalPending = (pendingBranchApprovals?.length || 0) + (pendingUserApprovals?.length || 0);

  const menuItems = [
    {
      id: 'dashboard',
      label: 'Dashboard Monitoring',
      icon: LayoutDashboard,
      badge: 'Realtime',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 'members',
      label: 'Database Kader',
      icon: Users,
      badge: 'KTA & Banser',
      badgeColor: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'alumni',
      label: 'Database Alumni',
      icon: GraduationCap,
      badge: 'Jejaring',
      badgeColor: 'bg-amber-100 text-amber-800',
    },
    {
      id: 'programs',
      label: 'Program Kerja',
      icon: CalendarCheck,
      badge: 'PC · PAC · PR',
      badgeColor: 'bg-blue-100 text-blue-800',
    },
    {
      id: 'letters',
      label: 'Ansor Smart Letter',
      icon: Mail,
      badge: 'AI OCR',
      badgeColor: 'bg-purple-100 text-purple-800',
    },
    {
      id: 'talent',
      label: 'Talent & Career',
      icon: Briefcase,
      badge: 'AI Match',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 'media',
      label: 'Media Center',
      icon: Newspaper,
      badge: 'Publikasi',
      badgeColor: 'bg-rose-100 text-rose-800',
    },
    {
      id: 'settings',
      label: 'Pengaturan & Wilayah',
      icon: Settings,
      badge: '4 PAC / 34 PR',
      badgeColor: 'bg-slate-100 text-slate-600',
    },
  ];

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-gradient-to-b from-emerald-950 via-emerald-900 to-slate-950 text-white flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-emerald-800/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0">
              <img
                src={ANSOR_LOGO_PATH}
                alt="Logo Resmi GP ANSOR"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm tracking-wide text-white truncate">
                ANSOR CONNECT
              </h1>
              <p className="text-[10px] text-emerald-300 font-semibold tracking-wider uppercase truncate">
                PC GP ANSOR KOTA PASURUAN
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="Tutup Menu"
              onClick={onClose}
              className="lg:hidden text-emerald-300 hover:text-white p-1.5 rounded-lg shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* System Sub-Title */}
        <div className="px-5 py-2.5 bg-emerald-900/40 border-b border-emerald-800/40 flex items-center justify-between text-[11px] text-emerald-100">
          <span className="font-medium truncate">Kota Pasuruan</span>
          <span className="bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-400/30 whitespace-nowrap shrink-0 tabular-nums">
            4 PAC · 34 PR
          </span>
        </div>

        {/* Navigation List */}
        <nav aria-label="Menu Utama Organisasi" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
            Modul Utama Organisasi
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentModule === item.id;

            return (
              <button
                type="button"
                key={item.id}
                onClick={() => {
                  onSelectModule(item.id);
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors group cursor-pointer ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-sm ring-1 ring-amber-400/50'
                    : 'text-emerald-100/90 hover:bg-emerald-800/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-amber-300' : 'text-emerald-400 group-hover:text-emerald-200'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.badge && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-amber-300" />}
                </div>
              </button>
            );
          })}

          {/* Super Admin Navigation Module */}
          {isSuperAdmin && (
            <div className="pt-3 mt-3 border-t border-emerald-800/60">
              <p className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center justify-between">
                <span>Otoritas Tertinggi</span>
                <span className="text-[9px] bg-amber-400 text-emerald-950 px-1.5 py-0.5 rounded font-black">
                  PC
                </span>
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectModule('superadmin');
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors group cursor-pointer ${
                  currentModule === 'superadmin'
                    ? 'bg-amber-400 text-emerald-950 shadow-md font-black'
                    : 'bg-emerald-900/60 text-amber-200 hover:bg-emerald-800 hover:text-white border border-amber-400/30'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldAlert
                    className={`w-4 h-4 shrink-0 ${
                      currentModule === 'superadmin'
                        ? 'text-emerald-950'
                        : 'text-amber-400 group-hover:text-amber-300'
                    }`}
                  />
                  <span className="truncate">Super Admin Panel</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {totalPending > 0 ? (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-rose-600 text-white tabular-nums">
                      {totalPending}
                    </span>
                  ) : (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap ${
                        currentModule === 'superadmin'
                          ? 'bg-emerald-950 text-amber-300'
                          : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      38 Unit
                    </span>
                  )}
                  {currentModule === 'superadmin' && (
                    <ChevronRight className="w-3.5 h-3.5 text-emerald-950 stroke-[3]" />
                  )}
                </div>
              </button>
            </div>
          )}
        </nav>

        {/* Footer info */}
        <div className="p-4 border-t border-emerald-800/50 bg-emerald-950/70">
          <div className="text-[11px] leading-tight">
            <p className="text-emerald-200 font-semibold">Sinkronisasi Cloud Aktif</p>
            <p className="text-[10px] text-emerald-400/80 mt-0.5">
              1 PC · 4 PAC Kecamatan · 34 PR Kelurahan
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
