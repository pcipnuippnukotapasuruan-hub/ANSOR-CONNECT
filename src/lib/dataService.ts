import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
  arrayUnion,
} from 'firebase/firestore';
import { db, auth } from './firebase.ts';
import { buildValidatedLetterPayload, isBroadcastDestination, MAX_FIRESTORE_FILE_URL_LENGTH } from './letterUtils.ts';
import { handleFirestoreError, OperationType } from './firestoreErrors.ts';
import { buildReassignedPrPatch } from './orgUtils.ts';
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
  BranchAccountStatus,
  AuditLog,
  OrgType,
  UserRole,
} from '../types/index.ts';
import { INITIAL_ORGANIZATIONS, DEFAULT_WILAYAH_LIST, ROOT_ORG_ID } from '../data/organizationsData.ts';
import {
  SEED_MEMBERS,
  SEED_ALUMNI,
  SEED_PROGRAMS,
  SEED_LETTERS,
  SEED_TALENTS,
  SEED_PARTNERS,
  SEED_OPPORTUNITIES,
  SEED_NEWS,
} from '../data/seedData.ts';

export function stripUndefined<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    // Preserve Date, Firestore FieldValue (e.g. serverTimestamp()), Timestamp, etc.
    return value;
  }
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (val !== undefined) {
      result[key] = stripUndefined(val);
    }
  }
  return result as T;
}

async function commitBatchedDeletes(docs: Array<{ ref: any }>, chunkSize = 400): Promise<number> {
  let deleted = 0;
  for (let i = 0; i < docs.length; i += chunkSize) {
    const chunk = docs.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((d) => {
      batch.delete(d.ref);
      deleted++;
    });
    await batch.commit();
  }
  return deleted;
}

async function commitBatchedSets<T extends { id: string }>(
  colName: string,
  items: T[],
  chunkSize = 400,
  extraFields?: Record<string, any>
): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      const payload = stripUndefined(extraFields ? { ...item, ...extraFields } : item);
      batch.set(doc(db, colName, item.id), payload);
    });
    await batch.commit();
  }
}

