import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_ORGANIZATIONS, ROOT_ORG_ID } from '../data/organizationsData.ts';
import { Letter } from '../types/index.ts';
import {
  buildValidatedLetterPayload,
  doesBroadcastTargetOrg,
  getDestinationOptionsForOrg,
  getLetterDirectionForOrg,
  isLetterReceivedByOrg,
  isLetterVisibleToOrg,
  matchOrganizationByName,
  MAX_FIRESTORE_FILE_URL_LENGTH,
  sanitizeOrgId,
} from './letterUtils.ts';

const baseLetter: Letter = {
  id: 'ltr-test-1',
  indexCode: 'J',
  letterNumber: '001/PC/XII-09/J/XII/2026',
  letterType: 'keluar',
  organizationLevel: 'PC',
  originOrgId: ROOT_ORG_ID,
  originOrgName: 'PC GP ANSOR Kota Pasuruan',
  destinationOrgId: 'all-pac-pr',
  destinationOrgName: 'Seluruh PAC & PR Se-Kota Pasuruan',
  subject: 'Undangan Rapat Koordinasi Cabang',
  issueDate: '2026-12-18',
  signerName: 'H. Muhammad Ali Musthofa',
  signerTitle: 'Ketua',
  status: 'sent',
  createdAt: '2026-12-18T00:00:00.000Z',
  updatedAt: '2026-12-18T00:00:00.000Z',
};

