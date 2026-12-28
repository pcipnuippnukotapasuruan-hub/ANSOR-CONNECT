import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ORGANIZATIONS,
  DEFAULT_WILAYAH_LIST,
  KOTA_PASURUAN_KELURAHAN,
  ROOT_ORG_ID,
} from '../data/organizationsData';
import {
  SEED_MEMBERS,
  SEED_ALUMNI,
  SEED_PROGRAMS,
  SEED_LETTERS,
  SEED_TALENTS,
  SEED_NEWS,
} from '../data/seedData';
import {
  normalizeUserRole,
  formatRoleLabel,
  formatOrgLevelLabel,
  getVisibleOrgIds,
  isRecordInOrgScope,
  filterOrganizationsByScope,
  getOrganizationHierarchyStats,
  generateAnsorLetterNumber,
  isBanserMember,
  getEffectiveMemberCategory,
  filterMembersByCriteria,
  computeMemberSummaryStats,
  countMembersByOrganization,
} from './orgUtils';
import { ROOT_ORG_ID as PASURUAN_ROOT } from '../data/organizationsData';

test('Kota Pasuruan organization hierarchy has exactly 1 PC, 5 PAC, and 34 PR Kelurahan', () => {
  const stats = getOrganizationHierarchyStats(INITIAL_ORGANIZATIONS);
  assert.equal(stats.pcCount, 1);
  assert.equal(stats.pacCount, 5);
  assert.equal(stats.prCount, 34);
  assert.equal(stats.totalOrganizations, 40);
  assert.equal(DEFAULT_WILAYAH_LIST.length, 5);
  assert.equal(KOTA_PASURUAN_KELURAHAN.length, 34);

  const byKec = Object.fromEntries(stats.kecamatanBreakdown.map((b) => [b.kecamatan, b.prCount]));
  assert.deepEqual(byKec, {
    Bangilan: 0,
    'Bugul Kidul': 6,
    Gadingrejo: 8,
    Panggungrejo: 13,
    Purworejo: 7,
  });

  const pacNames = INITIAL_ORGANIZATIONS.filter((o) => o.type === 'PAC').map((o) => o.name);
  assert.deepEqual(pacNames, [
    'PAC GP ANSOR Panggungrejo',
    'PAC GP ANSOR Gadingrejo',
    'PAC GP ANSOR Purworejo',
    'PAC GP ANSOR Bugul Kidul',
    'PAC GP ANSOR Bangilan',
  ]);
});

test('getVisibleOrgIds and isRecordInOrgScope enforce PC -> PAC -> PR isolation', () => {
  assert.equal(getVisibleOrgIds(ROOT_ORG_ID, INITIAL_ORGANIZATIONS), null);
  assert.equal(isRecordInOrgScope('pr-bakalan', ROOT_ORG_ID, INITIAL_ORGANIZATIONS), true);

  const pacBugulScope = getVisibleOrgIds('pac-bugul-kidul', INITIAL_ORGANIZATIONS);
  assert.ok(pacBugulScope instanceof Set);
  assert.equal(pacBugulScope.has('pac-bugul-kidul'), true);
  assert.equal(pacBugulScope.has('pr-bakalan'), true);
  assert.equal(pacBugulScope.has('pr-tapaan'), true);
  assert.equal(pacBugulScope.has('pr-kebonsari'), false);
  assert.equal(pacBugulScope.size, 7); // 1 PAC + 6 PR

  assert.equal(isRecordInOrgScope('pr-bakalan', 'pac-bugul-kidul', INITIAL_ORGANIZATIONS), true);
  assert.equal(isRecordInOrgScope('pr-kebonsari', 'pac-bugul-kidul', INITIAL_ORGANIZATIONS), false);
  assert.equal(
    isRecordInOrgScope('pc-kota-pasuruan', 'pac-bugul-kidul', INITIAL_ORGANIZATIONS, 'pr-bakalan'),
    true
  );

  const prBakalanScope = getVisibleOrgIds('pr-bakalan', INITIAL_ORGANIZATIONS);
  assert.ok(prBakalanScope instanceof Set);
  assert.equal(prBakalanScope.size, 1);
  assert.equal(prBakalanScope.has('pr-bakalan'), true);
  assert.equal(prBakalanScope.has('pr-blandongan'), false);
});