// Auto-initialize structural PC/PAC/PR data (never auto-seeds transactional demo data)
export async function seedInitialFirestoreData(): Promise<{ success: boolean; message: string }> {
  if (!auth.currentUser) {
    return { success: false, message: 'Pengguna belum terautentikasi.' };
  }

  try {
    const orgSnap = await getDocs(collection(db, 'organizations'));
    const hasLegacyIpnu = orgSnap.docs.some((d) => d.id === 'pw-jatim' || d.id === 'pc-surabaya');
    const hasAnsorRoot = orgSnap.docs.some((d) => d.id === ROOT_ORG_ID);

    if (orgSnap.empty || (hasLegacyIpnu && !hasAnsorRoot)) {
      if (hasLegacyIpnu && !hasAnsorRoot) {
        // Clear legacy IPNU collections safely before writing Ansor Kota Pasuruan structure
        const colsToReplace = [
          'organizations',
          'korwils',
          'branchAccounts',
          'members',
          'alumni',
          'programs',
          'letters',
          'dispositions',
          'talentProfiles',
          'partners',
          'opportunities',
          'news',
          'notifications',
        ];
        for (const colName of colsToReplace) {
          const snap = await getDocs(collection(db, colName));
          if (!snap.empty) {
            await commitBatchedDeletes(snap.docs);
          }
        }
      }

      await commitBatchedSets('organizations', INITIAL_ORGANIZATIONS, 400, {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await commitBatchedSets('korwils', DEFAULT_WILAYAH_LIST, 400, {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const syncNow = new Date().toISOString();
      await setDoc(
        doc(db, 'systemSettings', 'demoConfig'),
        {
          id: 'demoConfig',
          demoPurged: true,
          brand: 'ANSOR CONNECT',
          migratedToAnsorPasuruan: true,
          seededAt: serverTimestamp(),
          updatedAt: syncNow,
        },
        { merge: true }
      );

      return {
        success: true,
        message: 'Struktur resmi PC GP ANSOR Kota Pasuruan, 5 PAC, dan 34 PR Kelurahan berhasil disinkronkan ke Cloud Firestore (tanpa data demo atau whitelist palsu).',
      };
    }

    // Safely add any newly introduced structural units (e.g. PAC Bangilan) without overwriting existing edits
    const existingOrgIds = new Set(orgSnap.docs.map((d) => d.id));
    const missingOrgs = INITIAL_ORGANIZATIONS.filter((o) => !existingOrgIds.has(o.id));
    if (missingOrgs.length > 0) {
      await commitBatchedSets('organizations', missingOrgs, 400, {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const korwilSnap = await getDocs(collection(db, 'korwils'));
    const existingKorwilIds = new Set(korwilSnap.docs.map((d) => d.id));
    const missingKorwils = DEFAULT_WILAYAH_LIST.filter((k) => !existingKorwilIds.has(k.id));
    if (missingKorwils.length > 0) {
      await commitBatchedSets('korwils', missingKorwils, 400, {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const addedCount = missingOrgs.length + missingKorwils.length;
    return {
      success: true,
      message:
        addedCount > 0
          ? `Struktur Firestore diperbarui (${missingOrgs.length} unit & ${missingKorwils.length} wilayah baru ditambahkan: 1 PC, 5 PAC, 34 PR).`
          : 'Struktur organisasi Firestore sudah tersinkronisasi (1 PC, 5 PAC, 34 PR).',
    };
  } catch (error: any) {
    console.warn('Inisialisasi database Firestore dilewati atau gagal:', error?.message || error);
    return {
      success: false,
      message: error?.message || 'Gagal sinkronisasi database (pastikan akun memiliki izin Admin PC).',
    };
  }
}

// MEMBER CRUD
export async function createMember(member: Omit<Member, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `mem-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...member,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'members', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `members/${newId}`);
  }
}

export async function updateMember(id: string, updates: Partial<Member>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'members', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `members/${id}`);
  }
}

export async function deleteMember(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'members', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `members/${id}`);
  }
}

export async function convertMemberToAlumni(
  member: Member,
  alumniDetails: {
    currentJob: string;
    institution: string;
    jobTitle: string;
    expertiseArea: string;
    competencies: string;
    willingToContribute: boolean;
  }
): Promise<string> {
  const alumniId = `alm-${Date.now()}`;
  const now = new Date().toISOString();

  const newAlumni = stripUndefined<Alumni>({
    id: alumniId,
    fullName: member.fullName,
    photoUrl: member.photoUrl,
    joinYear: member.joinedDate ? member.joinedDate.slice(0, 4) : '2020',
    servicePeriod: member.period || '2022-2024',
    lastRoleTitle: member.roleTitle,
    organizationId: member.organizationId,
    organizationName: member.organizationName,
    cadreHistory: member.cadreHistory || member.cadreLevel,
    lastEducation: member.education,
    currentJob: alumniDetails.currentJob,
    institution: alumniDetails.institution,
    jobTitle: alumniDetails.jobTitle,
    expertiseArea: alumniDetails.expertiseArea,
    competencies: alumniDetails.competencies,
    whatsapp: member.whatsapp,
    email: member.email,
    domicile: member.cityKabupaten,
    status: 'active',
    willingToContribute: alumniDetails.willingToContribute,
    memberIdRef: member.id,
    createdAt: now,
    updatedAt: now,
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'alumni', alumniId), newAlumni);
    batch.update(doc(db, 'members', member.id), {
      status: 'alumni',
      updatedAt: now,
    });
    await batch.commit();
    return alumniId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'alumni_mutation');
  }
}

// PROGRAM CRUD
export async function createProgram(program: Omit<Program, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `prg-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...program,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'programs', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `programs/${newId}`);
  }
}

export async function updateProgram(id: string, updates: Partial<Program>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'programs', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `programs/${id}`);
  }
}

export async function deleteProgram(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'programs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `programs/${id}`);
  }
}

// ALUMNI CRUD
export async function createAlumni(alumni: Omit<Alumni, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `alm-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...alumni,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'alumni', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `alumni/${newId}`);
  }
}

export async function updateAlumni(id: string, updates: Partial<Alumni>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'alumni', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `alumni/${id}`);
  }
}

export async function deleteAlumni(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'alumni', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `alumni/${id}`);
  }
}

// LETTER CRUD
export async function createLetter(letter: Omit<Letter, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `ltr-${Date.now()}`;
  const now = new Date().toISOString();
  const sanitized = buildValidatedLetterPayload(letter);
  const docData = stripUndefined({
    ...sanitized,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'letters', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `letters/${newId}`);
  }
}

export async function updateLetter(id: string, updates: Partial<Letter>): Promise<void> {
  const safeUpdates: Partial<Letter> = { ...updates };
  if (typeof safeUpdates.fileUrl === 'string' && safeUpdates.fileUrl.length > MAX_FIRESTORE_FILE_URL_LENGTH) {
    safeUpdates.fileUrl = '';
  }
  try {
    await updateDoc(
      doc(db, 'letters', id),
      stripUndefined({
        ...safeUpdates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `letters/${id}`);
  }
}

export async function confirmLetterReceipt(
  letter: Pick<Letter, 'id' | 'destinationOrgId' | 'status'>,
  viewerOrgId: string
): Promise<void> {
  const now = new Date().toISOString();
  const payload = isBroadcastDestination(letter.destinationOrgId)
    ? {
        receivedByOrgIds: arrayUnion(viewerOrgId),
        updatedAt: now,
      }
    : {
        status: letter.status === 'sent' || letter.status === 'draft' ? 'received' : letter.status,
        receivedByOrgIds: arrayUnion(viewerOrgId),
        updatedAt: now,
      };
  try {
    await updateDoc(doc(db, 'letters', letter.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `letters/${letter.id}`);
  }
}

export async function updateLetterStatusByRecipient(
  letterId: string,
  status: Letter['status'],
  viewerOrgId: string,
  notes?: string
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await updateDoc(
      doc(db, 'letters', letterId),
      stripUndefined({
        status,
        notes,
        receivedByOrgIds: arrayUnion(viewerOrgId),
        updatedAt: now,
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `letters/${letterId}`);
  }
}

export async function deleteLetter(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'letters', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `letters/${id}`);
  }
}

// DISPOSITION CRUD
export async function createDisposition(
  disp: Omit<Disposition, 'id' | 'createdAt' | 'updatedAt'>,
  options?: { isBroadcast?: boolean; issuerOrgId?: string }
): Promise<string> {
  const newId = `dsp-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...disp,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'dispositions', newId), docData);
    if (options?.isBroadcast && options?.issuerOrgId) {
      batch.update(doc(db, 'letters', disp.letterId), {
        receivedByOrgIds: arrayUnion(options.issuerOrgId),
        updatedAt: now,
      });
    } else {
      const letterUpdate: Record<string, any> = {
        status: 'dispositioned',
        updatedAt: now,
      };
      if (options?.issuerOrgId) {
        letterUpdate.receivedByOrgIds = arrayUnion(options.issuerOrgId);
      }
      batch.update(doc(db, 'letters', disp.letterId), letterUpdate);
    }
    await batch.commit();
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `dispositions/${newId}`);
  }
}

export async function updateDispositionStatus(
  dispositionId: string,
  status: Disposition['status'],
  notes?: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'dispositions', dispositionId),
      stripUndefined({
        status,
        notes,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dispositions/${dispositionId}`);
  }
}

// TALENT PROFILE CRUD
export async function createTalentProfile(talent: Omit<TalentProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `tlt-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...talent,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'talentProfiles', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `talentProfiles/${newId}`);
  }
}