test('PC city-wide broadcast letter is visible to PC, PAC, and PR with perspective direction', () => {
  assert.equal(isLetterVisibleToOrg(baseLetter, ROOT_ORG_ID, INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(baseLetter, ROOT_ORG_ID, INITIAL_ORGANIZATIONS), 'keluar');

  assert.equal(isLetterVisibleToOrg(baseLetter, 'pac-panggungrejo', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(baseLetter, 'pac-panggungrejo', INITIAL_ORGANIZATIONS), 'masuk');

  assert.equal(isLetterVisibleToOrg(baseLetter, 'pr-kebonsari', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(baseLetter, 'pr-kebonsari', INITIAL_ORGANIZATIONS), 'masuk');
});

test('PR outgoing letter to PAC is keluar for PR and masuk for target PAC, isolated from other PACs', () => {
  const prToPac: Letter = {
    ...baseLetter,
    id: 'ltr-pr-pac',
    letterType: 'keluar',
    organizationLevel: 'PR',
    originOrgId: 'pr-kebonsari',
    originOrgName: 'PR GP ANSOR Kebonsari',
    destinationOrgId: 'pac-panggungrejo',
    destinationOrgName: 'PAC GP ANSOR Panggungrejo',
  };

  assert.equal(isLetterVisibleToOrg(prToPac, 'pr-kebonsari', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(prToPac, 'pr-kebonsari', INITIAL_ORGANIZATIONS), 'keluar');

  assert.equal(isLetterVisibleToOrg(prToPac, 'pac-panggungrejo', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(prToPac, 'pac-panggungrejo', INITIAL_ORGANIZATIONS), 'masuk');

  // PC sees it in oversight
  assert.equal(isLetterVisibleToOrg(prToPac, ROOT_ORG_ID, INITIAL_ORGANIZATIONS), true);

  // Unrelated PAC Bugul Kidul and PR Bakalan cannot see it
  assert.equal(isLetterVisibleToOrg(prToPac, 'pac-bugul-kidul', INITIAL_ORGANIZATIONS), false);
  assert.equal(isLetterVisibleToOrg(prToPac, 'pr-bakalan', INITIAL_ORGANIZATIONS), false);
});

test('PAC broadcast to all-pr-<pacId> reaches only its child Rantings', () => {
  const pacCircular: Letter = {
    ...baseLetter,
    id: 'ltr-pac-pr',
    letterType: 'keluar',
    organizationLevel: 'PAC',
    originOrgId: 'pac-bugul-kidul',
    originOrgName: 'PAC GP ANSOR Bugul Kidul',
    destinationOrgId: 'all-pr-pac-bugul-kidul',
    destinationOrgName: 'Seluruh PR di Kec. Bugul Kidul',
  };

  assert.equal(doesBroadcastTargetOrg(pacCircular.destinationOrgId, 'pr-bakalan', INITIAL_ORGANIZATIONS), true);
  assert.equal(doesBroadcastTargetOrg(pacCircular.destinationOrgId, 'pr-kebonsari', INITIAL_ORGANIZATIONS), false);

  assert.equal(isLetterVisibleToOrg(pacCircular, 'pac-bugul-kidul', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(pacCircular, 'pac-bugul-kidul', INITIAL_ORGANIZATIONS), 'keluar');

  assert.equal(isLetterVisibleToOrg(pacCircular, 'pr-bakalan', INITIAL_ORGANIZATIONS), true);
  assert.equal(getLetterDirectionForOrg(pacCircular, 'pr-bakalan', INITIAL_ORGANIZATIONS), 'masuk');

  assert.equal(isLetterVisibleToOrg(pacCircular, 'pr-kebonsari', INITIAL_ORGANIZATIONS), false);
});

test('PAC outgoing letter to PC appears in PC Surat Masuk', () => {
  const pacToPc: Letter = {
    ...baseLetter,
    id: 'ltr-pac-pc',
    letterType: 'keluar',
    organizationLevel: 'PAC',
    originOrgId: 'pac-gadingrejo',
    originOrgName: 'PAC GP ANSOR Gadingrejo',
    destinationOrgId: ROOT_ORG_ID,
    destinationOrgName: 'PC GP ANSOR Kota Pasuruan',
  };

  assert.equal(getLetterDirectionForOrg(pacToPc, 'pac-gadingrejo', INITIAL_ORGANIZATIONS), 'keluar');
  assert.equal(getLetterDirectionForOrg(pacToPc, ROOT_ORG_ID, INITIAL_ORGANIZATIONS), 'masuk');
});

test('isLetterReceivedByOrg tracks direct status and broadcast receivedByOrgIds', () => {
  assert.equal(isLetterReceivedByOrg(baseLetter, 'pac-panggungrejo'), false);
  const acked = { ...baseLetter, receivedByOrgIds: ['pac-panggungrejo'] };
  assert.equal(isLetterReceivedByOrg(acked, 'pac-panggungrejo'), true);
  assert.equal(isLetterReceivedByOrg(acked, 'pr-kebonsari'), false);

  const directReceived: Letter = {
    ...baseLetter,
    destinationOrgId: 'pac-purworejo',
    status: 'received',
  };
  assert.equal(isLetterReceivedByOrg(directReceived, 'pac-purworejo'), true);
});

test('matchOrganizationByName resolves PC, PAC, and PR names from OCR text safely', () => {
  const pcMatch = matchOrganizationByName('Pimpinan Cabang GP Ansor Kota Pasuruan', INITIAL_ORGANIZATIONS);
  assert.equal(pcMatch?.id, ROOT_ORG_ID);

  const pacMatch = matchOrganizationByName('PAC GP ANSOR Panggungrejo', INITIAL_ORGANIZATIONS);
  assert.equal(pacMatch?.id, 'pac-panggungrejo');

  const prMatch = matchOrganizationByName('PR GP Ansor Kebonsari', INITIAL_ORGANIZATIONS);
  assert.equal(prMatch?.id, 'pr-kebonsari');

  const externalMatch = matchOrganizationByName('Pemerintah Kota Pasuruan', INITIAL_ORGANIZATIONS);
  assert.equal(externalMatch, null);
});

test('sanitizeOrgId and buildValidatedLetterPayload keep IDs and fileUrl safe for Firestore rules', () => {
  assert.equal(sanitizeOrgId('Pemkot Pasuruan / Setda!'), 'Pemkot-Pasuruan-Setda');
  const oversizedUrl = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_FIRESTORE_FILE_URL_LENGTH + 500);
  const payload = buildValidatedLetterPayload({
    indexCode: 'j - undangan',
    letterNumber: '002/PAC/XII-09/J/XII/2026',
    letterType: 'keluar',
    organizationLevel: 'PAC',
    originOrgId: 'pac-panggungrejo',
    originOrgName: 'PAC GP ANSOR Panggungrejo',
    destinationOrgId: 'all pr pac panggungrejo',
    destinationOrgName: 'Seluruh PR Kec. Panggungrejo',
    subject: 'Rapat Kerja Anak Cabang',
    issueDate: '2026-12-18',
    signerName: 'M. Ridwan Maulana',
    signerTitle: 'Ketua',
    status: 'sent',
    fileUrl: oversizedUrl,
  });

  assert.equal(payload.indexCode, 'J - UNDANGAN');
  assert.match(payload.originOrgId, /^[a-zA-Z0-9_\-]+$/);
  assert.match(payload.destinationOrgId, /^[a-zA-Z0-9_\-]+$/);
  assert.equal(payload.fileUrl, '');
});

test('getDestinationOptionsForOrg offers kecamatan broadcast option for PAC', () => {
  const pac = INITIAL_ORGANIZATIONS.find((o) => o.id === 'pac-purworejo');
  const options = getDestinationOptionsForOrg(pac, INITIAL_ORGANIZATIONS);
  assert.ok(options.some((o) => o.id === 'all-pr-pac-purworejo'));
  assert.ok(options.some((o) => o.id === ROOT_ORG_ID));
  assert.ok(options.some((o) => o.id === 'external'));
});
