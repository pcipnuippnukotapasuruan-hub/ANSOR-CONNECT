import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  onSnapshot,
  collection,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase.ts';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors.ts';
import {
  UserProfile,
  UserRole,
  UserStatus,
  OrgType,
  Organization,
  KorwilInfo,
  BranchAccount,
} from '../types/index.ts';
import {
  INITIAL_ORGANIZATIONS,
  DEFAULT_WILAYAH_LIST,
  ROOT_ORG_ID,
} from '../data/organizationsData.ts';
import {
  generateDefaultBranchAccounts,
  stripUndefined,
  approveUserRegistration as apiApproveUser,
  rejectUserRegistration as apiRejectUser,
  updateUserRequestData as apiUpdateUserRequest,
  saveOrganization as apiSaveOrg,
  createOrganization as apiCreateOrg,
  deleteOrganization as apiDeleteOrg,
  saveKorwil as apiSaveKorwil,
  renameKorwil as apiRenameKorwil,
  deleteKorwil as apiDeleteKorwil,
} from '../lib/dataService.ts';
import { normalizeUserRole } from '../lib/orgUtils.ts';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  isSuperAdmin: boolean;
  isActualSuperAdmin: boolean;
  isPcAdmin: boolean;
  isPwAdmin: boolean; // alias for backwards compatibility
  isApproved: boolean;
  isViewingAsBranch: boolean;
  activeOrgId: string;
  setActiveOrgId: (orgId: string) => void;
  resetToRootView: () => void;
  resetToPwView: () => void; // alias for backwards compatibility
  currentOrganization: Organization;
  overrideRole: UserRole | null;
  setOverrideRole: (role: UserRole | null) => void;
  allOrganizations: Organization[];
  allKorwils: KorwilInfo[];
  branchAccounts: BranchAccount[];
  pendingBranchApprovals: BranchAccount[];
  allUsers: UserProfile[];
  pendingUserApprovals: UserProfile[];
  approveUser: (userId: string, role: UserRole, organizationId: string, orgName: string, orgLevel: OrgType) => Promise<void>;
  rejectUser: (userId: string, reason: string) => Promise<void>;
  updateMyRequest: (updates: { phone?: string; requestedOrgId?: string; requestedOrgName?: string; requestedNote?: string }) => Promise<void>;
  saveOrg: (org: Organization) => Promise<void>;
  createOrg: (org: Omit<Organization, 'id' | 'updatedAt'>) => Promise<string>;
  deleteOrg: (orgId: string) => Promise<void>;
  saveKorwilAction: (korwil: KorwilInfo) => Promise<void>;
  renameKorwilAction: (oldName: string, newName: string) => Promise<void>;
  deleteKorwilAction: (korwilId: string, korwilName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const SUPER_ADMIN_EMAILS = [
  'pcipnuippnukotapasuruan@gmail.com',
  'thoriqalamsah123@gmail.com',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeOrgId, setActiveOrgIdState] = useState<string>(ROOT_ORG_ID);
  const [overrideRole, setOverrideRole] = useState<UserRole | null>(null);
  const [branchAccounts, setBranchAccounts] = useState<BranchAccount[]>(generateDefaultBranchAccounts());
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>(INITIAL_ORGANIZATIONS);
  const [korwils, setKorwils] = useState<KorwilInfo[]>(DEFAULT_WILAYAH_LIST);

  const branchAccountsRef = useRef<BranchAccount[]>(branchAccounts);
  useEffect(() => {
    branchAccountsRef.current = branchAccounts;
  }, [branchAccounts]);

  // Authenticated-only Firestore listeners for organizations and korwils
  useEffect(() => {
    if (!currentUser) {
      setOrganizations(INITIAL_ORGANIZATIONS);
      setKorwils(DEFAULT_WILAYAH_LIST);
      setBranchAccounts(generateDefaultBranchAccounts());
      setAllUsers([]);
      return;
    }

    const unsubOrgs = onSnapshot(
      collection(db, 'organizations'),
      (snap) => {
        if (!snap.empty) {
          const orgs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Organization));
          const hasAnsorRoot = orgs.some((o) => o.id === ROOT_ORG_ID);
          setOrganizations(hasAnsorRoot ? orgs : INITIAL_ORGANIZATIONS);
        } else {
          setOrganizations(INITIAL_ORGANIZATIONS);
        }
      },
      (err) => console.warn('Realtime organizations listener:', err)
    );

    const unsubKorwils = onSnapshot(
      collection(db, 'korwils'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as KorwilInfo));
          const hasKecamatan = list.some((k) => k.id.startsWith('kec-'));
          setKorwils(hasKecamatan ? list : DEFAULT_WILAYAH_LIST);
        } else {
          setKorwils(DEFAULT_WILAYAH_LIST);
        }
      },
      (err) => console.warn('Realtime korwils listener:', err)
    );

    return () => {
      unsubOrgs();
      unsubKorwils();
    };
  }, [currentUser]);

  const actualEmailForScope = (currentUser?.email || '').toLowerCase();
  const isBootstrappedSuperAdminScope = SUPER_ADMIN_EMAILS.includes(actualEmailForScope);
  const isProfileApprovedScope =
    isBootstrappedSuperAdminScope ||
    userProfile?.role === 'SUPER_ADMIN' ||
    userProfile?.status === 'approved' ||
    userProfile?.status === 'active';

  // Scoped branchAccounts listener: full collection only for approved users, own email query for pending users
  useEffect(() => {
    if (!currentUser) return;

    const branchQuery = isProfileApprovedScope
      ? collection(db, 'branchAccounts')
      : actualEmailForScope
      ? query(collection(db, 'branchAccounts'), where('email', '==', actualEmailForScope))
      : null;

    if (!branchQuery) return;

    const unsubBranchAccounts = onSnapshot(
      branchQuery,
      (snap) => {
        if (!snap.empty) {
          const accounts = snap.docs.map((d) => ({ id: d.id, ...d.data() } as BranchAccount));
          setBranchAccounts(accounts);
        } else if (isProfileApprovedScope) {
          setBranchAccounts(generateDefaultBranchAccounts());
        }
      },
      (err) => console.warn('Realtime branchAccounts listener:', err)
    );

    return () => {
      unsubBranchAccounts();
    };
  }, [currentUser, isProfileApprovedScope, actualEmailForScope]);

  const canReadAllUsers =
    isBootstrappedSuperAdminScope ||
    userProfile?.role === 'SUPER_ADMIN' ||
    userProfile?.role === 'ADMIN_PC' ||
    userProfile?.role === 'PENGURUS_PC';

  useEffect(() => {
    if (!currentUser || !canReadAllUsers) {
      setAllUsers([]);
      return;
    }

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        if (!snapshot.empty) {
          const users = snapshot.docs.map((d) => {
            const raw = d.data() as UserProfile;
            return { ...raw, uid: d.id, role: normalizeUserRole(raw.role) };
          });
          setAllUsers(users);
        } else {
          setAllUsers([]);
        }
      },
      (err) => console.warn('Realtime users listener:', err)
    );

    return () => {
      unsubUsers();
    };
  }, [currentUser, canReadAllUsers]);

  // Single auth state subscription with proper nested profile listener cleanup
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setCurrentUser(user);
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userDocSnap = await getDoc(userDocRef);

          const userEmail = (user.email || '').trim().toLowerCase();
          const isBootstrappedSuperAdmin = Boolean(userEmail && SUPER_ADMIN_EMAILS.includes(userEmail));

          let matchingBranchAcc: BranchAccount | undefined;
          if (userEmail) {
            try {
              const branchSnap = await getDocs(
                query(collection(db, 'branchAccounts'), where('email', '==', userEmail))
              );
              const liveAcc = branchSnap.docs
                .map((d) => ({ id: d.id, ...d.data() } as BranchAccount))
                .find((acc) => acc.status === 'approved');
              if (liveAcc) {
                matchingBranchAcc = liveAcc;
              }
            } catch {
              // Fallback cleanly to local branch accounts list
            }
          }
          if (!matchingBranchAcc) {
            matchingBranchAcc = branchAccountsRef.current.find(
              (acc) => acc.email.toLowerCase() === userEmail && acc.status === 'approved'
            );
          }

          if (!userDocSnap.exists()) {
            let initialRole: UserRole = 'GUEST';
            let initialOrgId = 'pending';
            let initialOrgName = 'Menunggu Persetujuan Admin PC';
            let initialOrgLevel: OrgType = 'PAC';
            let initialStatus: UserStatus = 'pending_approval';

            if (isBootstrappedSuperAdmin) {
              initialRole = 'SUPER_ADMIN';
              initialOrgId = ROOT_ORG_ID;
              initialOrgName = 'PC GP ANSOR Kota Pasuruan';
              initialOrgLevel = 'PC';
              initialStatus = 'active';
            } else if (matchingBranchAcc) {
              const matchedOrg = INITIAL_ORGANIZATIONS.find((o) => o.id === matchingBranchAcc.organizationId);
              initialRole = normalizeUserRole(matchingBranchAcc.role);
              initialOrgId = matchingBranchAcc.organizationId;
              initialOrgName = matchingBranchAcc.organizationName;
              initialOrgLevel = matchedOrg?.type || (matchingBranchAcc.organizationId.startsWith('pr-') ? 'PR' : 'PAC');
              initialStatus = 'approved';
            }

            const newProfile: UserProfile = stripUndefined({
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || user.email?.split('@')[0] || 'Pengurus GP Ansor',
              photoURL: user.photoURL || undefined,
              role: initialRole,
              organizationId: initialOrgId,
              organizationName: initialOrgName,
              organizationLevel: initialOrgLevel,
              status: initialStatus,
              branchAccountId: matchingBranchAcc?.id,
              requestedOrgId: matchingBranchAcc ? matchingBranchAcc.organizationId : 'pac-panggungrejo',
              requestedOrgName: matchingBranchAcc ? matchingBranchAcc.organizationName : 'PAC GP ANSOR Panggungrejo',
              requestedRole: matchingBranchAcc ? normalizeUserRole(matchingBranchAcc.role) : 'PENGURUS_PAC',
              requestedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });

            await setDoc(
              userDocRef,
              stripUndefined({
                ...newProfile,
                serverCreatedAt: serverTimestamp(),
                serverUpdatedAt: serverTimestamp(),
              })
            );

            setUserProfile(newProfile);
            setActiveOrgIdState(initialOrgId === 'pending' ? ROOT_ORG_ID : initialOrgId);
          } else {
            const rawData = userDocSnap.data() as UserProfile;
            const data: UserProfile = {
              ...rawData,
              role: normalizeUserRole(rawData.role),
            };

            // Normalize legacy IPNU org IDs for bootstrapped admin or matching accounts
            if (isBootstrappedSuperAdmin) {
              if (
                data.role !== 'SUPER_ADMIN' ||
                data.organizationId !== ROOT_ORG_ID ||
                (data.status !== 'active' && data.status !== 'approved')
              ) {
                data.role = 'SUPER_ADMIN';
                data.status = 'active';
                data.organizationId = ROOT_ORG_ID;
                data.organizationName = 'PC GP ANSOR Kota Pasuruan';
                data.organizationLevel = 'PC';
                await setDoc(
                  userDocRef,
                  {
                    role: 'SUPER_ADMIN',
                    status: 'active',
                    organizationId: ROOT_ORG_ID,
                    organizationName: 'PC GP ANSOR Kota Pasuruan',
                    organizationLevel: 'PC',
                  },
                  { merge: true }
                );
              }
            } else if (matchingBranchAcc) {
              const matchedOrg = INITIAL_ORGANIZATIONS.find((o) => o.id === matchingBranchAcc.organizationId);
              const targetLevel: OrgType = matchedOrg?.type || (matchingBranchAcc.organizationId.startsWith('pr-') ? 'PR' : 'PAC');
              const targetRole = normalizeUserRole(matchingBranchAcc.role);

              if (
                data.organizationId !== matchingBranchAcc.organizationId ||
                data.role !== targetRole ||
                (data.status !== 'approved' && data.status !== 'active')
              ) {
                data.organizationId = matchingBranchAcc.organizationId;
                data.organizationName = matchingBranchAcc.organizationName;
                data.organizationLevel = targetLevel;
                data.role = targetRole;
                data.status = 'approved';
                data.branchAccountId = matchingBranchAcc.id;
                await setDoc(
                  userDocRef,
                  {
                    organizationId: matchingBranchAcc.organizationId,
                    organizationName: matchingBranchAcc.organizationName,
                    organizationLevel: targetLevel,
                    role: targetRole,
                    status: 'approved',
                    branchAccountId: matchingBranchAcc.id,
                    updatedAt: new Date().toISOString(),
                  },
                  { merge: true }
                );
              }
            } else {
              if (data.status !== 'approved' && data.status !== 'active') {
                if (data.status !== 'rejected') {
                  data.status = 'pending_approval';
                  data.role = 'GUEST';
                }
              } else if (!data.approvedBy && data.role === 'PENGURUS_PC' && !SUPER_ADMIN_EMAILS.includes(userEmail)) {
                data.status = 'pending_approval';
                data.role = 'GUEST';
                data.organizationId = 'pending';
                data.organizationName = 'Menunggu Persetujuan Admin PC';
                await setDoc(
                  userDocRef,
                  {
                    status: 'pending_approval',
                    role: 'GUEST',
                    organizationId: 'pending',
                    organizationName: 'Menunggu Persetujuan Admin PC',
                  },
                  { merge: true }
                );
              }
            }

            setUserProfile(data);
            setActiveOrgIdState(
              data.organizationId && data.organizationId !== 'pending' && data.organizationId !== 'pw-jatim'
                ? data.organizationId
                : ROOT_ORG_ID
            );
          }

          unsubProfile = onSnapshot(
            userDocRef,
            (snap) => {
              if (snap.exists()) {
                const rawLive = snap.data() as UserProfile;
                const liveData: UserProfile = {
                  ...rawLive,
                  role: normalizeUserRole(rawLive.role),
                };
                setUserProfile(liveData);
                if (liveData.organizationId && liveData.organizationId !== 'pending' && liveData.organizationId !== 'pw-jatim') {
                  setActiveOrgIdState(liveData.organizationId);
                }
              }
            },
            (err) => console.error('Error listening to user profile:', err)
          );

        } catch (error) {
          console.error('Auth profile sync error:', error);
        } finally {
          setLoading(false);
        }
      } else {
        setUserProfile(null);
        setOverrideRole(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const loginWithGoogle = async () => {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await fbSignOut(auth);
      setUserProfile(null);
      setCurrentUser(null);
      setOverrideRole(null);
      setActiveOrgIdState(ROOT_ORG_ID);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const actualEmail = (currentUser?.email || '').toLowerCase();
  const baseRole = normalizeUserRole(userProfile?.role);
  const isActualSuperAdmin = baseRole === 'SUPER_ADMIN' || SUPER_ADMIN_EMAILS.includes(actualEmail);

  // When RBAC Simulator overrideRole is active, derive effective privileges strictly from overrideRole
  const effectiveRole: UserRole = overrideRole || (isActualSuperAdmin ? 'SUPER_ADMIN' : baseRole);
  const isSuperAdmin = overrideRole ? overrideRole === 'SUPER_ADMIN' : isActualSuperAdmin;
  const isPcAdmin = isSuperAdmin || effectiveRole === 'ADMIN_PC' || effectiveRole === 'PENGURUS_PC';
  const isApproved = isActualSuperAdmin || userProfile?.status === 'approved' || userProfile?.status === 'active';

  const safeActiveOrgId =
    isSuperAdmin || isPcAdmin
      ? activeOrgId
      : userProfile?.organizationId && userProfile.organizationId !== 'pending'
      ? userProfile.organizationId
      : 'pac-panggungrejo';

  const setActiveOrgId = (newOrgId: string) => {
    if (isSuperAdmin || isPcAdmin) {
      setActiveOrgIdState(newOrgId);
    } else {
      console.warn('PAC/Ranting hanya dapat mengelola unitnya sendiri. Perpindahan organisasi ditolak.');
    }
  };

  const resetToRootView = () => {
    setActiveOrgIdState(ROOT_ORG_ID);
  };

  const currentOrganization =
    organizations.find((o) => o.id === safeActiveOrgId) ||
    organizations.find((o) => o.id === ROOT_ORG_ID) ||
    INITIAL_ORGANIZATIONS[0];

  const isViewingAsBranch = (isSuperAdmin || isPcAdmin) && safeActiveOrgId !== ROOT_ORG_ID;

  const pendingBranchApprovals = branchAccounts.filter((acc) => {
    if (acc.status !== 'pending_branch_approval') return false;
    if (isSuperAdmin) return true;
    return acc.organizationId === userProfile?.organizationId;
  });

  const pendingUserApprovals = allUsers.filter((u) => u.status === 'pending_approval');

  const approveUser = async (userId: string, role: UserRole, organizationId: string, orgName: string, orgLevel: OrgType) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiApproveUser(userId, role, organizationId, orgName, orgLevel, adminEmail);
  };

  const rejectUser = async (userId: string, reason: string) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiRejectUser(userId, reason, adminEmail);
  };

  const updateMyRequest = async (updates: { phone?: string; requestedOrgId?: string; requestedOrgName?: string; requestedNote?: string }) => {
    if (!currentUser) return;
    await apiUpdateUserRequest(currentUser.uid, updates);
  };

  const saveOrg = async (org: Organization) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiSaveOrg(org, adminEmail);
  };

  const createOrg = async (org: Omit<Organization, 'id' | 'updatedAt'>) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    return await apiCreateOrg(org, adminEmail);
  };

  const deleteOrg = async (orgId: string) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiDeleteOrg(orgId, adminEmail);
  };

  const saveKorwilAction = async (korwil: KorwilInfo) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiSaveKorwil(korwil, adminEmail);
  };

  const renameKorwilAction = async (oldName: string, newName: string) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiRenameKorwil(oldName, newName, adminEmail);
  };

  const deleteKorwilAction = async (korwilId: string, korwilName: string) => {
    const adminEmail = currentUser?.email || SUPER_ADMIN_EMAILS[0];
    await apiDeleteKorwil(korwilId, korwilName, adminEmail);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile: userProfile ? { ...userProfile, role: effectiveRole } : null,
        loading,
        loginWithGoogle,
        logout,
        isSuperAdmin,
        isActualSuperAdmin,
        isPcAdmin,
        isPwAdmin: isPcAdmin,
        isApproved,
        isViewingAsBranch,
        activeOrgId: safeActiveOrgId,
        setActiveOrgId,
        resetToRootView,
        resetToPwView: resetToRootView,
        currentOrganization,
        overrideRole,
        setOverrideRole,
        allOrganizations: organizations,
        allKorwils: korwils,
        branchAccounts,
        pendingBranchApprovals,
        allUsers,
        pendingUserApprovals,
        approveUser,
        rejectUser,
        updateMyRequest,
        saveOrg,
        createOrg,
        deleteOrg,
        saveKorwilAction,
        renameKorwilAction,
        deleteKorwilAction,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