export async function updateTalentProfile(id: string, updates: Partial<TalentProfile>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'talentProfiles', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `talentProfiles/${id}`);
  }
}

export async function deleteTalentProfile(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'talentProfiles', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `talentProfiles/${id}`);
  }
}

// PARTNER CRUD
export async function createPartner(partner: Omit<Partner, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `ptn-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...partner,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'partners', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `partners/${newId}`);
  }
}

export async function updatePartner(id: string, updates: Partial<Partner>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'partners', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `partners/${id}`);
  }
}

export async function deletePartner(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'partners', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `partners/${id}`);
  }
}

// OPPORTUNITY CRUD
export async function createOpportunity(opp: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `opp-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...opp,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'opportunities', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `opportunities/${newId}`);
  }
}

export async function updateOpportunity(id: string, updates: Partial<Opportunity>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'opportunities', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `opportunities/${id}`);
  }
}

export async function deleteOpportunity(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'opportunities', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `opportunities/${id}`);
  }
}

// NEWS CRUD
export async function createNews(news: Omit<News, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const newId = `nws-${Date.now()}`;
  const now = new Date().toISOString();
  const docData = stripUndefined({
    ...news,
    id: newId,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'news', newId), docData);
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `news/${newId}`);
  }
}

export async function updateNews(id: string, updates: Partial<News>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'news', id),
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `news/${id}`);
  }
}

