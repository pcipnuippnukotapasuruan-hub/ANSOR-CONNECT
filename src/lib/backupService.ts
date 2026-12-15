import {
  collection,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  query,
  where,
} from 'firebase/firestore';
import { db, auth } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestoreErrors.ts';
import {
  Member,
  Alumni,
  Program,
  Letter,
  Disposition,
  TalentProfile,
  Partner,
  Opportunity,
  News,
  Organization,
  KorwilInfo,
  BranchAccount,
} from '../types/index.ts';
import { ROOT_ORG_ID } from '../data/organizationsData.ts';
import { recordAuditLog, stripUndefined } from './dataService.ts';

export interface BranchBackupData {
  version: '1.0';
  type: 'BRANCH_BACKUP';
  branchId: string;
  branchName: string;
  exportedAt: string;
  exportedBy: string;
  data: {
    members: Member[];
    alumni: Alumni[];
    programs: Program[];
    letters: Letter[];
    talentProfiles: TalentProfile[];
    news: News[];
  };
  counts: {
    members: number;
    alumni: number;
    programs: number;
    letters: number;
    talentProfiles: number;
    news: number;
    total: number;
  };
}

export interface FullWebsiteBackupData {
  version: '1.0';
  type: 'FULL_WEBSITE_BACKUP';
  exportedAt: string;
  exportedBy: string;
  data: {
    organizations: Organization[];
    korwils?: KorwilInfo[];
    members: Member[];
    alumni: Alumni[];
    programs: Program[];
    letters: Letter[];
    dispositions?: Disposition[];
    talentProfiles: TalentProfile[];
    partners: Partner[];
    opportunities: Opportunity[];
    news: News[];
    branchAccounts: BranchAccount[];
  };
  counts: {
    organizations: number;
    korwils?: number;
    members: number;
    alumni: number;
    programs: number;
    letters: number;
    talentProfiles: number;
    partners: number;
    opportunities: number;
    news: number;
    branchAccounts: number;
    total: number;
  };
}

export function downloadJsonFile(filename: string, data: object) {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function deleteDocsInChunks(docs: Array<{ ref: any }>, chunkSize = 400) {
  for (let i = 0; i < docs.length; i += chunkSize) {
    const chunk = docs.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

async function setDocsInChunks<T extends { id: string }>(colName: string, items: T[], chunkSize = 400): Promise<number> {
  let count = 0;
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      batch.set(doc(db, colName, item.id), stripUndefined(item));
      count++;
    });
    await batch.commit();
  }
  return count;
}

export async function exportBranchData(
  branchId: string,
  branchName: string,
  userEmail: string
): Promise<BranchBackupData> {
  try {
    const membersSnap = await getDocs(query(collection(db, 'members'), where('organizationId', '==', branchId)));
    const members = membersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Member));

    const alumniSnap = await getDocs(query(collection(db, 'alumni'), where('organizationId', '==', branchId)));
    const alumni = alumniSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Alumni));

    const programsSnap = await getDocs(query(collection(db, 'programs'), where('organizationId', '==', branchId)));
    const programs = programsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Program));

    const lettersSnap = await getDocs(collection(db, 'letters'));
    const letters = lettersSnap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Letter))
      .filter((l) => l.originOrgId === branchId || l.destinationOrgId === branchId);

    const talentsSnap = await getDocs(query(collection(db, 'talentProfiles'), where('organizationId', '==', branchId)));
    const talentProfiles = talentsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as TalentProfile));

    const newsSnap = await getDocs(collection(db, 'news'));
    const news = newsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() } as News))
      .filter((n) => n.authorOrgId === branchId);

    const counts = {
      members: members.length,
      alumni: alumni.length,
      programs: programs.length,
      letters: letters.length,
      talentProfiles: talentProfiles.length,
      news: news.length,
      total: members.length + alumni.length + programs.length + letters.length + talentProfiles.length + news.length,
    };

    const backupData: BranchBackupData = {
      version: '1.0',
      type: 'BRANCH_BACKUP',
      branchId,
      branchName,
      exportedAt: new Date().toISOString(),
      exportedBy: userEmail,
      data: {
        members,
        alumni,
        programs,
        letters,
        talentProfiles,
        news,
      },
      counts,
    };

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `backup_ansor_${branchId}_${dateStr}.json`;
    downloadJsonFile(filename, backupData);

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'user',
      userEmail,
      action: 'EXPORT_BRANCH_BACKUP',
      entityType: 'BACKUP',
      entityId: branchId,
      organizationId: branchId,
      details: `Admin mengekspor backup data unit ${branchName} (${counts.total} data).`,
    });

    return backupData;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `branch_backup/${branchId}`);
    throw err;
  }
}

