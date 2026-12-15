import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  IdCard,
  QrCode,
  ScanLine,
  Search,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import { Member } from '../../types/index.ts';
import {
  findMemberForKtaScan,
  formatKtaStatusLabel,
  parseKtaScanInput,
  ParsedKtaScanResult,
} from '../../lib/ktaUtils.ts';
import { getEffectiveMemberCategory } from '../../lib/orgUtils.ts';

interface KtaQrVerifierModalProps {
  isOpen: boolean;
  initialInput?: string;
  members: Member[];
  onClose: () => void;
  onOpenMemberKta?: (member: Member) => void;
}

type ScanMode = 'upload' | 'camera' | 'manual';

function decodeQrFromCanvasRegions(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const w = canvas.width;
  const h = canvas.height;
  // Scan full image first, then common QR regions on exported KTA cards (back-right, front-bottom-right, bottom-half)
  const regions: Array<[number, number, number, number]> = [
    [0, 0, w, h],
    [Math.floor(w * 0.52), 0, Math.ceil(w * 0.48), h],
    [Math.floor(w * 0.6), Math.floor(h * 0.45), Math.ceil(w * 0.4), Math.ceil(h * 0.55)],
    [0, Math.floor(h * 0.48), w, Math.ceil(h * 0.52)],
  ];

  for (const [rx, ry, rw, rh] of regions) {
    if (rw <= 16 || rh <= 16) continue;
    const imgData = ctx.getImageData(rx, ry, rw, rh);
    const decoded = jsQR(imgData.data, rw, rh, { inversionAttempts: 'attemptBoth' });
    if (decoded?.data) {
      return decoded.data;
    }
  }
  return null;
}

