import test from 'node:test';
import assert from 'node:assert/strict';
import { Member } from '../types/index.ts';
import {
  MEMBER_EXPORT_HEADERS,
  MEMBER_PDF_HEADERS,
  buildMemberCsvString,
  buildMemberExportFilename,
  buildMemberExportRows,
  buildMemberPdfRows,
  formatMemberStatusLabel,
  sanitizeExportFilenameSlug,
} from './memberExport.ts';

const SAMPLE_MEMBERS: Member[] = [
  {
    id: 'm-1',
    memberNo: 'KTA-3575-0001',
    memberCategory: 'Ansor',
    fullName: 'Ahmad "Fauzi" Hakim',
    birthPlace: 'Pasuruan',
    birthDate: '1996-05-10',
    gender: 'Laki-laki',
    address: 'Jl. Panglima Sudirman',
    cityKabupaten: 'Kota Pasuruan',
    district: 'Panggungrejo',
    whatsapp: '081234567890',
    email: 'fauzi@example.com',
    education: 'S1',
    schoolCampus: 'STAI Salahuddin Pasuruan',
    roleTitle: 'Ketua PAC',
    department: 'Pimpinan Harian',
    cadreLevel: 'PKL',
    cadreHistory: 'PKD 2018, PKL 2022',
    period: '2024-2026',
    status: 'active',
    organizationId: 'pac-panggungrejo',
    organizationName: 'PAC GP ANSOR Panggungrejo',
    organizationLevel: 'PAC',
    joinedDate: '2018-01-10',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'm-2',
    memberNo: 'KTA-3575-0002',
    memberCategory: 'Ansor & Banser',
    banserNba: 'BNS-3575-1122',
    banserSatuan: 'PROVOST Banser',
    banserRank: 'Kasatkoryon',
    banserUnitLevel: 'Satkoryon (PAC)',
    banserStatus: 'Aktif Siaga',
    bloodType: 'O',
    uniformSize: 'XL',
    fullName: 'Muhammad Ridwan',
    birthPlace: 'Pasuruan',
    birthDate: '1993-09-12',
    gender: 'Laki-laki',
    address: 'Jl. Wahidin Sudirohusodo',
    cityKabupaten: 'Kota Pasuruan',
    district: 'Bangilan',
    whatsapp: '085612345678',
    email: 'ridwan@example.com',
    education: 'S1',
    schoolCampus: 'Ponpes Bayt Al-Hikmah',
    roleTitle: 'Wakil Ketua',
    department: 'Banser',
    cadreLevel: 'SUSBALAN',
    cadreHistory: 'DIKLATSAR 2019, SUSBALAN 2023',
    period: '2024-2026',
    status: 'active',
    organizationId: 'pac-bangilan',
    organizationName: 'PAC GP ANSOR Bangilan',
    organizationLevel: 'PAC',
    joinedDate: '2019-02-15',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

test('buildMemberExportRows aligns with headers and keeps Banser fields accurate', () => {
  const rows = buildMemberExportRows(SAMPLE_MEMBERS);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, MEMBER_EXPORT_HEADERS.length);
  assert.equal(rows[1].length, MEMBER_EXPORT_HEADERS.length);

  // Pure Ansor member should show '-' for Banser-only fields
  assert.equal(rows[0][0], 1);
  assert.equal(rows[0][1], 'Ansor');
  assert.equal(rows[0][3], '-'); // NBA Banser
  assert.equal(rows[0][6], '-'); // Satuan Banser
  assert.equal(rows[0][19], 'Aktif');

  // Dual-role Ansor & Banser member should keep all Banser fields
  assert.equal(rows[1][0], 2);
  assert.equal(rows[1][1], 'Ansor & Banser');
  assert.equal(rows[1][3], 'BNS-3575-1122');
  assert.equal(rows[1][6], 'PROVOST Banser');
  assert.equal(rows[1][7], 'Kasatkoryon');
  assert.equal(rows[1][8], 'Satkoryon (PAC)');
  assert.equal(rows[1][9], 'Aktif Siaga');
  assert.equal(rows[1][10], 'O');
  assert.equal(rows[1][11], 'XL');
  assert.equal(rows[1][16], 'PAC GP ANSOR Bangilan');
});

test('buildMemberPdfRows produces compact columns for landscape A4 PDF', () => {
  const pdfRows = buildMemberPdfRows(SAMPLE_MEMBERS);
  assert.equal(pdfRows.length, 2);
  assert.equal(pdfRows[0].length, MEMBER_PDF_HEADERS.length);
  assert.equal(pdfRows[1][3], 'KTA-3575-0002\nBNS-3575-1122');
  assert.equal(pdfRows[1][4], 'Wakil Ketua (PROVOST Banser)');
  assert.deepEqual(buildMemberPdfRows([]), []);
});

test('buildMemberCsvString escapes quotes safely and includes UTF-8 BOM', () => {
  const csv = buildMemberCsvString(SAMPLE_MEMBERS);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"Ahmad ""Fauzi"" Hakim"'));
  assert.ok(csv.includes('"PROVOST Banser"'));
  assert.ok(csv.includes('"PAC GP ANSOR Bangilan"'));
});

test('sanitizeExportFilenameSlug and buildMemberExportFilename produce safe names', () => {
  assert.equal(sanitizeExportFilenameSlug('PAC GP ANSOR Bugul Kidul / Timur!'), 'PAC_GP_ANSOR_Bugul_Kidul_Timur');
  assert.equal(sanitizeExportFilenameSlug(''), 'PC_GP_ANSOR_Kota_Pasuruan');
  assert.equal(
    buildMemberExportFilename('PAC GP ANSOR Bangilan', 'xlsx', '2026-12-28T10:00:00.000Z'),
    'Database_Kader_Ansor_Banser_PAC_GP_ANSOR_Bangilan_2026-12-28.xlsx'
  );
  assert.equal(
    buildMemberExportFilename('PC GP ANSOR Kota Pasuruan', 'pdf', '2026-12-28T10:00:00.000Z'),
    'Database_Kader_Ansor_Banser_PC_GP_ANSOR_Kota_Pasuruan_2026-12-28.pdf'
  );
  assert.equal(formatMemberStatusLabel('mutated'), 'Mutasi');
  assert.equal(formatMemberStatusLabel('inactive'), 'Nonaktif');
});