export async function importBranchData(
  backup: BranchBackupData,
  targetBranchId: string,
  userEmail: string,
  mode: 'merge' | 'replace'
): Promise<{ success: boolean; message: string; restoredCount: number }> {
  try {
    if (backup.type !== 'BRANCH_BACKUP' || !backup.data) {
      throw new Error('Format berkas tidak valid. Berkas bukan cadangan data unit GP ANSOR yang sah.');
    }

    let restoredCount = 0;

    if (mode === 'replace') {
      const collectionsToCheck = [
        { name: 'members', field: 'organizationId' },
        { name: 'alumni', field: 'organizationId' },
        { name: 'programs', field: 'organizationId' },
        { name: 'talentProfiles', field: 'organizationId' },
      ];

      for (const col of collectionsToCheck) {
        const snap = await getDocs(query(collection(db, col.name), where(col.field, '==', targetBranchId)));
        if (!snap.empty) {
          await deleteDocsInChunks(snap.docs);
        }
      }
    }

    if (backup.data.members?.length) {
      restoredCount += await setDocsInChunks(
        'members',
        backup.data.members.map((item) => ({ ...item, organizationId: targetBranchId }))
      );
    }
    if (backup.data.alumni?.length) {
      restoredCount += await setDocsInChunks(
        'alumni',
        backup.data.alumni.map((item) => ({ ...item, organizationId: targetBranchId }))
      );
    }
    if (backup.data.programs?.length) {
      restoredCount += await setDocsInChunks(
        'programs',
        backup.data.programs.map((item) => ({ ...item, organizationId: targetBranchId }))
      );
    }
    if (backup.data.letters?.length) {
      restoredCount += await setDocsInChunks('letters', backup.data.letters);
    }
    if (backup.data.talentProfiles?.length) {
      restoredCount += await setDocsInChunks(
        'talentProfiles',
        backup.data.talentProfiles.map((item) => ({ ...item, organizationId: targetBranchId }))
      );
    }
    if (backup.data.news?.length) {
      restoredCount += await setDocsInChunks(
        'news',
        backup.data.news.map((item) => ({ ...item, authorOrgId: targetBranchId }))
      );
    }

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'user',
      userEmail,
      action: 'IMPORT_BRANCH_BACKUP',
      entityType: 'BACKUP',
      entityId: targetBranchId,
      organizationId: targetBranchId,
      details: `Admin memulihkan cadangan data unit (${restoredCount} dokumen, mode: ${mode}).`,
    });

    return {
      success: true,
      message: `Berhasil memulihkan ${restoredCount} dokumen data unit dari berkas JSON.`,
      restoredCount,
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, `branch_restore/${targetBranchId}`);
    return {
      success: false,
      message: `Gagal memulihkan cadangan: ${err.message || err}`,
      restoredCount: 0,
    };
  }
}

export async function exportFullWebsiteData(userEmail: string): Promise<FullWebsiteBackupData> {
  try {
    const orgsSnap = await getDocs(collection(db, 'organizations'));
    const organizations = orgsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Organization));

    const korwilsSnap = await getDocs(collection(db, 'korwils'));
    const korwils = korwilsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as KorwilInfo));

    const membersSnap = await getDocs(collection(db, 'members'));
    const members = membersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Member));

    const alumniSnap = await getDocs(collection(db, 'alumni'));
    const alumni = alumniSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Alumni));

    const programsSnap = await getDocs(collection(db, 'programs'));
    const programs = programsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Program));

    const lettersSnap = await getDocs(collection(db, 'letters'));
    const letters = lettersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Letter));

    const dispSnap = await getDocs(collection(db, 'dispositions'));
    const dispositions = dispSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Disposition));

    const talentsSnap = await getDocs(collection(db, 'talentProfiles'));
    const talentProfiles = talentsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as TalentProfile));

    const partnersSnap = await getDocs(collection(db, 'partners'));
    const partners = partnersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Partner));

    const oppsSnap = await getDocs(collection(db, 'opportunities'));
    const opportunities = oppsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Opportunity));

    const newsSnap = await getDocs(collection(db, 'news'));
    const news = newsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as News));

    const branchAccSnap = await getDocs(collection(db, 'branchAccounts'));
    const branchAccounts = branchAccSnap.docs.map((d) => ({ id: d.id, ...d.data() } as BranchAccount));

    const counts = {
      organizations: organizations.length,
      korwils: korwils.length,
      members: members.length,
      alumni: alumni.length,
      programs: programs.length,
      letters: letters.length,
      talentProfiles: talentProfiles.length,
      partners: partners.length,
      opportunities: opportunities.length,
      news: news.length,
      branchAccounts: branchAccounts.length,
      total:
        organizations.length +
        korwils.length +
        members.length +
        alumni.length +
        programs.length +
        letters.length +
        talentProfiles.length +
        partners.length +
        opportunities.length +
        news.length +
        branchAccounts.length,
    };

    const backupData: FullWebsiteBackupData = {
      version: '1.0',
      type: 'FULL_WEBSITE_BACKUP',
      exportedAt: new Date().toISOString(),
      exportedBy: userEmail,
      data: {
        organizations,
        korwils,
        members,
        alumni,
        programs,
        letters,
        dispositions,
        talentProfiles,
        partners,
        opportunities,
        news,
        branchAccounts,
      },
      counts,
    };

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `backup_full_ansor_kotapasuruan_${dateStr}.json`;
    downloadJsonFile(filename, backupData);

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'EXPORT_FULL_WEBSITE_BACKUP',
      entityType: 'BACKUP',
      entityId: 'ALL_COLLECTIONS',
      organizationId: ROOT_ORG_ID,
      details: `Super Admin mengekspor cadangan penuh seluruh data ANSOR CONNECT (${counts.total} dokumen).`,
    });

    return backupData;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'full_website_backup');
    throw err;
  }
}