export async function deleteNews(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'news', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `news/${id}`);
  }
}

// ==========================================
// SUPER ADMIN: AUDIT LOGGING
// ==========================================
export async function recordAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> {
  try {
    const id = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await setDoc(
      doc(db, 'auditLogs', id),
      stripUndefined({
        ...log,
        id,
        timestamp: new Date().toISOString(),
      })
    );
  } catch (err) {
    console.warn('Gagal mencatat audit log:', err);
  }
}

// ==========================================
// SUPER ADMIN: HAPUS & RESET DATA DEMO
// ==========================================

export async function purgeAllDemoData(
  adminEmail: string,
  options?: { includeBranchAccounts?: boolean }
): Promise<{ success: boolean; message: string; deletedCount: number }> {
  const collectionsToPurge = [
    'members',
    'alumni',
    'programs',
    'letters',
    'dispositions',
    'talentProfiles',
    'partners',
    'opportunities',
    'news',
    'notifications',
  ];

  if (options?.includeBranchAccounts) {
    collectionsToPurge.push('branchAccounts');
  }

  let totalDeleted = 0;

  for (const colName of collectionsToPurge) {
    let snap;
    try {
      snap = await getDocs(collection(db, colName));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }

    if (snap && !snap.empty) {
      try {
        totalDeleted += await commitBatchedDeletes(snap.docs, 400);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, colName);
      }
    }
  }

  const now = new Date().toISOString();

  // Reset demo counters on organization units while preserving PC/PAC/PR hierarchy
  try {
    const orgsSnap = await getDocs(collection(db, 'organizations'));
    if (!orgsSnap.empty) {
      for (let i = 0; i < orgsSnap.docs.length; i += 400) {
        const chunk = orgsSnap.docs.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((d) => {
          batch.update(d.ref, {
            memberCount: 0,
            alumniCount: 0,
            programCount: 0,
            updatedAt: now,
          });
        });
        await batch.commit();
      }
    }
  } catch (err) {
    console.warn('Reset counter organisasi dilewati:', err);
  }

  try {
    await setDoc(
      doc(db, 'systemSettings', 'demoConfig'),
      stripUndefined({
        id: 'demoConfig',
        demoPurged: true,
        brand: 'ANSOR CONNECT',
        migratedToAnsorPasuruan: true,
        purgedAt: now,
        purgedBy: adminEmail,
        deletedCount: totalDeleted,
        updatedAt: now,
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemSettings/demoConfig');
  }

  await recordAuditLog({
    userId: auth.currentUser?.uid || 'super-admin',
    userEmail: adminEmail,
    action: 'PURGE_ALL_DEMO_DATA',
    entityType: 'DATABASE',
    entityId: 'ALL_COLLECTIONS',
    organizationId: ROOT_ORG_ID,
    details: `Super Admin mengosongkan ${totalDeleted} dokumen demo${
      options?.includeBranchAccounts ? ' termasuk seluruh whitelist email PAC/PR' : ''
    }. Database siap untuk data riil Kota Pasuruan.`,
  });

  return {
    success: true,
    message: options?.includeBranchAccounts
      ? `Seluruh data demo dan whitelist email (${totalDeleted} dokumen) berhasil dihapus permanen. Struktur PC, 5 PAC, dan 34 PR tetap utuh.`
      : `Seluruh data demo (${totalDeleted} dokumen) berhasil dihapus bersih. Struktur PC, 5 PAC, dan 34 PR tetap utuh.`,
    deletedCount: totalDeleted,
  };
}

export async function resetToInitialDemoData(
  adminEmail: string
): Promise<{ success: boolean; message: string }> {
  try {
    await purgeAllDemoData(adminEmail);

    await commitBatchedSets('organizations', INITIAL_ORGANIZATIONS, 400, {
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await commitBatchedSets('korwils', DEFAULT_WILAYAH_LIST, 400, {
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await commitBatchedSets('members', SEED_MEMBERS);
    await commitBatchedSets('alumni', SEED_ALUMNI);
    await commitBatchedSets('programs', SEED_PROGRAMS);
    await commitBatchedSets('letters', SEED_LETTERS);
    await commitBatchedSets('talentProfiles', SEED_TALENTS);
    await commitBatchedSets('partners', SEED_PARTNERS);
    await commitBatchedSets('opportunities', SEED_OPPORTUNITIES);
    await commitBatchedSets('news', SEED_NEWS);

    const now = new Date().toISOString();
    await setDoc(
      doc(db, 'systemSettings', 'demoConfig'),
      stripUndefined({
        id: 'demoConfig',
        demoPurged: false,
        brand: 'ANSOR CONNECT',
        migratedToAnsorPasuruan: true,
        resetAt: now,
        resetBy: adminEmail,
        updatedAt: now,
      })
    );

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail: adminEmail,
      action: 'RESET_TO_DEMO_DATA',
      entityType: 'DATABASE',
      entityId: 'ALL_COLLECTIONS',
      organizationId: ROOT_ORG_ID,
      details: `Super Admin memulihkan data awal PC GP ANSOR Kota Pasuruan (5 PAC & 34 PR).`,
    });

    return {
      success: true,
      message: 'Data default berhasil dipulihkan untuk PC GP ANSOR Kota Pasuruan, 5 PAC, dan 34 PR Kelurahan.',
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'reset_demo');
    return {
      success: false,
      message: `Gagal memulihkan data demo: ${err.message || err}`,
    };
  }
}

// ==========================================
// USER REGISTRATION APPROVAL FUNCTIONS
// ==========================================

export async function approveUserRegistration(
  userId: string,
  role: UserRole,
  organizationId: string,
  organizationName: string,
  organizationLevel: OrgType,
  approverEmail: string
): Promise<void> {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      status: 'approved',
      role,
      organizationId,
      organizationName,
      organizationLevel,
      approvedBy: approverEmail,
      approvedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail: approverEmail,
      action: 'APPROVE_USER_REGISTRATION',
      entityType: 'USER',
      entityId: userId,
      organizationId,
      details: `Super Admin menyetujui akses akun ${userId} sebagai ${role} pada ${organizationName}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function rejectUserRegistration(
  userId: string,
  reason: string,
  approverEmail: string
): Promise<void> {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      status: 'rejected',
      rejectionReason: reason,
      updatedAt: new Date().toISOString(),
    });

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail: approverEmail,
      action: 'REJECT_USER_REGISTRATION',
      entityType: 'USER',
      entityId: userId,
      organizationId: ROOT_ORG_ID,
      details: `Super Admin menolak akses akun ${userId}. Alasan: ${reason}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function updateUserRequestData(
  userId: string,
  updates: { phone?: string; requestedOrgId?: string; requestedOrgName?: string; requestedNote?: string }
): Promise<void> {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(
      userRef,
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

// ==========================================
// KELOLA AKUN & EMAIL PAC / PR DENGAN PERSETUJUAN
// ==========================================

export function isLegacyDemoBranchAccount(acc: Pick<BranchAccount, 'email' | 'requestedBy' | 'approvalNote'>): boolean {
  const email = (acc.email || '').trim().toLowerCase();
  const requestedBy = (acc.requestedBy || '').toLowerCase();
  const approvalNote = (acc.approvalNote || '').toLowerCase();
  return (
    email.endsWith('@ansorkotapasuruan.or.id') ||
    requestedBy.includes('sistem terpadu pc gp ansor') ||
    approvalNote.includes('akun resmi bawaan')
  );
}

// Always returns empty so fake placeholder accounts are never injected automatically
export function generateDefaultBranchAccounts(): BranchAccount[] {
  return [];
}

export async function saveBranchAccount(account: BranchAccount, requesterEmail: string): Promise<void> {
  try {
    const cleanAccount = stripUndefined({
      ...account,
      email: account.email.trim().toLowerCase(),
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'branchAccounts', account.id), cleanAccount);

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'admin',
      userEmail: requesterEmail,
      action: account.status === 'pending_branch_approval' ? 'REQUEST_BRANCH_ACCOUNT' : 'SAVE_BRANCH_ACCOUNT',
      entityType: 'BRANCH_ACCOUNT',
      entityId: account.id,
      organizationId: account.organizationId,
      details: `Pengaturan akun ${account.organizationName} untuk email ${cleanAccount.email} status: ${account.status}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `branchAccounts/${account.id}`);
  }
}

export async function updateBranchAccountApproval(
  accountId: string,
  status: BranchAccountStatus,
  approverName: string,
  approverEmail: string,
  note?: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'branchAccounts', accountId),
      stripUndefined({
        status,
        approvedBy: approverName,
        approvalNote: note || (status === 'approved' ? 'Disetujui oleh Pimpinan Wilayah/Cabang' : 'Ditolak oleh Pimpinan'),
        updatedAt: new Date().toISOString(),
      })
    );

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'branch-admin',
      userEmail: approverEmail,
      action: status === 'approved' ? 'APPROVE_BRANCH_ACCOUNT' : 'REJECT_BRANCH_ACCOUNT',
      entityType: 'BRANCH_ACCOUNT',
      entityId: accountId,
      organizationId: ROOT_ORG_ID,
      details: `Pimpinan ${status === 'approved' ? 'menyetujui' : 'menolak'} akun ${accountId}. Catatan: ${note || '-'}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `branchAccounts/${accountId}`);
  }
}

export async function deleteBranchAccount(accountId: string, userEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'branchAccounts', accountId));
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'admin',
      userEmail,
      action: 'DELETE_BRANCH_ACCOUNT',
      entityType: 'BRANCH_ACCOUNT',
      entityId: accountId,
      organizationId: ROOT_ORG_ID,
      details: `Akun pimpinan ${accountId} dihapus.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `branchAccounts/${accountId}`);
  }
}

export async function deleteBranchAccountsBatch(
  accountIds: string[],
  userEmail: string,
  reasonLabel = 'Hapus massal whitelist email'
): Promise<number> {
  const uniqueIds = Array.from(new Set(accountIds.filter(Boolean)));
  if (uniqueIds.length === 0) return 0;

  try {
    const refs = uniqueIds.map((id) => ({ ref: doc(db, 'branchAccounts', id) }));
    const deletedCount = await commitBatchedDeletes(refs, 400);

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'BULK_DELETE_BRANCH_ACCOUNTS',
      entityType: 'BRANCH_ACCOUNT',
      entityId: 'BATCH',
      organizationId: ROOT_ORG_ID,
      details: `${reasonLabel}: ${deletedCount} email whitelist dihapus permanen.`,
    });

    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'branchAccounts/batch');
    return 0;
  }
}

export async function deleteAllBranchAccounts(userEmail: string): Promise<number> {
  let snap;
  try {
    snap = await getDocs(collection(db, 'branchAccounts'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'branchAccounts');
  }
  if (!snap || snap.empty) return 0;

  try {
    const deletedCount = await commitBatchedDeletes(snap.docs, 400);
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'DELETE_ALL_BRANCH_ACCOUNTS',
      entityType: 'BRANCH_ACCOUNT',
      entityId: 'ALL',
      organizationId: ROOT_ORG_ID,
      details: `Super Admin menghapus permanen seluruh ${deletedCount} email whitelist PAC & PR.`,
    });
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'branchAccounts');
    return 0;
  }
}

export async function deleteUserRecord(
  userId: string,
  targetEmail: string,
  adminEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', userId));
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail: adminEmail,
      action: 'DELETE_USER_RECORD',
      entityType: 'USER',
      entityId: userId,
      organizationId: ROOT_ORG_ID,
      details: `Super Admin menghapus permanen data akun pengguna ${targetEmail} (${userId}).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
  }
}

// ==========================================
// KELOLA ORGANISASI (PC, PAC, PR)
// ==========================================

export async function saveOrganization(org: Organization, userEmail: string): Promise<void> {
  try {
    const orgRef = doc(db, 'organizations', org.id);
    await setDoc(
      orgRef,
      stripUndefined({
        ...org,
        updatedAt: new Date().toISOString(),
      }),
      { merge: true }
    );

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'UPDATE_ORGANIZATION',
      entityType: 'ORGANIZATION',
      entityId: org.id,
      organizationId: org.id,
      details: `Super Admin memperbarui data unit: ${org.name} (${org.code}), Kecamatan: ${org.region}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `organizations/${org.id}`);
    throw err;
  }
}

export async function assignPrsToPac(
  prIds: string[],
  targetPac: Organization,
  allOrganizations: Organization[],
  userEmail: string
): Promise<number> {
  const uniqueIds = Array.from(new Set(prIds.filter(Boolean)));
  if (uniqueIds.length === 0) return 0;

  try {
    let updatedCount = 0;
    const chunkSize = 400;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const chunk = uniqueIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      let chunkCount = 0;
      for (const prId of chunk) {
        const pr = allOrganizations.find((o) => o.id === prId && o.type === 'PR');
        if (!pr) continue;
        batch.update(doc(db, 'organizations', pr.id), buildReassignedPrPatch(pr, targetPac));
        chunkCount += 1;
        updatedCount += 1;
      }
      if (chunkCount > 0) {
        await batch.commit();
      }
    }

    if (updatedCount > 0) {
      await recordAuditLog({
        userId: auth.currentUser?.uid || 'super-admin',
        userEmail,
        action: 'ASSIGN_PR_TO_PAC',
        entityType: 'ORGANIZATION',
        entityId: targetPac.id,
        organizationId: targetPac.id,
        details: `Memindahkan ${updatedCount} PR ke bawah naungan ${targetPac.name} (${targetPac.region}): ${uniqueIds.join(', ')}`,
      });
    }

    return updatedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `organizations`);
    throw err;
  }
}

export async function createOrganization(
  org: Omit<Organization, 'id' | 'updatedAt'>,
  userEmail: string
): Promise<string> {
  const prefix = org.type === 'PAC' ? 'pac' : org.type === 'PR' ? 'pr' : 'pc';
  const newId = `${prefix}-${org.code.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString().slice(-4)}`;
  const now = new Date().toISOString();
  const fullOrg = stripUndefined<Organization>({
    ...org,
    id: newId,
    updatedAt: now,
  });
  try {
    await setDoc(doc(db, 'organizations', newId), fullOrg);
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'CREATE_ORGANIZATION',
      entityType: 'ORGANIZATION',
      entityId: newId,
      organizationId: newId,
      details: `Super Admin menambahkan entitas baru: ${fullOrg.name} (${fullOrg.code}) di Kec. ${fullOrg.region}`,
    });
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${newId}`);
    throw err;
  }
}

export async function deleteOrganization(orgId: string, userEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'organizations', orgId));
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'DELETE_ORGANIZATION',
      entityType: 'ORGANIZATION',
      entityId: orgId,
      organizationId: orgId,
      details: `Super Admin menghapus entitas pimpinan: ${orgId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `organizations/${orgId}`);
    throw err;
  }
}

// ==========================================
// KELOLA WILAYAH KECAMATAN (disimpan pada koleksi 'korwils')
// ==========================================

export async function saveKorwil(korwil: KorwilInfo, userEmail: string): Promise<void> {
  try {
    const kRef = doc(db, 'korwils', korwil.id);
    await setDoc(
      kRef,
      stripUndefined({
        ...korwil,
        updatedAt: new Date().toISOString(),
      }),
      { merge: true }
    );

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'SAVE_KECAMATAN',
      entityType: 'KECAMATAN',
      entityId: korwil.id,
      organizationId: ROOT_ORG_ID,
      details: `Super Admin menyimpan data Wilayah Kecamatan: ${korwil.name}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `korwils/${korwil.id}`);
    throw err;
  }
}

