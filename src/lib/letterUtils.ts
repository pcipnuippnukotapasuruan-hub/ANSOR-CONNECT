import { Letter, LetterStatus, LetterType, Organization, OrgType } from '../types/index.ts';
import { ROOT_ORG_ID } from '../data/organizationsData.ts';
import { getVisibleOrgIds } from './orgUtils.ts';

export const BROADCAST_ALL_IDS = new Set(['all-pac-pr', 'all-units']);
export const BROADCAST_PR_PREFIX = 'all-pr-';
export const EXTERNAL_ORG_ID = 'external';
export const MAX_FIRESTORE_FILE_URL_LENGTH = 340_000;

export function sanitizeOrgId(rawId?: string | null, fallback = EXTERNAL_ORG_ID): string {
  const cleaned = (rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 128);
  return cleaned || fallback;
}

export function isBroadcastDestination(destinationOrgId?: string | null): boolean {
  if (!destinationOrgId) return false;
  return (
    BROADCAST_ALL_IDS.has(destinationOrgId) ||
    destinationOrgId.startsWith(BROADCAST_PR_PREFIX)
  );
}

export function getBroadcastParentPacId(destinationOrgId?: string | null): string | null {
  if (!destinationOrgId || !destinationOrgId.startsWith(BROADCAST_PR_PREFIX)) {
    return null;
  }
  const pacId = destinationOrgId.slice(BROADCAST_PR_PREFIX.length).trim();
  return pacId || null;
}

/**
 * Checks whether a specific organization unit (`orgId`) is a target of `destinationOrgId`
 * (either directly or via city-wide / kecamatan-wide broadcast).
 */
export function doesBroadcastTargetOrg(
  destinationOrgId: string | undefined,
  orgId: string,
  organizations: Organization[]
): boolean {
  if (!destinationOrgId || !orgId) return false;
  if (destinationOrgId === orgId) return true;

  const org = organizations.find((o) => o.id === orgId);
  if (BROADCAST_ALL_IDS.has(destinationOrgId)) {
    return orgId !== ROOT_ORG_ID;
  }

  const targetPacId = getBroadcastParentPacId(destinationOrgId);
  if (targetPacId && org) {
    return org.type === 'PR' && org.parentOrgId === targetPacId;
  }

  return false;
}

/**
 * Determines if a letter record should be visible when operating under `activeOrgId`:
 * - PC Kota Pasuruan (`pc-kota-pasuruan`): sees all letters across City Pasuruan.
 * - PAC: sees its own sent/incoming mail, child PR mail, city-wide broadcasts, and its own PR broadcasts.
 * - PR: sees its own sent/incoming mail, city-wide broadcasts, and its parent PAC's PR broadcasts.
 */
export function isLetterVisibleToOrg(
  letter: Pick<Letter, 'originOrgId' | 'destinationOrgId'>,
  activeOrgId: string,
  organizations: Organization[]
): boolean {
  const scope = getVisibleOrgIds(activeOrgId, organizations);
  if (scope === null) return true;

  if (letter.originOrgId && scope.has(letter.originOrgId)) return true;
  if (letter.destinationOrgId && scope.has(letter.destinationOrgId)) return true;

  for (const orgId of scope) {
    if (doesBroadcastTargetOrg(letter.destinationOrgId, orgId, organizations)) {
      return true;
    }
  }

  return false;
}

/**
 * Resolves the effective direction ('masuk' vs 'keluar') from the perspective of `viewerOrgId`.
 * For example, a `keluar` letter sent by PC to PAC Panggungrejo (or `all-pac-pr`)
 * appears as `keluar` in PC's inbox and `masuk` in PAC Panggungrejo's inbox.
 */
export function getLetterDirectionForOrg(
  letter: Pick<Letter, 'letterType' | 'originOrgId' | 'destinationOrgId'>,
  viewerOrgId: string,
  organizations: Organization[]
): LetterType {
  if (letter.originOrgId === viewerOrgId) {
    return letter.letterType === 'masuk' ? 'masuk' : 'keluar';
  }

  if (
    letter.destinationOrgId === viewerOrgId ||
    doesBroadcastTargetOrg(letter.destinationOrgId, viewerOrgId, organizations)
  ) {
    return 'masuk';
  }

  const scope = getVisibleOrgIds(viewerOrgId, organizations);
  if (scope !== null) {
    for (const orgId of scope) {
      if (letter.destinationOrgId === orgId || doesBroadcastTargetOrg(letter.destinationOrgId, orgId, organizations)) {
        return letter.originOrgId && scope.has(letter.originOrgId) ? letter.letterType : 'masuk';
      }
    }
    if (letter.originOrgId && scope.has(letter.originOrgId)) {
      return letter.letterType;
    }
  }

  return letter.letterType;
}