export async function importFullWebsiteData(
  backup: FullWebsiteBackupData,
  userEmail: string,
  mode: 'merge' | 'replace'
): Promise<{ success: boolean; message: string; restoredCount: number }> {
  try {
    if (backup.type !== 'FULL_WEBSITE_BACKUP' || !backup.data) {
      throw new Error('Berkas tidak valid. Format bukan cadangan penuh website ANSOR CONNECT.');
    }

    let restoredCount = 0;

    if (mode === 'replace') {
      const collectionsToClear = [
        'members',
        'alumni',
        'programs',
        'letters',
        'dispositions',
        'talentProfiles',
        'partners',
        'opportunities',
        'news',
      ];
      for (const colName of collectionsToClear) {
        const snap = await getDocs(collection(db, colName));
        if (!snap.empty) {
          await deleteDocsInChunks(snap.docs);
        }
      }
    }

    if (backup.data.organizations) restoredCount += await setDocsInChunks('organizations', backup.data.organizations);
    if (backup.data.korwils) restoredCount += await setDocsInChunks('korwils', backup.data.korwils);
    if (backup.data.members) restoredCount += await setDocsInChunks('members', backup.data.members);
    if (backup.data.alumni) restoredCount += await setDocsInChunks('alumni', backup.data.alumni);
    if (backup.data.programs) restoredCount += await setDocsInChunks('programs', backup.data.programs);
    if (backup.data.letters) restoredCount += await setDocsInChunks('letters', backup.data.letters);
    if (backup.data.dispositions) restoredCount += await setDocsInChunks('dispositions', backup.data.dispositions);
    if (backup.data.talentProfiles) restoredCount += await setDocsInChunks('talentProfiles', backup.data.talentProfiles);
    if (backup.data.partners) restoredCount += await setDocsInChunks('partners', backup.data.partners);
    if (backup.data.opportunities) restoredCount += await setDocsInChunks('opportunities', backup.data.opportunities);
    if (backup.data.news) restoredCount += await setDocsInChunks('news', backup.data.news);
    if (backup.data.branchAccounts) restoredCount += await setDocsInChunks('branchAccounts', backup.data.branchAccounts);

    const now = new Date().toISOString();
    await setDoc(
      doc(db, 'systemSettings', 'demoConfig'),
      stripUndefined({
        id: 'demoConfig',
        demoPurged: false,
        brand: 'ANSOR CONNECT',
        migratedToAnsorPasuruan: true,
        restoredAt: now,
        restoredBy: userEmail,
        restoredTotalCount: restoredCount,
        updatedAt: now,
      })
    );

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'IMPORT_FULL_WEBSITE_BACKUP',
      entityType: 'BACKUP',
      entityId: 'ALL_COLLECTIONS',
      organizationId: ROOT_ORG_ID,
      details: `Super Admin memulihkan seluruh data website (${restoredCount} dokumen, mode: ${mode}) dari berkas JSON.`,
    });

    return {
      success: true,
      message: `Seluruh data website (${restoredCount} dokumen) berhasil dipulihkan dari cadangan JSON.`,
      restoredCount,
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'full_website_restore');
    return {
      success: false,
      message: `Gagal memulihkan seluruh data website: ${err.message || err}`,
      restoredCount: 0,
    };
  }
}
