import { Member, MemberCategory, Organization, OrgType, UserRole } from '../types/index.ts';

export interface HierarchyStats {
  totalOrganizations: number;
  pcCount: number;
  pacCount: number;
  prCount: number;
  kecamatanBreakdown: Array<{
    kecamatan: string;
    pacId: string | null;
    prCount: number;
    totalMembers: number;
    totalPrograms: number;
  }>;
}

/**
 * Normalizes legacy IPNU role strings (if read from older Firestore docs) into GP Ansor roles.
 */
export function normalizeUserRole(rawRole?: string | null): UserRole {
  switch (rawRole) {
    case 'SUPER_ADMIN':
    case 'SUPER_ADMIN_PW':
      return 'SUPER_ADMIN';
    case 'ADMIN_PC':
    case 'ADMIN_PW':
      return 'ADMIN_PC';
    case 'PENGURUS_PC':
    case 'PENGURUS_PW':
      return 'PENGURUS_PC';
    case 'ADMIN_PAC':
      return 'ADMIN_PAC';
    case 'PENGURUS_PAC':
      return 'PENGURUS_PAC';
    case 'ADMIN_PR':
      return 'ADMIN_PR';
    case 'PENGURUS_PR':
      return 'PENGURUS_PR';
    case 'ALUMNI':
      return 'ALUMNI';
    case 'VIEWER':
      return 'VIEWER';
    case 'GUEST':
    default:
      return 'GUEST';
  }
}

export function formatRoleLabel(role?: UserRole | string | null): string {
  switch (normalizeUserRole(role)) {
    case 'SUPER_ADMIN':
      return 'Super Admin PC';
    case 'ADMIN_PC':
      return 'Admin PC Kota Pasuruan';
    case 'PENGURUS_PC':
      return 'Pengurus PC';
    case 'ADMIN_PAC':
      return 'Admin PAC (Kecamatan)';
    case 'PENGURUS_PAC':
      return 'Pengurus PAC';
    case 'ADMIN_PR':
      return 'Admin Ranting (Kelurahan)';
    case 'PENGURUS_PR':
      return 'Pengurus Ranting';
    case 'ALUMNI':
      return 'Alumni GP Ansor';
    case 'VIEWER':
      return 'Viewer';
    case 'GUEST':
    default:
      return 'Menunggu Verifikasi';
  }
}

export function formatOrgLevelLabel(level: OrgType): string {
  switch (level) {
    case 'PC':
      return 'PC (Kota Pasuruan)';
    case 'PAC':
      return 'PAC (Kecamatan)';
    case 'PR':
      return 'PR (Kelurahan)';
  }
}

/**
 * Resolves the owning PAC for a PR organization.
 * Strictly honors `pr.parentOrgId` when it matches an existing PAC (matching Firestore rules),
 * falling back to matching `region` only when `parentOrgId` is missing or invalid.
 */
export function resolvePrParentPac(
  pr: Pick<Organization, 'type' | 'parentOrgId' | 'region'>,
  organizations: Organization[]
): Organization | null {
  if (pr.type !== 'PR') return null;
  const pacOrgs = organizations.filter((o) => o.type === 'PAC');
  if (pr.parentOrgId) {
    const byId = pacOrgs.find((p) => p.id === pr.parentOrgId);
    if (byId) return byId;
  }
  const normalizedRegion = (pr.region || '').trim().toLowerCase();
  if (normalizedRegion) {
    const byRegion = pacOrgs.find((p) => p.region.trim().toLowerCase() === normalizedRegion);
    if (byRegion) return byRegion;
  }
  return null;
}

/**
 * Returns all PR organizations currently assigned under the given PAC.
 */