test('Role normalization and formatting convert legacy and GP Ansor roles accurately', () => {
  assert.equal(normalizeUserRole('SUPER_ADMIN_PW'), 'SUPER_ADMIN');
  assert.equal(normalizeUserRole('ADMIN_PW'), 'ADMIN_PC');
  assert.equal(normalizeUserRole('PENGURUS_PW'), 'PENGURUS_PC');
  assert.equal(normalizeUserRole('ADMIN_PAC'), 'ADMIN_PAC');
  assert.equal(normalizeUserRole('ADMIN_PR'), 'ADMIN_PR');
  assert.equal(normalizeUserRole(undefined), 'GUEST');

  assert.equal(formatRoleLabel('ADMIN_PC'), 'Admin PC Kota Pasuruan');
  assert.equal(formatRoleLabel('ADMIN_PAC'), 'Admin PAC (Kecamatan)');
  assert.equal(formatRoleLabel('ADMIN_PR'), 'Admin Ranting (Kelurahan)');

  assert.equal(formatOrgLevelLabel('PC'), 'PC (Kota Pasuruan)');
  assert.equal(formatOrgLevelLabel('PAC'), 'PAC (Kecamatan)');
  assert.equal(formatOrgLevelLabel('PR'), 'PR (Kelurahan)');
});

test('filterOrganizationsByScope filters by kecamatan, level, and query', () => {
  const panggungrejoPrs = filterOrganizationsByScope(INITIAL_ORGANIZATIONS, {
    kecamatanFilter: 'Panggungrejo',
    levelFilter: 'PR',
  });
  assert.equal(panggungrejoPrs.length, 13);

  const searched = filterOrganizationsByScope(INITIAL_ORGANIZATIONS, {
    search: 'kebonsari',
    includeRootPc: true,
  });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'pr-kebonsari');
});

test('generateAnsorLetterNumber formats sequence, level, index, roman month, and year', () => {
  const num = generateAnsorLetterNumber({
    sequenceNumber: 7,
    level: 'PAC',
    indexCode: 'b',
    dateISO: '2026-10-15T00:00:00.000Z',
  });
  assert.equal(num, '007/PAC/XII-09/B/X/2026');
});

test('Seed datasets reference valid Kota Pasuruan organization IDs and contain no external Unsplash URLs', () => {
  const validIds = new Set(INITIAL_ORGANIZATIONS.map((o) => o.id));
  for (const m of SEED_MEMBERS) {
    assert.ok(validIds.has(m.organizationId), `Invalid member org: ${m.organizationId}`);
    assert.ok(!(m.photoUrl || '').includes('unsplash.com'), `Unexpected external URL on member ${m.id}`);
  }
  for (const a of SEED_ALUMNI) assert.ok(validIds.has(a.organizationId), `Invalid alumni org: ${a.organizationId}`);
  for (const p of SEED_PROGRAMS) assert.ok(validIds.has(p.organizationId), `Invalid program org: ${p.organizationId}`);
  for (const l of SEED_LETTERS) {
    assert.ok(validIds.has(l.originOrgId), `Invalid letter origin: ${l.originOrgId}`);
    assert.ok(validIds.has(l.destinationOrgId), `Invalid letter dest: ${l.destinationOrgId}`);
  }
  for (const t of SEED_TALENTS) assert.ok(validIds.has(t.organizationId), `Invalid talent org: ${t.organizationId}`);
  for (const n of SEED_NEWS) {
    assert.ok(validIds.has(n.authorOrgId), `Invalid news org: ${n.authorOrgId}`);
    assert.ok(!(n.featuredImageUrl || '').includes('unsplash.com'), `Unexpected external URL on news ${n.id}`);
  }
});

test('Banser classification, filtering, and summary metrics handle Ansor, Banser, and dual-role members', () => {
  assert.equal(isBanserMember({ memberCategory: 'Ansor', cadreLevel: 'PKD' }), false);
  assert.equal(isBanserMember({ memberCategory: 'Banser', cadreLevel: 'DIKLATSAR' }), true);
  assert.equal(isBanserMember({ memberCategory: 'Ansor & Banser', cadreLevel: 'PKL' }), true);
  assert.equal(isBanserMember({ cadreLevel: 'SUSBALAN' }), true);
  assert.equal(getEffectiveMemberCategory({ cadreLevel: 'DIKLATSAR' }), 'Banser');
  assert.equal(getEffectiveMemberCategory({ cadreLevel: 'PKD' }), 'Ansor');

  const stats = computeMemberSummaryStats(SEED_MEMBERS);
  assert.equal(stats.total, SEED_MEMBERS.length);
  assert.ok(stats.banserCount >= 4, 'Expected at least 4 Banser members in seed data');
  assert.ok(stats.ansorCount >= 4, 'Expected at least 4 Ansor members in seed data');
  assert.ok(stats.banserReadyCount >= 3);

  const banserOnlyFiltered = filterMembersByCriteria(SEED_MEMBERS, {
    activeOrgId: PASURUAN_ROOT,
    organizations: INITIAL_ORGANIZATIONS,
    isPcAdmin: true,
    rootOrgId: PASURUAN_ROOT,
    filterCategory: 'Banser',
  });
  assert.equal(banserOnlyFiltered.length, stats.banserCount);
  for (const m of banserOnlyFiltered) {
    assert.equal(isBanserMember(m), true);
  }

  const provostFiltered = filterMembersByCriteria(SEED_MEMBERS, {
    activeOrgId: PASURUAN_ROOT,
    organizations: INITIAL_ORGANIZATIONS,
    isPcAdmin: true,
    rootOrgId: PASURUAN_ROOT,
    filterCategory: 'Banser',
    filterBanserSatuan: 'PROVOST Banser',
  });
  assert.ok(provostFiltered.some((m) => m.banserSatuan === 'PROVOST Banser'));

  const ansorTabFiltered = filterMembersByCriteria(SEED_MEMBERS, {
    activeOrgId: PASURUAN_ROOT,
    organizations: INITIAL_ORGANIZATIONS,
    isPcAdmin: true,
    rootOrgId: PASURUAN_ROOT,
    filterCategory: 'Ansor',
  });
  assert.equal(ansorTabFiltered.length, stats.ansorCount);
});

