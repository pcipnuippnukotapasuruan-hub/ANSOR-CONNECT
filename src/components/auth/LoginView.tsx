import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Lock } from 'lucide-react';
import { ANSOR_LOGO_PATH } from '../../data/organizationsData.ts';
import { formatFirebaseAuthError } from '../../lib/firebase.ts';

export const LoginView: React.FC = () => {
  const { loginWithGoogle, loading } = useAuth();
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoginError(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setLoginError(formatFirebaseAuthError(err));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 flex flex-col justify-between p-4 sm:p-8 text-white">
      {/* Top Brand Header */}
      <header className="flex items-center justify-between max-w-6xl mx-auto w-full py-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0">
            <img
              src={ANSOR_LOGO_PATH}
              alt="Logo Resmi GP ANSOR"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="font-extrabold text-base tracking-wider text-white">
              ANSOR CONNECT
            </p>
            <p className="text-[11px] text-emerald-300 font-semibold tracking-widest uppercase">
              PC GP ANSOR Kota Pasuruan
            </p>
          </div>
        </div>

        <span className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-900/70 border border-emerald-700/60 text-xs font-semibold text-emerald-100 whitespace-nowrap shrink-0">
          Terintegrasi 5 PAC &amp; 34 Ranting Kelurahan
        </span>
      </header>

      {/* Main Login Card */}
      <main className="max-w-md w-full mx-auto bg-white rounded-3xl p-7 sm:p-9 shadow-2xl text-slate-900 border border-emerald-900/10">
        <div className="text-center space-y-2">
          <div className="w-24 h-24 rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 shadow-sm flex items-center justify-center mx-auto mb-3">
            <img
              src={ANSOR_LOGO_PATH}
              alt="Logo GP ANSOR Kota Pasuruan"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            ANSOR CONNECT
          </h1>
          <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
            PC GP ANSOR Kota Pasuruan
          </p>
          <p className="text-xs text-slate-600 max-w-xs mx-auto pt-1 leading-relaxed">
            Masuk menggunakan Akun Google resmi pengurus PC, PAC Kecamatan, atau Pimpinan Ranting Kelurahan se-Kota Pasuruan.
          </p>
        </div>

        <div className="mt-7 space-y-4">
          {loginError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
            >
              {loginError}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.3 9 5 12 5z"
              />
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z"
              />
              <path
                fill="#FBBC05"
                d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3 0-.8.1-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15s.7 5.3 1.9 7.7l3.7-2.9z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.2L1.9 17c1.8 3.7 5.6 7 10.1 7z"
              />
            </svg>
            <span>{loading ? 'Menghubungkan Akun...' : 'Masuk dengan Akun Google'}</span>
          </button>

          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs leading-relaxed space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              Sistem Keamanan Terverifikasi
            </p>
            <p className="text-[11px] text-emerald-900">
              Dikhususkan bagi pengurus PC GP ANSOR Kota Pasuruan, 5 PAC (Panggungrejo, Gadingrejo, Purworejo, Bugul Kidul, Bangilan), dan 34 Pimpinan Ranting Kelurahan.
            </p>
          </div>
        </div>

        {/* Wilayah Summary */}
        <div className="mt-7 pt-5 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-slate-50">
            <p className="font-black text-base text-emerald-900 tabular-nums">1</p>
            <p className="text-[10px] font-semibold text-slate-600">PC Kota</p>
          </div>
          <div className="p-2 rounded-xl bg-slate-50">
            <p className="font-black text-base text-emerald-900 tabular-nums">5</p>
            <p className="text-[10px] font-semibold text-slate-600">PAC</p>
          </div>
          <div className="p-2 rounded-xl bg-slate-50">
            <p className="font-black text-base text-emerald-900 tabular-nums">34</p>
            <p className="text-[10px] font-semibold text-slate-600">PR Kel.</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-emerald-200/80 max-w-lg mx-auto w-full py-3">
        <p>© 2026 PC GP ANSOR Kota Pasuruan. ANSOR CONNECT.</p>
        <p className="text-[11px] text-emerald-300/70 mt-0.5">
          Sekretariat PC GP ANSOR Kota Pasuruan — Jl. Wahid Hasyim No. 12, Kota Pasuruan
        </p>
      </footer>
    </div>
  );
};