export function getPrsForPac(
  pacId: string,
  organizations: Organization[]
): Organization[] {
  return organizations
    .filter((org) => org.type === 'PR' && resolvePrParentPac(org, organizations)?.id === pacId)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/**
 * Builds the canonical patch fields when moving a PR under a target PAC.
 * Updates parentOrgId, region, and the Kec. clause inside cityKabupaten.
 */
export function buildReassignedPrPatch(
  pr: Organization,
  targetPac: Organization
): Pick<Organization, 'parentOrgId' | 'region' | 'cityKabupaten' | 'updatedAt'> {
  const cleanRegion = targetPac.region.trim();
  const baseCity = pr.cityKabupaten || '';
  let nextCityKabupaten = baseCity;
  if (/Kec\.\s*[^,]+/i.test(baseCity)) {
    nextCityKabupaten = baseCity.replace(/Kec\.\s*[^,]+/i, `Kec. ${cleanRegion}`);
  } else {
    const kelLabel = pr.name.replace(/^PR\s+(GP\s+ANSOR\s+)?/i, '').trim();
    nextCityKabupaten = kelLabel
      ? `Kel. ${kelLabel}, Kec. ${cleanRegion}, Kota Pasuruan`
      : `Kec. ${cleanRegion}, Kota Pasuruan`;
  }
  return {
    parentOrgId: targetPac.id,
    region: cleanRegion,
    cityKabupaten: nextCityKabupaten,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns the set of organization IDs visible when operating under `activeOrgId`.
 * - PC Kota Pasuruan (`pc-kota-pasuruan`): sees all organizations (null = unrestricted).
 * - PAC (`pac-*`): sees itself AND all child PR units resolved to this PAC.
 * - PR (`pr-*`): sees strictly itself.
 */
export function getVisibleOrgIds(
  activeOrgId: string,
  organizations: Organization[]
): Set<string> | null {
  const activeOrg = organizations.find((o) => o.id === activeOrgId);
  if (!activeOrg || activeOrg.type === 'PC' || activeOrgId === 'pc-kota-pasuruan') {
    return null; // Full Kota Pasuruan visibility
  }

  const allowed = new Set<string>([activeOrg.id]);
  if (activeOrg.type === 'PAC') {
    organizations.forEach((org) => {
      if (org.type === 'PR' && resolvePrParentPac(org, organizations)?.id === activeOrg.id) {
        allowed.add(org.id);
      }
    });
  }
  return allowed;
}

export function isRecordInOrgScope(
  recordOrgId: string | undefined,
  activeOrgId: string,
  organizations: Organization[],
  secondaryOrgId?: string
): boolean {
  const scope = getVisibleOrgIds(activeOrgId, organizations);
  if (scope === null) return true;
  if (recordOrgId && scope.has(recordOrgId)) return true;
  if (secondaryOrgId && scope.has(secondaryOrgId)) return true;
  return false;
}

export function filterOrganizationsByScope(
  organizations: Organization[],
  options: {
    search?: string;
    kecamatanFilter?: string;
    levelFilter?: 'ALL' | 'PAC' | 'PR';
    includeRootPc?: boolean;
  }
): Organization[] {
  const search = (options.search || '').trim().toLowerCase();
  const kecamatanFilter = options.kecamatanFilter || 'ALL';
  const levelFilter = options.levelFilter || 'ALL';
  const includeRootPc = options.includeRootPc ?? false;

  return organizations.filter((org) => {
    if (!includeRootPc && org.type === 'PC') return false;
    if (levelFilter !== 'ALL' && org.type !== levelFilter) return false;
    if (kecamatanFilter !== 'ALL' && org.region.toLowerCase() !== kecamatanFilter.toLowerCase()) {
      return false;
    }
    if (search) {
      const hay = `${org.name} ${org.code} ${org.region} ${org.cityKabupaten} ${org.chairman}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

export function getOrganizationHierarchyStats(organizations: Organization[]): HierarchyStats {
  const pcOrgs = organizations.filter((o) => o.type === 'PC');
  const pacOrgs = organizations.filter((o) => o.type === 'PAC');
  const prOrgs = organizations.filter((o) => o.type === 'PR');

  const kecamatanNames = Array.from(
    new Set(pacOrgs.map((p) => p.region).concat(prOrgs.map((r) => r.region)))
  ).sort();

  const kecamatanBreakdown = kecamatanNames.map((kecamatan) => {
    const pac = pacOrgs.find((p) => p.region === kecamatan) || null;
    const prs = pac
      ? getPrsForPac(pac.id, organizations)
      : prOrgs.filter((r) => r.region === kecamatan && !resolvePrParentPac(r, organizations));
    return {
      kecamatan,
      pacId: pac?.id || null,
      prCount: prs.length,
      totalMembers: prs.reduce((sum, r) => sum + (r.memberCount || 0), 0),
      totalPrograms: (pac?.programCount || 0) + prs.reduce((sum, r) => sum + (r.programCount || 0), 0),
    };
  });

  return {
    totalOrganizations: organizations.length,
    pcCount: pcOrgs.length,
    pacCount: pacOrgs.length,
    prCount: prOrgs.length,
    kecamatanBreakdown,
  };
}

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/**
 * Generates standard GP Ansor letter number: e.g. 042/PC/XII-09/SR-A/X/2026
 */
export function generateAnsorLetterNumber(params: {
  sequenceNumber: number;
  level: OrgType;
  indexCode: string;
  dateISO?: string;
}): string {
  const seq = String(Math.max(1, params.sequenceNumber)).padStart(3, '0');
  const levelCode = params.level || 'PC';
  const index = (params.indexCode || 'A').trim().toUpperCase().slice(0, 4);
  const date = params.dateISO ? new Date(params.dateISO) : new Date();
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const romanMonth = ROMAN_MONTHS[validDate.getMonth()] || 'I';
  const year = validDate.getFullYear();
  return `${seq}/${levelCode}/XII-09/${index}/${romanMonth}/${year}`;
}

const BANSER_CADRE_LEVELS = new Set(['DIKLATSAR', 'SUSBALAN', 'SUSPELAT']);

/**
 * Determines whether a member record belongs to Banser (explicitly or inferred from Banser attributes/cadreLevel).
 */
export function isBanserMember(
  member: Partial<
    Pick<
      Member,
      'memberCategory' | 'cadreLevel' | 'department' | 'roleTitle' | 'banserNba' | 'banserSatuan'
    >
  >
): boolean {
  if (member.memberCategory === 'Banser' || member.memberCategory === 'Ansor & Banser') {
    return true;
  }
  if (member.memberCategory === 'Ansor') {
    return false;
  }
  if (member.banserNba || member.banserSatuan) return true;
  if (member.cadreLevel && BANSER_CADRE_LEVELS.has(member.cadreLevel)) return true;
  const text = `${member.department || ''} ${member.roleTitle || ''}`.toLowerCase();
  return (
    text.includes('banser') ||
    text.includes('bagana') ||
    text.includes('satkorcab') ||
    text.includes('satkoryon') ||
    text.includes('satkorkel')
  );
}

/**
 * Resolves the effective display category ('Ansor' | 'Banser' | 'Ansor & Banser') with safe backward compatibility.
 */
export function getEffectiveMemberCategory(
  member: Partial<
    Pick<
      Member,
      'memberCategory' | 'cadreLevel' | 'department' | 'roleTitle' | 'banserNba' | 'banserSatuan'
    >
  >
): MemberCategory {
  if (member.memberCategory) return member.memberCategory;
  return isBanserMember(member) ? 'Banser' : 'Ansor';
}

export interface MemberFilterCriteria {
  activeOrgId: string;
  organizations: Organization[];
  isPcAdmin: boolean;
  rootOrgId: string;
  filterUnit?: string;
  filterCategory?: 'ALL' | 'Ansor' | 'Banser';
  filterBanserSatuan?: string;
  filterCadre?: string;
  filterStatus?: string;
  searchTerm?: string;
}

export function filterMembersByCriteria(
  members: Member[],
  criteria: MemberFilterCriteria
): Member[] {
  const {
    activeOrgId,
    organizations,
    isPcAdmin,
    rootOrgId,
    filterUnit = 'all',
    filterCategory = 'ALL',
    filterBanserSatuan = 'all',
    filterCadre = 'all',
    filterStatus = 'all',
    searchTerm = '',
  } = criteria;

  const term = searchTerm.trim().toLowerCase();

  return members.filter((m) => {
    if (!isRecordInOrgScope(m.organizationId, activeOrgId, organizations)) return false;
    if (isPcAdmin && activeOrgId === rootOrgId && filterUnit !== 'all' && m.organizationId !== filterUnit) {
      return false;
    }

    const cat = getEffectiveMemberCategory(m);
    const hasBanser = isBanserMember(m);

    if (filterCategory === 'Ansor' && cat === 'Banser') {
      return false;
    }
    if (filterCategory === 'Banser' && !hasBanser) {
      return false;
    }

    if (filterBanserSatuan !== 'all') {
      if (!hasBanser || m.banserSatuan !== filterBanserSatuan) return false;
    }

    if (filterCadre !== 'all' && m.cadreLevel !== filterCadre) return false;
    if (filterStatus !== 'all' && m.status !== filterStatus) return false;

    if (term) {
      const hay = [
        m.fullName,
        m.memberNo,
        m.banserNba,
        m.banserSatuan,
        m.banserRank,
        m.schoolCampus,
        m.roleTitle,
        m.organizationName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }

    return true;
  });
}

export function computeMemberSummaryStats(scopedMembers: Member[]) {
  let ansorOnlyCount = 0;
  let banserCount = 0;
  let banserReadyCount = 0;

  for (const m of scopedMembers) {
    const cat = getEffectiveMemberCategory(m);
    const hasBanser = isBanserMember(m);
    if (cat === 'Ansor' || cat === 'Ansor & Banser') {
      ansorOnlyCount += 1;
    }
    if (hasBanser) {
      banserCount += 1;
      if (m.status === 'active' && (m.banserStatus === 'Aktif Siaga' || !m.banserStatus)) {
        banserReadyCount += 1;
      }
    }
  }

  return {
    total: scopedMembers.length,
    ansorCount: ansorOnlyCount,
    banserCount,
    banserReadyCount,
  };
}

/**
 * Computes exact live member counts keyed by organizationId from Firestore members.
 * Never falls back to static/preset organization counters.
 */
export function countMembersByOrganization(members: Member[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const member of members) {
    if (!member.organizationId) continue;
    counts[member.organizationId] = (counts[member.organizationId] || 0) + 1;
  }
  return counts;
}

