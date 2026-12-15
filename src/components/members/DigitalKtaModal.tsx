import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  IdCard,
  QrCode,
  RotateCw,
  ScanLine,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { Member } from '../../types/index.ts';
import { ANSOR_LOGO_PATH } from '../../data/organizationsData.ts';
import { getEffectiveMemberCategory, isBanserMember } from '../../lib/orgUtils.ts';
import {
  buildKtaVerificationPayload,
  buildKtaVerificationUrl,
  downloadKtaPng,
  formatKtaStatusLabel,
} from '../../lib/ktaUtils.ts';
import { useFeedback } from '../../context/FeedbackContext.tsx';

interface DigitalKtaModalProps {
  member: Member | null;
  onClose: () => void;
  onOpenVerifierWithUrl?: (url: string) => void;
}

export const DigitalKtaModal: React.FC<DigitalKtaModalProps> = ({
  member,
  onClose,
  onOpenVerifierWithUrl,
}) => {
  const { showToast } = useFeedback();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloadingSide, setDownloadingSide] = useState<'front' | 'back' | 'both' | null>(null);
  const [copied, setCopied] = useState(false);

  const verifyUrl = useMemo(
    () => (member ? buildKtaVerificationUrl(member) : ''),
    [member]
  );

  const payload = useMemo(
    () => (member ? buildKtaVerificationPayload(member) : null),
    [member]
  );

  useEffect(() => {
    setSide('front');
    setCopied(false);
  }, [member?.id]);

  useEffect(() => {
    let active = true;
    if (!verifyUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(verifyUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  if (!member || !payload) return null;

  const category = getEffectiveMemberCategory(member);
  const hasBanser = isBanserMember(member);

  const handleDownload = async (targetSide: 'front' | 'back' | 'both') => {
    try {
      setDownloadingSide(targetSide);
      await downloadKtaPng(member, targetSide, { logoSrc: ANSOR_LOGO_PATH });
      const label =
        targetSide === 'front'
          ? 'Tampak Depan'
          : targetSide === 'back'
          ? 'Tampak Belakang'
          : 'KTA Lengkap 2 Sisi';
      showToast(`Berhasil mengunduh PNG ${label} untuk ${member.fullName}.`, 'success');
    } catch (err: any) {
      showToast(`Gagal mengunduh KTA: ${err?.message || 'Terjadi kesalahan canvas'}`, 'error');
    } finally {
      setDownloadingSide(null);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      showToast('Tautan verifikasi QR KTA berhasil disalin.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis. Salin URL dari pratinjau QR.', 'warning');
    }
  };

  const cardGradient =
    category === 'Banser'
      ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 border-amber-400/70'
      : category === 'Ansor & Banser'
      ? 'bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 border-amber-400/60'
      : 'bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-900 border-amber-400/50';

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kta-modal-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden my-auto border border-slate-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                hasBanser ? 'bg-slate-900 text-amber-400' : 'bg-emerald-800 text-amber-300'
              }`}
            >
              {hasBanser ? <Shield className="w-5 h-5" /> : <IdCard className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h4 id="kta-modal-title" className="font-bold text-slate-900 text-sm truncate">
                {hasBanser
                  ? 'KTA Digital Interaktif GP ANSOR & BANSER'
                  : 'KTA Digital Interaktif GP ANSOR'}
              </h4>
              <p className="text-[11px] text-slate-500 truncate">
                Klik kartu atau tombol sisi untuk membalik depan/belakang, unduh PNG, atau verifikasi QR
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup KTA Digital"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Interactive Side Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 gap-1"
              role="tablist"
              aria-label="Pilih sisi kartu KTA"
            >
              <button
                type="button"
                role="tab"
                aria-selected={side === 'front'}
                onClick={() => setSide('front')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  side === 'front'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tampak Depan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={side === 'back'}
                onClick={() => setSide('back')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  side === 'back'
                    ? 'bg-slate-900 text-amber-300 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tampak Belakang (QR)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5 text-emerald-700" />
              <span>Balik Kartu</span>
            </button>
          </div>

          {/* Interactive CR80 Card Display */}
          <div
            onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSide((prev) => (prev === 'front' ? 'back' : 'front'));
              }
            }}
            aria-label={
              side === 'front'
                ? 'Kartu KTA tampak depan, tekan untuk membalik ke belakang'
                : 'Kartu KTA tampak belakang, tekan untuk membalik ke depan'
            }
            className="cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-2xl transition-transform duration-200 hover:scale-[1.005]"
          >
            {side === 'front' ? (
              <div
                className={`rounded-2xl p-4 sm:p-5 text-white relative shadow-xl overflow-hidden border-2 ${cardGradient}`}
              >
                {/* Top Gold Strip */}
                <div className="absolute top-0 inset-x-0 h-1.5 bg-amber-400" />

                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3 pt-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl p-1 bg-white shadow-sm flex items-center justify-center shrink-0">
                      <img
                        src={ANSOR_LOGO_PATH}
                        alt="Logo GP ANSOR"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-xs sm:text-[13px] tracking-wider text-white truncate">
                        {hasBanser ? 'KTA ANSOR / BANSER' : 'KARTU TANDA ANGGOTA GP ANSOR'}
                      </p>
                      <p className="text-[10px] text-amber-300 font-bold tracking-wide truncate">
                        PC GP ANSOR KOTA PASURUAN
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-amber-400/20 border border-amber-300/50 px-2.5 py-1 rounded-lg text-amber-200 whitespace-nowrap shrink-0">
                    {member.cadreLevel}
                  </span>
                </div>

                {/* Main Identity + Embedded Mini QR */}
                <div className="mt-4 flex flex-col sm:flex-row gap-4 items-start">
                  <div className="flex sm:flex-col items-center gap-2 shrink-0">
                    <div className="w-20 h-24 rounded-xl bg-emerald-950 border-2 border-amber-300/70 flex flex-col items-center justify-center text-center overflow-hidden shadow-inner">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt={member.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <Users className="w-7 h-7 text-emerald-300 mb-1" />
                          <span className="text-[8px] font-bold tracking-wider text-emerald-200">
                            PASFOTO
                          </span>
                        </>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold tracking-wide uppercase ${
                        category === 'Banser'
                          ? 'bg-amber-400 text-slate-950'
                          : category === 'Ansor & Banser'
                          ? 'bg-amber-300 text-emerald-950'
                          : 'bg-emerald-500 text-white'
                      }`}
                    >
                      {category}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1 text-xs">
                    <p className="font-black text-sm sm:text-base text-white leading-snug">
                      {member.fullName}
                    </p>
                    <p className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                      KTA: {member.memberNo || '—'}
                    </p>
                    {hasBanser && member.banserNba && (
                      <p className="font-mono text-[11px] font-bold text-amber-200 tabular-nums">
                        NBA: {member.banserNba}
                      </p>
                    )}
                    <p className="text-[11px] text-emerald-100 font-semibold truncate">
                      {member.organizationName}
                    </p>
                    <p className="text-[11px] text-emerald-200">
                      Jabatan:{' '}
                      <span className="font-semibold text-white">
                        {hasBanser && member.banserRank ? member.banserRank : member.roleTitle}
                      </span>
                    </p>
                    {hasBanser ? (
                      <p className="text-[11px] text-amber-200 truncate">
                        {member.banserSatuan || 'Reguler'}
                        {member.bloodType && member.bloodType !== 'Tidak Diketahui'
                          ? ` · Gol. Darah ${member.bloodType}`
                          : ''}
                      </p>
                    ) : (
                      <p className="text-[11px] text-emerald-200/90 truncate">
                        {member.department}
                      </p>
                    )}
                  </div>

                  {qrDataUrl && (
                    <div className="self-end sm:self-center bg-white rounded-xl p-1.5 shadow-md shrink-0 text-center">
                      <img
                        src={qrDataUrl}
                        alt={`QR KTA ${member.fullName}`}
                        className="w-16 h-16 block"
                      />
                      <span className="block text-[7px] font-mono font-bold text-slate-800 mt-0.5 tracking-tight">
                        SCAN QR
                      </span>
                    </div>
                  )}
                </div>

                {/* Footer Strip */}
                <div className="mt-4 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2 text-[10px] text-emerald-200">
                  <span className="tabular-nums">Masa Khidmat: {member.period || '2024-2026'}</span>
                  <span className="text-amber-300 font-bold font-mono tracking-wide">
                    {hasBanser
                      ? `${formatKtaStatusLabel(member.status)} · ${(member.banserStatus || 'SIAGA').toUpperCase()}`
                      : `STATUS: ${formatKtaStatusLabel(member.status)}`}
                  </span>
                </div>
              </div>
            ) : (
              /* Back Side of Card */
              <div className="rounded-2xl bg-slate-50 border-2 border-emerald-700/40 shadow-xl overflow-hidden text-slate-800">
                <div
                  className={`px-5 py-3 text-white border-b-4 border-amber-400 ${
                    hasBanser ? 'bg-slate-900' : 'bg-emerald-900'
                  }`}
                >
                  <p className="font-extrabold text-xs tracking-wide uppercase">
                    {hasBanser
                      ? 'Ketentuan & Verifikasi Digital KTA Ansor / Banser'
                      : 'Ketentuan & Verifikasi Digital KTA GP Ansor'}
                  </p>
                  <p className="text-[10px] text-amber-300 font-medium">
                    PC GP ANSOR Kota Pasuruan · Tervalidasi QR Digital
                  </p>
                </div>

                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-7 space-y-2.5 text-[11px]">
                    <div className="bg-white rounded-xl p-3 border border-slate-200 space-y-1.5">
                      <p className="font-bold text-slate-900 text-xs">Data Kader &amp; Kaderisasi</p>
                      <div className="grid grid-cols-3 gap-1">
                        <span className="text-slate-500">Kaderisasi</span>
                        <span className="col-span-2 font-semibold text-slate-800">
                          {member.cadreHistory || member.cadreLevel}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <span className="text-slate-500">Pendidikan</span>
                        <span className="col-span-2 font-medium text-slate-800 truncate">
                          {[member.education, member.schoolCampus].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <span className="text-slate-500">Wilayah</span>
                        <span className="col-span-2 font-medium text-slate-800 truncate">
                          {member.district || member.cityKabupaten || 'Kota Pasuruan'}
                        </span>
                      </div>
                      {hasBanser && (
                        <div className="grid grid-cols-3 gap-1">
                          <span className="text-slate-500">Diklat / PDL</span>
                          <span className="col-span-2 font-semibold text-slate-800 truncate">
                            {member.banserSpecialTraining || 'Diklatsar'} · Ukuran {member.uniformSize || 'L'}
                          </span>
                        </div>
                      )}
                    </div>

                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      Kartu ini merupakan identitas resmi kader GP ANSOR Kota Pasuruan. Pindai kode QR di samping untuk memastikan status keaktifan dan tanda tangan digital kader.
                    </p>
                  </div>

                  <div className="sm:col-span-5 bg-white rounded-2xl border-2 border-emerald-600/40 p-3 flex flex-col items-center text-center shadow-xs">
                    <span className="text-[9px] font-extrabold text-emerald-900 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <QrCode className="w-3 h-3 text-emerald-700" />
                      Verifikasi QR Resmi
                    </span>
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Verifikasi ${member.fullName}`}
                        className="w-32 h-32 block"
                      />
                    ) : (
                      <div className="w-32 h-32 bg-slate-100 rounded-lg flex items-center justify-center text-[10px] text-slate-400">
                        Menyiapkan QR...
                      </div>
                    )}
                    <p className="font-mono font-bold text-[10px] text-slate-900 mt-1.5 tabular-nums">
                      {payload.no}
                    </p>
                    <p className="font-mono font-bold text-[9px] text-emerald-700 tabular-nums">
                      SIG: {payload.sig}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Download & QR Verification Action Grid */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700">
                Unduh &amp; Verifikasi KTA Digital
              </span>
              <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                Resolusi Cetak CR80 (PNG)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={downloadingSide !== null}
                onClick={() => handleDownload('front')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-300" />
                <span>{downloadingSide === 'front' ? 'Memproses...' : 'Unduh Depan'}</span>
              </button>

              <button
                type="button"
                disabled={downloadingSide !== null}
                onClick={() => handleDownload('back')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-amber-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>{downloadingSide === 'back' ? 'Memproses...' : 'Unduh Belakang'}</span>
              </button>

              <button
                type="button"
                disabled={downloadingSide !== null}
                onClick={() => handleDownload('both')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingSide === 'both' ? 'Memproses...' : 'Unduh 2 Sisi'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>{copied ? 'Link Verifikasi Disalin' : 'Salin Link Verifikasi QR'}</span>
              </button>

              {onOpenVerifierWithUrl && (
                <button
                  type="button"
                  onClick={() => onOpenVerifierWithUrl(verifyUrl)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ScanLine className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Uji Pindai QR</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
          >
            Tutup Kartu Anggota
          </button>
        </div>
      </div>
    </div>
  );
};
