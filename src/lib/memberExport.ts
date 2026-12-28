import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Member } from '../types/index.ts';
import { computeMemberSummaryStats, getEffectiveMemberCategory, isBanserMember } from './orgUtils.ts';

export const MEMBER_EXPORT_HEADERS = [
  'No',
  'Kategori',
  'No. KTA Ansor',
  'NBA Banser',
  'Nama Lengkap',
  'JK',
  'Satuan Banser',
  'Jabatan Komando',
  'Tingkatan Satuan',
  'Status Siaga',
  'Gol. Darah',
  'Ukuran Seragam',
  'Jabatan',
  'Jenjang Kaderisasi',
  'Pendidikan',
  'Asal Kampus / Pesantren',
  'Unit Pimpinan',
  'WhatsApp',
  'Email',
  'Status',
] as const;

export const MEMBER_PDF_HEADERS = [
  'No',
  'Nama Lengkap',
  'Kategori',
  'No. KTA / NBA',
  'Jabatan / Satuan',
  'Kaderisasi',
  'Unit Pimpinan',
  'WhatsApp',
  'Status',
] as const;

export function formatMemberStatusLabel(status?: Member['status'] | string): string {
  switch (status) {
    case 'active':
      return 'Aktif';
    case 'mutated':
      return 'Mutasi';
    case 'alumni':
      return 'Alumni';
    case 'inactive':
      return 'Nonaktif';
    default:
      return status || '-';
  }
}

export function sanitizeExportFilenameSlug(input: string): string {
  const cleaned = (input || 'PC_GP_ANSOR_Kota_Pasuruan')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'Kota_Pasuruan';
}

export function buildMemberExportFilename(
  scopeLabel: string,
  ext: 'xlsx' | 'pdf' | 'csv',
  dateISO?: string
): string {
  const datePart = (dateISO || new Date().toISOString()).slice(0, 10);
  const slug = sanitizeExportFilenameSlug(scopeLabel);
  return `Database_Kader_Ansor_Banser_${slug}_${datePart}.${ext}`;
}

export function buildMemberExportRows(members: Member[]): Array<Array<string | number>> {
  return members.map((m, idx) => {
    const category = getEffectiveMemberCategory(m);
    const hasBanser = isBanserMember(m);
    return [
      idx + 1,
      category,
      m.memberNo || '-',
      hasBanser ? m.banserNba || '-' : '-',
      m.fullName || '-',
      m.gender || '-',
      hasBanser ? m.banserSatuan || '-' : '-',
      hasBanser ? m.banserRank || '-' : '-',
      hasBanser ? m.banserUnitLevel || '-' : '-',
      hasBanser ? m.banserStatus || 'Aktif Siaga' : '-',
      m.bloodType || '-',
      m.uniformSize || '-',
      m.roleTitle || '-',
      m.cadreLevel || '-',
      m.education || '-',
      m.schoolCampus || '-',
      m.organizationName || '-',
      m.whatsapp || '-',
      m.email || '-',
      formatMemberStatusLabel(m.status),
    ];
  });
}

