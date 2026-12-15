import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  QrCode,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { ANSOR_LOGO_PATH } from '../../data/organizationsData.ts';
import { formatKtaStatusLabel, parseKtaScanInput } from '../../lib/ktaUtils.ts';

interface PublicKtaVerifyViewProps {
  ktaQueryToken: string;
  onEnterPortal: () => void;
}

export const PublicKtaVerifyView: React.FC<PublicKtaVerifyViewProps> = ({
  ktaQueryToken,
  onEnterPortal,
}) => {
  const parsed = parseKtaScanInput(`?kta=${encodeURIComponent(ktaQueryToken)}`);

  const isSigned = parsed.kind === 'signed_payload';
  const payload = isSigned ? parsed.payload : null;
  const signatureValid = isSigned ? parsed.signatureValid : false;
  const hasBanser = payload ? payload.cat === 'Banser' || payload.cat === 'Ansor & Banser' : false;
  const isActive = payload ? payload.status === 'active' : false;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full space-y-5">
        {/* Official Header */}
        <div className="flex items-center justify-center gap-3 text-white">
          <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-lg shrink-0">
            <img
              src={ANSOR_LOGO_PATH}
              alt="Logo GP ANSOR"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">
              ANSOR CONNECT
            </p>
            <h1 className="text-base sm:text-lg font-black text-white">
              Verifikasi KTA Digital Resmi
            </h1>
            <p className="text-[11px] text-emerald-200">
              PC GP ANSOR &amp; Satkorcab Banser Kota Pasuruan
            </p>
          </div>
        </div>

        {/* Result Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          {!payload ? (
            <div className="p-6 sm:p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-slate-900">
                  Data QR KTA Tidak Valid
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {parsed.kind === 'invalid'
                    ? parsed.reason
                    : 'Tautan QR tidak memuat identitas KTA Digital GP ANSOR yang sah.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div
                className={`px-6 py-4 flex items-center justify-between gap-3 border-b ${
                  !signatureValid
                    ? 'bg-rose-50 border-rose-200'
                    : isActive
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {!signatureValid ? (
                    <AlertTriangle className="w-7 h-7 text-rose-600 shrink-0" />
                  ) : hasBanser ? (
                    <ShieldCheck className="w-7 h-7 text-emerald-700 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0" />
                  )}
                  <div>
                    <p
                      className={`text-xs font-black uppercase tracking-wide ${
                        !signatureValid
                          ? 'text-rose-900'
                          : isActive
                          ? 'text-emerald-900'
                          : 'text-amber-900'
                      }`}
                    >
                      {!signatureValid
                        ? 'Tanda Tangan QR Tidak Sah / Dimodifikasi'
                        : isActive
                        ? 'KTA Digital Sah & Tervalidasi'
                        : `KTA Tervalidasi · Status ${formatKtaStatusLabel(payload.status)}`}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Integritas tanda tangan digital:{' '}
                      <span className="font-mono font-bold whitespace-nowrap">{payload.sig}</span>
                    </p>
                  </div>
                </div>
                <QrCode className="w-5 h-5 text-slate-400 shrink-0" />
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Nama Pemegang KTA
                    </p>
                    <h2 className="text-lg font-black text-slate-900 mt-0.5">
                      {payload.name}
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                      hasBanser
                        ? 'bg-slate-900 text-amber-300'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {payload.cat}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Nomor KTA Ansor</p>
                    <p className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                      {payload.no}
                    </p>
                  </div>

                  {payload.nba ? (
                    <div className="bg-slate-900 rounded-xl p-3 text-white">
                      <p className="text-[10px] font-bold text-amber-300 uppercase flex items-center gap-1">
                        <Shield className="w-3 h-3" />
                        NBA Banser
                      </p>
                      <p className="font-mono font-bold text-amber-200 mt-0.5 tabular-nums">
                        {payload.nba}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Jenjang Kaderisasi
                      </p>
                      <p className="font-bold text-emerald-800 mt-0.5">{payload.cadre}</p>
                    </div>
                  )}

                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Unit Pimpinan</p>
                    <p className="font-bold text-slate-900 mt-0.5">{payload.org}</p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">
                      Jabatan / Pangkat
                    </p>
                    <p className="font-bold text-slate-900 mt-0.5">{payload.role}</p>
                  </div>

                  {hasBanser && (
                    <>
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Satuan &amp; Kaderisasi
                        </p>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {payload.satuan || 'Reguler'} · {payload.cadre}
                        </p>
                      </div>
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Siaga &amp; Gol. Darah
                        </p>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {payload.readiness || 'Aktif Siaga'}
                          {payload.blood ? ` · Gol. ${payload.blood}` : ''}
                        </p>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                  <span className="tabular-nums">Masa Khidmat: {payload.period}</span>
                  <span className="font-semibold text-emerald-800">
                    Status: {formatKtaStatusLabel(payload.status)}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="px-6 pb-6">
            <button
              type="button"
              onClick={onEnterPortal}
              className="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Masuk ke Portal ANSOR CONNECT</span>
              <ArrowRight className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