export async function renameKorwil(oldName: string, newName: string, userEmail: string): Promise<void> {
  try {
    const korwilsSnap = await getDocs(collection(db, 'korwils'));
    const targetDoc = korwilsSnap.docs.find((d) => d.data().name?.toLowerCase() === oldName.toLowerCase());

    if (targetDoc) {
      await updateDoc(targetDoc.ref, {
        name: newName,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const id = `kec-${newName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
      await setDoc(doc(db, 'korwils', id), {
        id,
        name: newName,
        color: '#10b981',
        description: `Wilayah Kecamatan ${newName}, Kota Pasuruan`,
        updatedAt: new Date().toISOString(),
      });
    }

    const orgsSnap = await getDocs(collection(db, 'organizations'));
    const batch = writeBatch(db);
    let updatedCount = 0;
    orgsSnap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.region === oldName) {
        batch.update(docSnap.ref, { region: newName, updatedAt: new Date().toISOString() });
        updatedCount++;
      }
    });
    if (updatedCount > 0) {
      await batch.commit();
    }

    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'RENAME_KECAMATAN',
      entityType: 'KECAMATAN',
      entityId: oldName,
      organizationId: ROOT_ORG_ID,
      details: `Super Admin mengubah nama Kecamatan "${oldName}" menjadi "${newName}" (${updatedCount} pimpinan disinkronkan).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `korwils/${oldName}`);
    throw err;
  }
}

export async function deleteKorwil(korwilId: string, korwilName: string, userEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'korwils', korwilId));
    await recordAuditLog({
      userId: auth.currentUser?.uid || 'super-admin',
      userEmail,
      action: 'DELETE_KECAMATAN',
      entityType: 'KECAMATAN',
      entityId: korwilId,
      organizationId: ROOT_ORG_ID,
      details: `Super Admin menghapus data Wilayah Kecamatan: ${korwilName} (${korwilId})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `korwils/${korwilId}`);
    throw err;
  }
}
