import React from 'react';
import { X, Bell, ChevronRight } from 'lucide-react';
import { AppNotification } from '../../types/index.ts';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onNavigate: (module: string) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Notifikasi Organisasi">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-sm w-full bg-white shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-5 h-5 text-emerald-800 shrink-0" />
            <h3 className="font-bold text-slate-900 text-sm truncate">Notifikasi ANSOR CONNECT</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasUnread && onMarkAllAsRead && (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="px-2 py-1 rounded-lg text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                Baca Semua
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup Notifikasi"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length > 0 ? (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-3.5 rounded-xl border text-xs space-y-1 transition-all ${
                  notif.isRead
                    ? 'bg-slate-50/60 border-slate-100 text-slate-500'
                    : 'bg-emerald-50/50 border-emerald-200 text-slate-800 font-medium'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-bold text-emerald-800 uppercase tracking-wider">{notif.type}</span>
                  <span className="tabular-nums">{notif.createdAt?.slice(0, 10)}</span>
                </div>
                <h4 className="font-bold text-slate-900">{notif.title}</h4>
                <p className="text-slate-600 text-[11px]">{notif.message}</p>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-2">
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => onMarkAsRead(notif.id)}
                      className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                  {notif.link && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(notif.link || 'dashboard');
                      }}
                      className="text-[10px] font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 ml-auto cursor-pointer"
                    >
                      <span>Buka Halaman</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-xs text-slate-600">Tidak ada notifikasi aktif</p>
              <p className="text-[10px] text-slate-400 leading-relaxed max-w-[220px] mx-auto">
                Pemberitahuan surat masuk/keluar, progres program kerja, dan persetujuan akun riil akan tampil di sini.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