test('INITIAL_ORGANIZATIONS has zero preset counters and countMembersByOrganization returns strictly live counts', () => {
  for (const org of INITIAL_ORGANIZATIONS) {
    assert.equal(org.memberCount, 0, `Expected memberCount 0 on ${org.id}`);
    assert.equal(org.alumniCount, 0, `Expected alumniCount 0 on ${org.id}`);
    assert.equal(org.programCount, 0, `Expected programCount 0 on ${org.id}`);
  }

  const emptyCounts = countMembersByOrganization([]);
  assert.deepEqual(emptyCounts, {});
  assert.equal(emptyCounts['pac-panggungrejo'] || 0, 0);
  assert.equal(emptyCounts['pr-bangilan'] || 0, 0);

  const emptyStats = computeMemberSummaryStats([]);
  assert.deepEqual(emptyStats, {
    total: 0,
    ansorCount: 0,
    banserCount: 0,
    banserReadyCount: 0,
  });

  const liveCounts = countMembersByOrganization(SEED_MEMBERS);
  const totalLive = Object.values(liveCounts).reduce((sum, n) => sum + n, 0);
  assert.equal(totalLive, SEED_MEMBERS.length);
});

test('Reassigning a PR to PAC Bangilan strictly updates parent ownership, visibility scope, and stats', async () => {
  const { resolvePrParentPac, getPrsForPac, buildReassignedPrPatch } = await import('./orgUtils');

  const prBangilan = INITIAL_ORGANIZATIONS.find((o) => o.id === 'pr-bangilan');
  const pacBangilan = INITIAL_ORGANIZATIONS.find((o) => o.id === 'pac-bangilan');
  assert.ok(prBangilan);
  assert.ok(pacBangilan);

  // Initially PR Bangilan sits under PAC Panggungrejo
  assert.equal(resolvePrParentPac(prBangilan, INITIAL_ORGANIZATIONS)?.id, 'pac-panggungrejo');
  assert.equal(getPrsForPac('pac-bangilan', INITIAL_ORGANIZATIONS).length, 0);

  // Even if region alone is edited to Bangilan while parentOrgId is still Panggungrejo,
  // parentOrgId remains canonical (matching Firestore security rules).
  const mismatchedOrgs = INITIAL_ORGANIZATIONS.map((o) =>
    o.id === 'pr-bangilan' ? { ...o, region: 'Bangilan' } : o
  );
  const mismatchedPr = mismatchedOrgs.find((o) => o.id === 'pr-bangilan')!;
  assert.equal(resolvePrParentPac(mismatchedPr, mismatchedOrgs)?.id, 'pac-panggungrejo');
  assert.equal(getVisibleOrgIds('pac-bangilan', mismatchedOrgs)?.has('pr-bangilan'), false);

  // After canonical reassignment via buildReassignedPrPatch:
  const patch = buildReassignedPrPatch(prBangilan, pacBangilan);
  assert.equal(patch.parentOrgId, 'pac-bangilan');
  assert.equal(patch.region, 'Bangilan');
  assert.equal(patch.cityKabupaten, 'Kel. Bangilan, Kec. Bangilan, Kota Pasuruan');

  const reassignedOrgs = INITIAL_ORGANIZATIONS.map((o) =>
    o.id === 'pr-bangilan' ? { ...o, ...patch } : o
  );
  assert.equal(getPrsForPac('pac-bangilan', reassignedOrgs).length, 1);
  assert.equal(getPrsForPac('pac-panggungrejo', reassignedOrgs).length, 12);
  assert.equal(getVisibleOrgIds('pac-bangilan', reassignedOrgs)?.has('pr-bangilan'), true);
  assert.equal(getVisibleOrgIds('pac-panggungrejo', reassignedOrgs)?.has('pr-bangilan'), false);

  const statsAfter = getOrganizationHierarchyStats(reassignedOrgs);
  const byKecAfter = Object.fromEntries(statsAfter.kecamatanBreakdown.map((b) => [b.kecamatan, b.prCount]));
  assert.equal(byKecAfter['Bangilan'], 1);
  assert.equal(byKecAfter['Panggungrejo'], 12);
});