export function isLetterReceivedByOrg(
  letter: Pick<Letter, 'status' | 'destinationOrgId' | 'receivedByOrgIds'>,
  viewerOrgId: string
): boolean {
  if (Array.isArray(letter.receivedByOrgIds) && letter.receivedByOrgIds.includes(viewerOrgId)) {
    return true;
  }
  if (!isBroadcastDestination(letter.destinationOrgId) && letter.destinationOrgId === viewerOrgId) {
    return ['received', 'verified', 'dispositioned', 'processed', 'archived'].includes(letter.status);
  }
  return false;
}

export function matchOrganizationByName(
  rawName: string | undefined | null,
  organizations: Organization[]
): { id: string; name: string } | null {
  const input = (rawName || '').trim();
  if (!input) return null;

  const lower = input.toLowerCase();
  if (lower.includes('seluruh pac') || lower.includes('semua pac')) {
    return { id: 'all-pac-pr', name: 'Seluruh PAC & PR Se-Kota Pasuruan' };
  }

  const exact = organizations.find(
    (o) => o.name.toLowerCase() === lower || o.code.toLowerCase() === lower
  );
  if (exact) return { id: exact.id, name: exact.name };

  if (
    (lower.includes('pc') || lower.includes('pimpinan cabang')) &&
    lower.includes('ansor') &&
    lower.includes('pasuruan')
  ) {
    const pc = organizations.find((o) => o.id === ROOT_ORG_ID);
    if (pc) return { id: pc.id, name: pc.name };
  }

  // Strip common GP Ansor prefixes to match kecamatan/kelurahan names cleanly
  const normalizedToken = lower
    .replace(/\b(pac|pr|pc|gp|ansor|pimpinan|anak|cabang|ranting|kelurahan|kecamatan|kota|pasuruan)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalizedToken.length >= 4) {
    const isPacHint = lower.includes('pac') || lower.includes('anak cabang') || lower.includes('kec');
    const isPrHint = lower.includes('pr ') || lower.includes('ranting') || lower.includes('kel');

    const match = organizations.find((o) => {
      if (isPacHint && !isPrHint && o.type !== 'PAC') return false;
      if (isPrHint && !isPacHint && o.type !== 'PR') return false;
      const orgShort = o.name
        .toLowerCase()
        .replace(/^(pc|pac|pr)\s+gp\s+ansor\s+/i, '')
        .trim();
      return orgShort === normalizedToken || orgShort.includes(normalizedToken) || normalizedToken.includes(orgShort);
    });

    if (match) {
      return { id: match.id, name: match.name };
    }
  }

  return null;
}

export interface DestinationOption {
  id: string;
  name: string;
  group: 'Broadcast' | 'PC' | 'PAC' | 'PR' | 'Eksternal';
}

export function getDestinationOptionsForOrg(
  senderOrg: Organization | undefined,
  organizations: Organization[]
): DestinationOption[] {
  const options: DestinationOption[] = [];

  if (!senderOrg || senderOrg.type === 'PC') {
    options.push({
      id: 'all-pac-pr',
      name: 'Seluruh PAC & PR Se-Kota Pasuruan',
      group: 'Broadcast',
    });
  } else if (senderOrg.type === 'PAC') {
    options.push({
      id: `${BROADCAST_PR_PREFIX}${senderOrg.id}`,
      name: `Seluruh PR di Kec. ${senderOrg.region}`,
      group: 'Broadcast',
    });
    options.push({
      id: 'all-pac-pr',
      name: 'Seluruh PAC & PR Se-Kota Pasuruan',
      group: 'Broadcast',
    });
  }

  const pc = organizations.find((o) => o.id === ROOT_ORG_ID || o.type === 'PC');
  if (pc && pc.id !== senderOrg?.id) {
    options.push({ id: pc.id, name: pc.name, group: 'PC' });
  }

  organizations
    .filter((o) => o.type === 'PAC' && o.id !== senderOrg?.id)
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((o) => options.push({ id: o.id, name: o.name, group: 'PAC' }));

  organizations
    .filter((o) => o.type === 'PR' && o.id !== senderOrg?.id)
    .sort((a, b) => a.region.localeCompare(b.region) || a.name.localeCompare(b.name))
    .forEach((o) =>
      options.push({
        id: o.id,
        name: `${o.name} (Kec. ${o.region})`,
        group: 'PR',
      })
    );

  options.push({
    id: EXTERNAL_ORG_ID,
    name: 'Pihak Eksternal / Instansi Luar',
    group: 'Eksternal',
  });

  return options;
}