export const KtaQrVerifierModal: React.FC<KtaQrVerifierModalProps> = ({
  isOpen,
  initialInput = '',
  members,
  onClose,
  onOpenMemberKta,
}) => {
  const [mode, setMode] = useState<ScanMode>(initialInput ? 'manual' : 'upload');
  const [manualInput, setManualInput] = useState(initialInput);
  const [scanResult, setScanResult] = useState<ParsedKtaScanResult | null>(null);
  const [matchedMember, setMatchedMember] = useState<Member | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const evaluateRawScan = (rawText: string) => {
    setScanError(null);
    const parsed = parseKtaScanInput(rawText);
    setScanResult(parsed);
    const found = findMemberForKtaScan(parsed, members);
    setMatchedMember(found);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    if (initialInput) {
      setMode('manual');
      setManualInput(initialInput);
      evaluateRawScan(initialInput);
    } else {
      setScanResult(null);
      setMatchedMember(null);
      setScanError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialInput]);

  useEffect(() => {
    if (mode !== 'camera') {
      stopCamera();
    }
  }, [mode]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  if (!isOpen) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingImage(true);
    setScanError(null);
    setScanResult(null);
    setMatchedMember(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1400;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) throw new Error('Gagal membuat canvas pemindaian.');

          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const qrText = decodeQrFromCanvasRegions(canvas);
          if (!qrText) {
            setScanError(
              'Kode QR tidak terdeteksi pada gambar. Pastikan gambar KTA atau QR tampak jelas dan tidak terpotong.'
            );
          } else {
            setManualInput(qrText);
            evaluateRawScan(qrText);
          }
        } catch (err: any) {
          setScanError(err?.message || 'Gagal membaca file gambar QR.');
        } finally {
          setIsProcessingImage(false);
        }
      };
      img.onerror = () => {
        setIsProcessingImage(false);
        setScanError('Berkas bukan gambar yang valid.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleStartCamera = async () => {
    setScanError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Browser atau perangkat ini tidak mendukung akses kamera langsung.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setIsCameraActive(true);

      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.play().catch(() => {});

        const scanCanvas = document.createElement('canvas');
        const tick = () => {
          if (!videoRef.current || !streamRef.current) return;
          const v = videoRef.current;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            scanCanvas.width = v.videoWidth;
            scanCanvas.height = v.videoHeight;
            const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, scanCanvas.width, scanCanvas.height);
              const imgData = ctx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
              const decoded = jsQR(imgData.data, scanCanvas.width, scanCanvas.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                stopCamera();
                setManualInput(decoded.data);
                evaluateRawScan(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 80);
    } catch {
      setScanError(
        'Izin kamera ditolak atau kamera tidak tersedia. Gunakan Unggah Gambar KTA/QR atau Kode Manual.'
      );
      stopCamera();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    evaluateRawScan(manualInput);
  };

  const renderVerificationCard = () => {
    if (scanError) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-rose-900">Pemindaian Belum Berhasil</p>
            <p className="text-rose-700 leading-relaxed">{scanError}</p>
          </div>
        </div>
      );
    }

    if (!scanResult) return null;

    if (scanResult.kind === 'invalid') {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-rose-900">QR Tidak Valid</p>
            <p className="text-rose-700">{scanResult.reason}</p>
          </div>
        </div>
      );
    }

    if (scanResult.kind === 'signed_payload') {
      const p = scanResult.payload;
      const isAuthentic = scanResult.signatureValid;
      const displayStatus = matchedMember ? matchedMember.status : p.status;
      const isActive = displayStatus === 'active';

      return (
        <div
          className={`rounded-2xl border p-4 space-y-3 ${
            !isAuthentic
              ? 'border-rose-300 bg-rose-50'
              : isActive
              ? 'border-emerald-300 bg-emerald-50/70'
              : 'border-amber-300 bg-amber-50'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {!isAuthentic ? (
                <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2
                  className={`w-6 h-6 shrink-0 ${
                    isActive ? 'text-emerald-700' : 'text-amber-600'
                  }`}
                />
              )}
              <div>
                <p
                  className={`font-extrabold text-xs uppercase tracking-wide ${
                    !isAuthentic
                      ? 'text-rose-900'
                      : isActive
                      ? 'text-emerald-900'
                      : 'text-amber-900'
                  }`}
                >
                  {!isAuthentic
                    ? 'Tanda Tangan QR Tidak Valid'
                    : isActive
                    ? 'KTA Digital Terverifikasi Resmi'
                    : `Tervalidasi · Status ${formatKtaStatusLabel(displayStatus)}`}
                </p>
                <p className="text-[11px] text-slate-600">
                  {matchedMember
                    ? 'Sinkron dengan database aktif PC GP ANSOR Kota Pasuruan'
                    : 'Tervalidasi via tanda tangan kriptografis QR KTA'}
                </p>
              </div>
            </div>
            <span className="font-mono text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 shrink-0">
              {p.sig}
            </span>
          </div>

          <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Nama Kader</p>
              <p className="font-bold text-slate-900">{matchedMember?.fullName || p.name}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Kategori &amp; Jenjang</p>
              <p className="font-semibold text-slate-800">
                {matchedMember ? getEffectiveMemberCategory(matchedMember) : p.cat} ·{' '}
                {matchedMember?.cadreLevel || p.cadre}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Nomor KTA / NBA</p>
              <p className="font-mono font-bold text-emerald-800 tabular-nums">
                {matchedMember?.memberNo || p.no}
                {p.nba ? ` · ${p.nba}` : ''}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Unit Pimpinan</p>
              <p className="font-semibold text-slate-800 truncate">
                {matchedMember?.organizationName || p.org}
              </p>
            </div>
            {(p.satuan || matchedMember?.banserSatuan) && (
              <div className="sm:col-span-2">
                <p className="text-[10px] text-slate-400 font-semibold uppercase">Satuan Banser</p>
                <p className="font-semibold text-slate-800">
                  {matchedMember?.banserSatuan || p.satuan}
                  {p.blood ? ` · Gol. Darah ${p.blood}` : ''}
                  {p.readiness ? ` · ${p.readiness}` : ''}
                </p>
              </div>
            )}
          </div>

          {matchedMember && onOpenMemberKta && (
            <button
              type="button"
              onClick={() => onOpenMemberKta(matchedMember)}
              className="w-full py-2 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <IdCard className="w-4 h-4 text-amber-300" />
              <span>Buka KTA Digital Lengkap</span>
            </button>
          )}
        </div>
      );
    }

    // code_lookup result
    if (matchedMember) {
      const cat = getEffectiveMemberCategory(matchedMember);
      return (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
            <div>
              <p className="font-extrabold text-xs uppercase tracking-wide text-emerald-900">
                Data Kader Ditemukan di Database
              </p>
              <p className="text-[11px] text-slate-600">
                Terdaftar resmi di {matchedMember.organizationName}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3.5 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Nama Lengkap</p>
              <p className="font-bold text-slate-900">{matchedMember.fullName}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Kategori</p>
              <p className="font-semibold text-slate-800">
                {cat} · {matchedMember.cadreLevel}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">KTA / NBA</p>
              <p className="font-mono font-bold text-emerald-800 tabular-nums">
                {matchedMember.memberNo}
                {matchedMember.banserNba ? ` · ${matchedMember.banserNba}` : ''}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Status</p>
              <p className="font-bold text-slate-800">
                {formatKtaStatusLabel(matchedMember.status)}
              </p>
            </div>
          </div>

          {onOpenMemberKta && (
            <button
              type="button"
              onClick={() => onOpenMemberKta(matchedMember)}
              className="w-full py-2 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <IdCard className="w-4 h-4 text-amber-300" />
              <span>Buka KTA Digital Lengkap</span>
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <p className="font-bold text-amber-900">Nomor KTA / NBA Tidak Ditemukan</p>
          <p className="text-amber-800">
            Kode <span className="font-mono font-bold">{scanResult.code}</span> belum terdaftar pada database lokal yang dimuat.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-verifier-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden my-auto border border-slate-200">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-800 text-amber-300 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <h4 id="qr-verifier-title" className="font-bold text-slate-900 text-sm">
                Pindai &amp; Verifikasi QR KTA
              </h4>
              <p className="text-[11px] text-slate-500">
                Cek keabsahan KTA GP Ansor &amp; Banser Kota Pasuruan
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Pemindai QR"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              onClick={() => setMode('upload')}
              className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'upload'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah QR</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'camera'}
              onClick={() => setMode('camera')}
              className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'camera'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Kamera</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'manual'}
              onClick={() => setMode('manual')}
              className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'manual'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Cek Kode</span>
            </button>
          </div>

          {mode === 'upload' && (
            <label className="block border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 rounded-2xl p-6 text-center cursor-pointer transition-colors">
              <QrCode className="w-9 h-9 text-emerald-700 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-800">
                {isProcessingImage
                  ? 'Memindai kode QR pada gambar...'
                  : 'Pilih File PNG / JPG Kartu KTA atau Gambar QR'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Mendukung berkas unduhan PNG KTA Depan, Belakang, maupun foto QR Code.
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                disabled={isProcessingImage}
              />
            </label>
          )}

          {mode === 'camera' && (
            <div className="space-y-3">
              {isCameraActive ? (
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-3 flex justify-center">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-1.5 rounded-xl bg-slate-900/90 text-white text-xs font-bold border border-white/20 cursor-pointer"
                    >
                      Hentikan Kamera
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-900 text-white p-6 text-center space-y-3">
                  <Shield className="w-9 h-9 text-amber-400 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold">Pemindai Kamera Langsung</p>
                    <p className="text-[11px] text-slate-300">
                      Arahkan kamera ke QR Code pada KTA Digital atau cetak fisik kader.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartCamera}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Aktifkan Kamera Pemindai</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-700">
                Masukkan Nomor KTA, NBA Banser, atau Tautan QR Verifikasi
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Contoh: 3575-03-2024-0021 / BNS-3575-03-0021 / https://..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Verifikasi
                </button>
              </div>
            </form>
          )}

          {renderVerificationCard()}
        </div>
      </div>
    </div>
  );
};
