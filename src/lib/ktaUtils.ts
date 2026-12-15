import QRCode from 'qrcode';
import { Member, MemberCategory, OrgType } from '../types/index.ts';
import { getEffectiveMemberCategory, isBanserMember } from './orgUtils.ts';

export interface KtaVerificationPayload {
  v: 1;
  id: string;
  no: string;
  nba?: string;
  name: string;
  cat: MemberCategory;
  org: string;
  lvl: OrgType;
  cadre: string;
  role: string;
  satuan?: string;
  rank?: string;
  unitLvl?: string;
  blood?: string;
  period: string;
  status: string;
  readiness?: string;
  sig: string;
}

export type ParsedKtaScanResult =
  | {
      kind: 'signed_payload';
      payload: KtaVerificationPayload;
      signatureValid: boolean;
    }
  | {
      kind: 'code_lookup';
      code: string;
    }
  | {
      kind: 'invalid';
      reason: string;
    };

const KTA_SIGNING_SALT = 'ANSOR-KOTA-PASURUAN-3575-KTA-V1';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

export function computeKtaSignature(
  fields: Omit<KtaVerificationPayload, 'sig'>
): string {
  const canonical = [
    fields.v,
    fields.id,
    fields.no,
    fields.nba || '',
    fields.name,
    fields.cat,
    fields.org,
    fields.lvl,
    fields.cadre,
    fields.role,
    fields.period,
    fields.status,
    KTA_SIGNING_SALT,
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0').toUpperCase();
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0').toUpperCase();
  return `ANP-${p1.slice(0, 4)}${p2.slice(0, 4)}`;
}

export function buildKtaVerificationPayload(member: Member): KtaVerificationPayload {
  const cat = getEffectiveMemberCategory(member);
  const hasBanser = isBanserMember(member);
  const base: Omit<KtaVerificationPayload, 'sig'> = {
    v: 1,
    id: member.id,
    no: member.memberNo || member.id,
    ...(hasBanser && member.banserNba ? { nba: member.banserNba } : {}),
    name: member.fullName,
    cat,
    org: member.organizationName,
    lvl: member.organizationLevel,
    cadre: member.cadreLevel,
    role: hasBanser && member.banserRank ? member.banserRank : member.roleTitle,
    ...(hasBanser && member.banserSatuan ? { satuan: member.banserSatuan } : {}),
    ...(hasBanser && member.banserRank ? { rank: member.banserRank } : {}),
    ...(hasBanser && member.banserUnitLevel ? { unitLvl: member.banserUnitLevel } : {}),
    ...(hasBanser && member.bloodType ? { blood: member.bloodType } : {}),
    period: member.period || '2024-2026',
    status: member.status || 'active',
    ...(hasBanser && member.banserStatus ? { readiness: member.banserStatus } : {}),
  };

  return {
    ...base,
    sig: computeKtaSignature(base),
  };
}

export function encodeKtaPayload(payload: KtaVerificationPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

export function buildKtaVerificationUrl(member: Member, origin?: string): string {
  const resolvedOrigin =
    (origin && origin.trim()) ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ansor-connect.vercel.app');
  const cleanOrigin = resolvedOrigin.replace(/\/+$/, '');
  const payload = buildKtaVerificationPayload(member);
  const token = encodeKtaPayload(payload);
  return `${cleanOrigin}/?kta=${encodeURIComponent(token)}`;
}

export function verifyKtaSignature(payload: KtaVerificationPayload): boolean {
  if (!payload || payload.v !== 1 || typeof payload.sig !== 'string') return false;
  const { sig, ...rest } = payload;
  return computeKtaSignature(rest) === sig;
}

export function parseKtaScanInput(rawInput: string): ParsedKtaScanResult {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { kind: 'invalid', reason: 'Masukan atau hasil pindai QR masih kosong.' };
  }

  let token: string | null = null;

  if (trimmed.includes('kta=')) {
    try {
      const normalizedUrl = trimmed.startsWith('http')
        ? trimmed
        : `https://ansor.local/${trimmed.replace(/^\?*/, '?')}`;
      const parsedUrl = new URL(normalizedUrl);
      token = parsedUrl.searchParams.get('kta');
    } catch {
      const match = trimmed.match(/[?&]kta=([^&#\s]+)/);
      if (match?.[1]) {
        token = decodeURIComponent(match[1]);
      }
    }
  } else if (/^[A-Za-z0-9_-]{32,}$/.test(trimmed) && trimmed.startsWith('eyJ')) {
    token = trimmed;
  }

  if (token) {
    try {
      const bytes = fromBase64Url(token);
      const jsonText = new TextDecoder().decode(bytes);
      const obj = JSON.parse(jsonText) as KtaVerificationPayload;
      if (obj && obj.v === 1 && typeof obj.id === 'string' && typeof obj.name === 'string') {
        return {
          kind: 'signed_payload',
          payload: obj,
          signatureValid: verifyKtaSignature(obj),
        };
      }
      return {
        kind: 'invalid',
        reason: 'Format muatan QR KTA tidak dikenali sebagai KTA GP ANSOR / Banser.',
      };
    } catch {
      return {
        kind: 'invalid',
        reason: 'Token QR KTA rusak atau tidak dapat didekode.',
      };
    }
  }

  // Fallback: direct KTA number, NBA Banser, or Member ID lookup
  return {
    kind: 'code_lookup',
    code: trimmed,
  };
}

export function findMemberForKtaScan(
  parsed: ParsedKtaScanResult,
  members: Member[]
): Member | null {
  if (parsed.kind === 'signed_payload') {
    const p = parsed.payload;
    return (
      members.find((m) => m.id === p.id) ||
      members.find((m) => m.memberNo && m.memberNo.toLowerCase() === p.no.toLowerCase()) ||
      (p.nba
        ? members.find((m) => m.banserNba && m.banserNba.toLowerCase() === p.nba!.toLowerCase())
        : undefined) ||
      null
    );
  }
  if (parsed.kind === 'code_lookup') {
    const q = parsed.code.trim().toLowerCase();
    return (
      members.find(
        (m) =>
          m.id.toLowerCase() === q ||
          (m.memberNo || '').toLowerCase() === q ||
          (m.banserNba || '').toLowerCase() === q
      ) || null
    );
  }
  return null;
}

export function formatKtaStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'AKTIF';
    case 'alumni':
      return 'ALUMNI';
    case 'mutated':
      return 'MUTASI';
    case 'inactive':
      return 'NONAKTIF';
    default:
      return status.toUpperCase();
  }
}

// ==========================================
// HIGH-RES CR80 CANVAS RENDERER (PNG EXPORT)
// ==========================================

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        let trimmed = line;
        while (ctx.measureText(`${trimmed}...`).width > maxWidth && trimmed.length > 0) {
          trimmed = trimmed.slice(0, -1);
        }
        ctx.fillText(`${trimmed}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

async function renderFrontSide(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  member: Member,
  options: { origin?: string; logoSrc: string }
) {
  const W = 1050;
  const H = 660;
  const category = getEffectiveMemberCategory(member);
  const hasBanser = isBanserMember(member);
  const verifyUrl = buildKtaVerificationUrl(member, options.origin);

  const [logoImg, photoImg] = await Promise.all([
    loadImageElement(options.logoSrc),
    member.photoUrl ? loadImageElement(member.photoUrl) : Promise.resolve(null),
  ]);

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, verifyUrl, {
    width: 152,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  });

  ctx.save();
  ctx.translate(offsetX, offsetY);

  // Outer card clip
  drawRoundedRect(ctx, 0, 0, W, H, 32);
  ctx.clip();

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (category === 'Banser') {
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.55, '#0f172a');
    grad.addColorStop(1, '#064e3b');
  } else if (category === 'Ansor & Banser') {
    grad.addColorStop(0, '#022c22');
    grad.addColorStop(0.5, '#064e3b');
    grad.addColorStop(1, '#0f172a');
  } else {
    grad.addColorStop(0, '#022c22');
    grad.addColorStop(0.55, '#065f46');
    grad.addColorStop(1, '#0f766e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative arcs
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W - 80, 110, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W - 80, 110, 340, 0, Math.PI * 2);
  ctx.stroke();

  // Top gold accent strip
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, W, 12);

  // Header container
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  drawRoundedRect(ctx, 42, 38, 86, 86, 18);
  ctx.fill();
  if (logoImg) {
    ctx.drawImage(logoImg, 50, 46, 70, 70);
  } else {
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GP', 85, 90);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    hasBanser ? 'KARTU TANDA ANGGOTA ANSOR / BANSER' : 'KARTU TANDA ANGGOTA GP ANSOR',
    148,
    72
  );

  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  ctx.fillText('PIMPINAN CABANG GP ANSOR KOTA PASURUAN', 148, 102);

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Terintegrasi 4 PAC Kecamatan & 34 Pimpinan Ranting Kelurahan', 148, 124);

  // Top-right badge
  const badgeLabel = `${member.cadreLevel || 'KADER'}`;
  ctx.font = 'bold 18px monospace';
  const badgeW = Math.max(110, ctx.measureText(badgeLabel).width + 36);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  drawRoundedRect(ctx, W - 42 - badgeW, 44, badgeW, 44, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText(badgeLabel, W - 42 - badgeW / 2, 72);
  ctx.textAlign = 'left';

  // Header divider
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(42, 148, W - 84, 2);

  // Portrait Photo Frame (Left)
  const photoX = 44;
  const photoY = 178;
  const photoW = 220;
  const photoH = 290;
  ctx.fillStyle = '#064e3b';
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (photoImg) {
    ctx.save();
    drawRoundedRect(ctx, photoX + 4, photoY + 4, photoW - 8, photoH - 8, 16);
    ctx.clip();
    const scale = Math.max((photoW - 8) / photoImg.width, (photoH - 8) / photoImg.height);
    const dw = photoImg.width * scale;
    const dh = photoImg.height * scale;
    ctx.drawImage(
      photoImg,
      photoX + 4 + (photoW - 8 - dw) / 2,
      photoY + 4 + (photoH - 8 - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(photoX + photoW / 2, photoY + 112, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(member.fullName.charAt(0).toUpperCase(), photoX + photoW / 2, photoY + 131);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('PASFOTO RESMI', photoX + photoW / 2, photoY + 215);
    ctx.textAlign = 'left';
  }

  // Category tag below photo
  ctx.fillStyle = category === 'Banser' ? '#f59e0b' : '#10b981';
  drawRoundedRect(ctx, photoX, photoY + photoH + 16, photoW, 38, 10);
  ctx.fill();
  ctx.fillStyle = category === 'Banser' ? '#0f172a' : '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(category.toUpperCase(), photoX + photoW / 2, photoY + photoH + 41);
  ctx.textAlign = 'left';

  // Member Details Column
  const infoX = 298;
  const infoMaxW = 520;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  let curY = wrapCanvasText(ctx, member.fullName.toUpperCase(), infoX, 212, infoMaxW, 40, 2);

  // KTA & NBA numbers
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(`KTA : ${member.memberNo || '-'}`, infoX, curY + 8);
  curY += 36;
  if (hasBanser && member.banserNba) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`NBA : ${member.banserNba}`, infoX, curY + 2);
    curY += 32;
  }

  const rows: Array<[string, string]> = [
    ['Unit Pimpinan', member.organizationName],
    [
      hasBanser ? 'Jabatan / Pangkat' : 'Jabatan Struktur',
      hasBanser && member.banserRank ? member.banserRank : member.roleTitle,
    ],
    ...(hasBanser
      ? [
          ['Satuan Banser', member.banserSatuan || 'Reguler (Barisan Serbaguna)'] as [string, string],
          [
            'Gol. Darah / Siaga',
            `${member.bloodType || '-'}  ·  ${member.banserStatus || 'Aktif Siaga'}`,
          ] as [string, string],
        ]
      : [
          ['Bidang / Lembaga', member.department || '-'] as [string, string],
          ['Domisili', member.district || member.cityKabupaten || 'Kota Pasuruan'] as [string, string],
        ]),
    ['Masa Khidmat', member.period || '2024-2026'],
  ];

  let rowY = Math.max(curY + 14, 305);
  for (const [label, value] of rows) {
    ctx.fillStyle = 'rgba(209, 250, 229, 0.72)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(label, infoX, rowY);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    wrapCanvasText(ctx, value || '-', infoX + 165, rowY, infoMaxW - 165, 22, 1);
    rowY += 34;
  }

  // Bottom-right QR verification card
  const qrBoxX = W - 208;
  const qrBoxY = H - 232;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrBoxX, qrBoxY, 166, 186, 16);
  ctx.fill();
  ctx.drawImage(qrCanvas, qrBoxX + 7, qrBoxY + 6, 152, 152);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PINDAI VERIFIKASI QR', qrBoxX + 83, qrBoxY + 174);
  ctx.textAlign = 'left';

  // Footer strip
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, H - 56, W, 56);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('ANSOR CONNECT · SISTEM KTA DIGITAL RESMI KOTA PASURUAN', 44, H - 22);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`STATUS: ${formatKtaStatusLabel(member.status)}`, W - 44, H - 22);
  ctx.textAlign = 'left';

  ctx.restore();
}

async function renderBackSide(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  member: Member,
  options: { origin?: string; logoSrc: string }
) {
  const W = 1050;
  const H = 660;
  const hasBanser = isBanserMember(member);
  const payload = buildKtaVerificationPayload(member);
  const verifyUrl = buildKtaVerificationUrl(member, options.origin);

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, verifyUrl, {
    width: 240,
    margin: 2,
    color: { dark: '#064e3b', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  });

  ctx.save();
  ctx.translate(offsetX, offsetY);

  drawRoundedRect(ctx, 0, 0, W, H, 32);
  ctx.clip();

  // Light crisp paper-like card back
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Top Header Band
  ctx.fillStyle = hasBanser ? '#0f172a' : '#064e3b';
  ctx.fillRect(0, 0, W, 94);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 94, W, 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(
    hasBanser
      ? 'KETENTUAN & VERIFIKASI DIGITAL KTA ANSOR / BANSER'
      : 'KETENTUAN & VERIFIKASI DIGITAL KTA GP ANSOR',
    44,
    48
  );
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('PC GP ANSOR KOTA PASURUAN · SATKORCAB BANSER KOTA PASURUAN', 44, 74);

  // Left Column: Cadre Pledge & History
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(
    hasBanser ? 'IKRAR & DATA TAKTIS ANGGOTA' : 'KHITTAH & DATA KADERISASI',
    44,
    146
  );

  const points = hasBanser
    ? [
        '1. Setia dan taat pada Pancasila, UUD 1945, NKRI, dan ajaran Islam Ahlussunnah wal Jamaah An-Nahdliyah.',
        '2. Siap mengabdi menjaga ulama, bangsa, serta melayani kemanusiaan di Kota Pasuruan.',
        '3. Kartu ini berlaku resmi selama pemilik berstatus aktif dan tervalidasi melalui pemindaian QR.',
      ]
    : [
        '1. Berkhidmat kepada Gerakan Pemuda Ansor berdasarkan Islam Ahlussunnah wal Jamaah An-Nahdliyah.',
        '2. Menjunjung tinggi akhlakul karimah, ukhuwah, dan pengabdian sosial kemasyarakatan.',
        '3. Keabsahan KTA dapat diverifikasi secara langsung dengan memindai QR Code resmi.',
      ];

  let textY = 178;
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  for (const pt of points) {
    textY = wrapCanvasText(ctx, pt, 44, textY, 585, 22, 2) + 8;
  }

  // Metadata Box
  const metaY = 342;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 44, metaY, 585, 200, 18);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const backRows: Array<[string, string]> = [
    ['Riwayat Kaderisasi', member.cadreHistory || member.cadreLevel || '-'],
    ['Pendidikan / Almamater', [member.education, member.schoolCampus].filter(Boolean).join(' · ') || '-'],
    ['Alamat / Wilayah', member.address || member.district || 'Kota Pasuruan'],
    [
      hasBanser ? 'Diklat & Seragam' : 'Kontak / WhatsApp',
      hasBanser
        ? `${member.banserSpecialTraining || 'Diklatsar'} · Seragam ${member.uniformSize || 'L'}`
        : member.whatsapp || '-',
    ],
  ];

  let bY = metaY + 38;
  for (const [lbl, val] of backRows) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(lbl, 64, bY);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 14px system-ui, sans-serif';
    wrapCanvasText(ctx, val, 236, bY, 370, 20, 1);
    bY += 42;
  }

  // Right Column: Large QR Verifier Card
  const qrPanelX = 668;
  const qrPanelY = 132;
  const qrPanelW = 338;
  const qrPanelH = 410;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrPanelX, qrPanelY, qrPanelW, qrPanelH, 24);
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#064e3b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERIFIKASI KEABSAHAN QR', qrPanelX + qrPanelW / 2, qrPanelY + 34);

  ctx.drawImage(qrCanvas, qrPanelX + 49, qrPanelY + 52, 240, 240);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(payload.no, qrPanelX + qrPanelW / 2, qrPanelY + 322);

  ctx.fillStyle = '#047857';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`SIG: ${payload.sig}`, qrPanelX + qrPanelW / 2, qrPanelY + 348);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillText('Pindai QR via kamera / ANSOR CONNECT', qrPanelX + qrPanelW / 2, qrPanelY + 380);
  ctx.textAlign = 'left';

  // Bottom signature / footer
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('Disahkan oleh PC GP ANSOR Kota Pasuruan', 44, 592);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(`Tanggal Bergabung: ${member.joinedDate || '-'}  ·  ID Sistem: ${member.id}`, 44, 616);

  ctx.fillStyle = '#065f46';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('ansorkotapasuruan.or.id', W - 44, 606);
  ctx.textAlign = 'left';

  ctx.restore();
}

export async function renderKtaCardCanvas(
  member: Member,
  side: 'front' | 'back' | 'both',
  options: { origin?: string; logoSrc: string }
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  if (side === 'front') {
    canvas.width = 1050;
    canvas.height = 660;
    await renderFrontSide(ctx, 0, 0, member, options);
  } else if (side === 'back') {
    canvas.width = 1050;
    canvas.height = 660;
    await renderBackSide(ctx, 0, 0, member, options);
  } else {
    canvas.width = 1130;
    canvas.height = 1480;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('TAMPAK DEPAN — KARTU TANDA ANGGOTA DIGITAL', 40, 42);
    await renderFrontSide(ctx, 40, 60, member, options);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('TAMPAK BELAKANG — VERIFIKASI QR & DATA KADER', 40, 772);
    await renderBackSide(ctx, 40, 790, member, options);
  }

  return canvas;
}

export async function downloadKtaPng(
  member: Member,
  side: 'front' | 'back' | 'both',
  options: { origin?: string; logoSrc: string }
): Promise<void> {
  const canvas = await renderKtaCardCanvas(member, side, options);
  const safeName = member.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const suffix = side === 'front' ? 'depan' : side === 'back' ? 'belakang' : '2-sisi';
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `KTA-ANSOR-${safeName || member.id}-${suffix}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