export function buildMemberPdfRows(members: Member[]): Array<Array<string | number>> {
  return members.map((m, idx) => {
    const category = getEffectiveMemberCategory(m);
    const hasBanser = isBanserMember(m);
    const idParts = [m.memberNo, hasBanser ? m.banserNba : ''].filter(Boolean);
    const roleParts = [
      m.roleTitle || '',
      hasBanser && m.banserSatuan ? `(${m.banserSatuan})` : '',
    ].filter(Boolean);

    return [
      idx + 1,
      m.fullName || '-',
      category,
      idParts.length > 0 ? idParts.join('\n') : '-',
      roleParts.length > 0 ? roleParts.join(' ') : '-',
      m.cadreLevel || '-',
      m.organizationName || '-',
      m.whatsapp || '-',
      formatMemberStatusLabel(m.status),
    ];
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildMemberCsvString(members: Member[]): string {
  const headerLine = MEMBER_EXPORT_HEADERS.map(escapeCsvCell).join(',');
  const dataLines = buildMemberExportRows(members).map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

export interface MemberExportOptions {
  scopeLabel: string;
  filterSummary?: string;
}

const EXCEL_COLUMN_WIDTHS = [
  { wch: 5 },  // No
  { wch: 16 }, // Kategori
  { wch: 19 }, // No KTA
  { wch: 18 }, // NBA Banser
  { wch: 28 }, // Nama
  { wch: 12 }, // JK
  { wch: 28 }, // Satuan Banser
  { wch: 22 }, // Jabatan Komando
  { wch: 20 }, // Tingkatan Satuan
  { wch: 14 }, // Status Siaga
  { wch: 11 }, // Gol Darah
  { wch: 14 }, // Ukuran Seragam
  { wch: 24 }, // Jabatan
  { wch: 18 }, // Jenjang Kaderisasi
  { wch: 14 }, // Pendidikan
  { wch: 28 }, // Kampus/Pesantren
  { wch: 28 }, // Unit Pimpinan
  { wch: 17 }, // WhatsApp
  { wch: 28 }, // Email
  { wch: 11 }, // Status
];

export function exportMembersToExcel(members: Member[], options: MemberExportOptions): string {
  const rows = buildMemberExportRows(members);
  const stats = computeMemberSummaryStats(members);
  const printedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const sheetData: Array<Array<string | number>> = [
    ['PC GP ANSOR KOTA PASURUAN — DATABASE KADER ANSOR & BANSER'],
    [`Unit / Cakupan: ${options.scopeLabel}`],
    [
      `Filter: ${options.filterSummary || 'Semua data dalam cakupan'} | Dicetak: ${printedAt}`,
    ],
    [
      `Ringkasan — Total: ${stats.total} | Kader Ansor: ${stats.ansorCount} | Anggota Banser: ${stats.banserCount} | Siaga Aktif: ${stats.banserReadyCount}`,
    ],
    [],
    [...MEMBER_EXPORT_HEADERS],
    ...rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = EXCEL_COLUMN_WIDTHS;
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: MEMBER_EXPORT_HEADERS.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: MEMBER_EXPORT_HEADERS.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: MEMBER_EXPORT_HEADERS.length - 1 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: MEMBER_EXPORT_HEADERS.length - 1 } },
  ];
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 5, c: 0 },
      e: { r: 5 + rows.length, c: MEMBER_EXPORT_HEADERS.length - 1 },
    }),
  };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Kader');

  const filename = buildMemberExportFilename(options.scopeLabel, 'xlsx');
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportMembersToPdf(members: Member[], options: MemberExportOptions): string {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const stats = computeMemberSummaryStats(members);
  const printedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  // Top emerald header banner
  doc.setFillColor(6, 78, 59); // emerald-900
  doc.rect(0, 0, pageWidth, 74, 'F');

  // Amber accent bar
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(0, 74, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('PC GP ANSOR KOTA PASURUAN', 32, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(209, 250, 229); // emerald-100
  doc.text('Laporan Database Kader GP Ansor & Anggota Banser', 32, 47);

  doc.setFontSize(8.5);
  doc.setTextColor(253, 230, 138); // amber-200
  doc.text(`Cakupan: ${options.scopeLabel}`, 32, 62);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`Dicetak: ${printedAt}`, pageWidth - 32, 47, { align: 'right' });
  doc.setTextColor(209, 250, 229);
  doc.text(
    `Total: ${stats.total}  •  Ansor: ${stats.ansorCount}  •  Banser: ${stats.banserCount}  •  Siaga: ${stats.banserReadyCount}`,
    pageWidth - 32,
    62,
    { align: 'right' }
  );

  // Subtitle / active filter info
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Filter Aktif: ${options.filterSummary || 'Semua data dalam cakupan pimpinan'}`,
    32,
    94
  );

  const tableRows = buildMemberPdfRows(members);

  autoTable(doc, {
    startY: 104,
    margin: { left: 32, right: 32, bottom: 38 },
    head: [[...MEMBER_PDF_HEADERS]],
    body: tableRows,
    theme: 'striped',
    headStyles: {
      fillColor: [6, 95, 70], // emerald-800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 6,
      valign: 'middle',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: 5,
      valign: 'middle',
      overflow: 'linebreak',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 26, halign: 'center' },  // No
      1: { cellWidth: 112 },                    // Nama Lengkap
      2: { cellWidth: 68 },                     // Kategori
      3: { cellWidth: 96 },                     // KTA / NBA
      4: { cellWidth: 132 },                    // Jabatan / Satuan
      5: { cellWidth: 68 },                     // Kaderisasi
      6: { cellWidth: 130 },                    // Unit Pimpinan
      7: { cellWidth: 84 },                     // WhatsApp
      8: { cellWidth: 62, halign: 'center' },   // Status
    },
    didDrawPage: () => {
      doc.setDrawColor(226, 232, 240);
      doc.line(32, pageHeight - 26, pageWidth - 32, pageHeight - 26);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'ANSOR CONNECT — Sistem Informasi & Manajemen Organisasi PC GP ANSOR Kota Pasuruan',
        32,
        pageHeight - 14
      );
    },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 32, pageHeight - 14, {
      align: 'right',
    });
  }

  const filename = buildMemberExportFilename(options.scopeLabel, 'pdf');
  doc.save(filename);
  return filename;
}
