import {
  AppNotification,
  BranchAccount,
  Letter,
  News,
  Organization,
  Program,
  UserProfile,
} from '../types/index.ts';
import { isRecordInOrgScope } from './orgUtils.ts';
import { getLetterDirectionForOrg, isLetterVisibleToOrg } from './letterUtils.ts';

export interface BuildLiveNotificationsInput {
  letters: Letter[];
  programs: Program[];
  newsList: News[];
  pendingUserApprovals?: UserProfile[];
  pendingBranchApprovals?: BranchAccount[];
  isSuperAdmin: boolean;
  isPcAdmin: boolean;
  activeOrgId: string;
  organizations: Organization[];
  readIds?: ReadonlySet<string>;
}

const ACTIONABLE_LETTER_STATUSES = new Set(['received', 'sent', 'dispositioned']);

export function buildLiveNotifications(input: BuildLiveNotificationsInput): AppNotification[] {
  const {
    letters,
    programs,
    newsList,
    pendingUserApprovals = [],
    pendingBranchApprovals = [],
    isSuperAdmin,
    isPcAdmin,
    activeOrgId,
    organizations,
    readIds = new Set<string>(),
  } = input;

  const list: AppNotification[] = [];

  // 1. Live Letters in scope needing attention / recently received or sent
  const scopedLetters = letters.filter(
    (l) =>
      ACTIONABLE_LETTER_STATUSES.has(l.status) &&
      isLetterVisibleToOrg(l, activeOrgId, organizations)
  );

  for (const ltr of scopedLetters.slice(0, 6)) {
    const id = `notif-letter-${ltr.id}`;
    const effectiveDirection = getLetterDirectionForOrg(ltr, activeOrgId, organizations);
    const direction = effectiveDirection === 'masuk' ? 'Surat Masuk' : 'Surat Keluar';
    list.push({
      id,
      title: `${direction}: ${ltr.letterNumber}`,
      message: `${ltr.subject} — ${ltr.originOrgName}`,
      type: 'letter',
      link: 'letters',
      isRead: readIds.has(id),
      createdAt: ltr.updatedAt || ltr.createdAt || ltr.issueDate || new Date().toISOString(),
    });
  }

  // 2. Live Programs awaiting approval or actively running
  const scopedPrograms = programs.filter(
    (p) =>
      (p.status === 'waiting_approval' || p.status === 'in_progress') &&
      isRecordInOrgScope(p.organizationId, activeOrgId, organizations, p.executorPcId)
  );

  for (const prog of scopedPrograms.slice(0, 5)) {
    const id = `notif-program-${prog.id}`;
    const statusLabel =
      prog.status === 'waiting_approval' ? 'Menunggu Persetujuan' : `Berjalan (${prog.progressPercentage}%)`;
    list.push({
      id,
      title: `Program ${statusLabel}: ${prog.title}`,
      message: `${prog.organizationName}${prog.startDate ? ` · Jadwal ${prog.startDate}` : ''}`,
      type: 'program',
      link: 'programs',
      isRead: readIds.has(id),
      createdAt: prog.updatedAt || prog.createdAt || new Date().toISOString(),
    });
  }

  // 3. Pending Media Center reviews (for PC Admin)
  if (isPcAdmin) {
    const pendingNews = newsList.filter((n) => n.status === 'pending_review');
    for (const item of pendingNews.slice(0, 4)) {
      const id = `notif-news-${item.id}`;
      list.push({
        id,
        title: `Publikasi Menunggu Review`,
        message: `${item.title} (${item.authorOrgName})`,
        type: 'news',
        link: 'media',
        isRead: readIds.has(id),
        createdAt: item.updatedAt || item.createdAt || new Date().toISOString(),
      });
    }
  }

  // 4. Super Admin approval queues
  if (isSuperAdmin && pendingUserApprovals.length > 0) {
    const id = `notif-sys-user-approvals-${pendingUserApprovals.length}`;
    list.push({
      id,
      title: `${pendingUserApprovals.length} Pendaftar Menunggu Persetujuan`,
      message: 'Tinjau dan setujui akses akun pengurus PAC/PR di Panel Super Admin.',
      type: 'system',
      link: 'superadmin',
      isRead: readIds.has(id),
      createdAt: new Date().toISOString(),
    });
  }

  if (isSuperAdmin && pendingBranchApprovals.length > 0) {
    const id = `notif-sys-branch-approvals-${pendingBranchApprovals.length}`;
    list.push({
      id,
      title: `${pendingBranchApprovals.length} Akun Pimpinan Menunggu Aktivasi`,
      message: 'Verifikasi email pimpinan PAC atau Ranting yang tertunda.',
      type: 'system',
      link: 'superadmin',
      isRead: readIds.has(id),
      createdAt: new Date().toISOString(),
    });
  }

  return list
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 20);
}