export function buildValidatedLetterPayload(
  form: {
    indexCode: string;
    letterNumber: string;
    letterType: LetterType;
    organizationLevel: OrgType;
    originOrgId: string;
    originOrgName: string;
    destinationOrgId: string;
    destinationOrgName: string;
    subject: string;
    activityName?: string;
    issueDate: string;
    activityDate?: string;
    activityTime?: string;
    activityLocation?: string;
    personInCharge?: string;
    signerName: string;
    signerTitle: string;
    attachments?: string;
    notes?: string;
    status: LetterStatus;
    summary?: string;
    confidenceScore?: number;
    extractedByAi?: boolean;
    needsVerificationFields?: string[];
    fileUrl?: string;
    receivedByOrgIds?: string[];
  }
): Omit<Letter, 'id' | 'createdAt' | 'updatedAt'> {
  const safeFileUrl =
    form.fileUrl && form.fileUrl.length <= MAX_FIRESTORE_FILE_URL_LENGTH ? form.fileUrl : '';

  const safeOriginId = sanitizeOrgId(form.originOrgId, EXTERNAL_ORG_ID);
  const safeDestinationId = sanitizeOrgId(form.destinationOrgId, ROOT_ORG_ID);

  return {
    indexCode: (form.indexCode || 'A').trim().toUpperCase().slice(0, 16),
    letterNumber: (form.letterNumber || '').trim().slice(0, 120),
    letterType: form.letterType === 'masuk' ? 'masuk' : 'keluar',
    organizationLevel: form.organizationLevel || 'PC',
    originOrgId: safeOriginId,
    originOrgName: (form.originOrgName || 'Pengirim Surat').trim().slice(0, 200),
    destinationOrgId: safeDestinationId,
    destinationOrgName: (form.destinationOrgName || 'Penerima Surat').trim().slice(0, 200),
    subject: (form.subject || '').trim().slice(0, 300),
    activityName: (form.activityName || '').trim().slice(0, 240),
    issueDate: (form.issueDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 40),
    activityDate: (form.activityDate || '').trim().slice(0, 40),
    activityTime: (form.activityTime || '').trim().slice(0, 80),
    activityLocation: (form.activityLocation || '').trim().slice(0, 300),
    personInCharge: (form.personInCharge || '').trim().slice(0, 160),
    signerName: (form.signerName || '').trim().slice(0, 160),
    signerTitle: (form.signerTitle || '').trim().slice(0, 160),
    attachments: (form.attachments || '1 Berkas').trim().slice(0, 500),
    fileUrl: safeFileUrl,
    notes: (form.notes || '').trim().slice(0, 2000),
    status: form.status || (form.letterType === 'masuk' ? 'received' : 'sent'),
    confidenceScore:
      typeof form.confidenceScore === 'number' && Number.isFinite(form.confidenceScore)
        ? Math.max(0, Math.min(1, form.confidenceScore))
        : 1.0,
    extractedByAi: Boolean(form.extractedByAi),
    needsVerificationFields: Array.isArray(form.needsVerificationFields)
      ? form.needsVerificationFields.slice(0, 20).map((s) => String(s).slice(0, 100))
      : [],
    summary: (form.summary || '').trim().slice(0, 2000),
    receivedByOrgIds: Array.isArray(form.receivedByOrgIds)
      ? Array.from(new Set(form.receivedByOrgIds.map((id) => sanitizeOrgId(id)).filter(Boolean))).slice(0, 50)
      : [],
  };
}
