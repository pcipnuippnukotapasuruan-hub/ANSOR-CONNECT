import React, { useState, useEffect, useMemo } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { FeedbackProvider } from './context/FeedbackContext.tsx';
import { collection, doc, onSnapshot, query, limit } from 'firebase/firestore';
import { db } from './lib/firebase.ts';
import {
  Member,
  Alumni,
  Program,
  Letter,
  TalentProfile,
  Partner,
  Opportunity,
  News,
} from './types/index.ts';
import { ANSOR_LOGO_PATH } from './data/organizationsData.ts';
import { seedInitialFirestoreData } from './lib/dataService.ts';
import { formatRoleLabel } from './lib/orgUtils.ts';
import { buildLiveNotifications } from './lib/notificationUtils.ts';

import { Navbar } from './components/layout/Navbar.tsx';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { NotificationDrawer } from './components/layout/NotificationDrawer.tsx';
import { LoginView } from './components/auth/LoginView.tsx';

import { OverviewDashboard } from './components/dashboard/OverviewDashboard.tsx';
import { MembersModule } from './components/members/MembersModule.tsx';
import { AlumniModule } from './components/alumni/AlumniModule.tsx';
import { ProgramsModule } from './components/programs/ProgramsModule.tsx';
import { SmartLetterModule } from './components/letters/SmartLetterModule.tsx';
import { TalentConnectModule } from './components/talent/TalentConnectModule.tsx';
import { MediaCenterModule } from './components/media/MediaCenterModule.tsx';
import { SettingsModule } from './components/settings/SettingsModule.tsx';
import { SuperAdminPage } from './components/admin/SuperAdminPage.tsx';
import { SuperAdminBranchBanner } from './components/common/SuperAdminBranchBanner.tsx';
import { BranchApprovalBanner } from './components/common/BranchApprovalBanner.tsx';
import { PendingApprovalView } from './components/auth/PendingApprovalView.tsx';
import { PublicKtaVerifyView } from './components/members/PublicKtaVerifyView.tsx';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'Terjadi kesalahan sistem.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ANSOR CONNECT Runtime Boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-6 text-center space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">Kendala Sinkronisasi Sistem</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aplikasi mengalami gangguan saat memproses data: <span className="font-mono">{this.state.errorMessage}</span>
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const {
    currentUser,
    userProfile,
    isSuperAdmin,
    isActualSuperAdmin,
    isPcAdmin,
    isApproved,
    activeOrgId,
    allOrganizations,
    pendingUserApprovals,
    pendingBranchApprovals,
    overrideRole,
    setOverrideRole,
    loading: authLoading,
  } = useAuth();

  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [ktaVerifyToken, setKtaVerifyToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('kta');
  });

  const [members, setMembers] = useState<Member[]>([]);
  const [alumni, setAlumni] = useState<Alumni[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [talents, setTalents] = useState<TalentProfile[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [newsList, setNewsList] = useState<News[]>([]);
  const [demoPurged, setDemoPurged] = useState<boolean>(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);

  useEffect(() => {
    if (!currentUser?.uid || typeof window === 'undefined') {
      setReadNotifIds([]);
      return;
    }
    try {
      const saved = window.localStorage.getItem(`ansor_read_notifs_${currentUser.uid}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setReadNotifIds(parsed);
      }
    } catch {
      setReadNotifIds([]);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    if (currentUser && (isActualSuperAdmin || isPcAdmin)) {
      seedInitialFirestoreData().catch((err) => {
        console.warn('Initial Firestore seed status:', err);
      });
    }
  }, [currentUser, isActualSuperAdmin, isPcAdmin]);

  useEffect(() => {
    if (!currentUser || (!isApproved && !isActualSuperAdmin)) {
      setMembers([]);
      setAlumni([]);
      setPrograms([]);
      setLetters([]);
      setTalents([]);
      setPartners([]);
      setOpportunities([]);
      setNewsList([]);
      setDemoPurged(false);
      return;
    }

    const unsubMembers = onSnapshot(
      query(collection(db, 'members'), limit(500)),
      (snapshot) => {
        setMembers(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Member)));
      },
      (err) => console.warn('Realtime members listener info:', err)
    );

    const unsubAlumni = onSnapshot(
      query(collection(db, 'alumni'), limit(500)),
      (snapshot) => {
        setAlumni(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Alumni)));
      },
      (err) => console.warn('Realtime alumni listener info:', err)
    );

    const unsubPrograms = onSnapshot(
      query(collection(db, 'programs'), limit(500)),
      (snapshot) => {
        setPrograms(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Program)));
      },
      (err) => console.warn('Realtime programs listener info:', err)
    );

    const unsubLetters = onSnapshot(
      query(collection(db, 'letters'), limit(500)),
      (snapshot) => {
        setLetters(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Letter)));
      },
      (err) => console.warn('Realtime letters listener info:', err)
    );

    const unsubTalents = onSnapshot(
      query(collection(db, 'talentProfiles'), limit(500)),
      (snapshot) => {
        setTalents(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TalentProfile)));
      },
      (err) => console.warn('Realtime talents listener info:', err)
    );

    const unsubPartners = onSnapshot(
      query(collection(db, 'partners'), limit(500)),
      (snapshot) => {
        setPartners(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Partner)));
      },
      (err) => console.warn('Realtime partners listener info:', err)
    );

    const unsubOpportunities = onSnapshot(
      query(collection(db, 'opportunities'), limit(500)),
      (snapshot) => {
        setOpportunities(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Opportunity)));
      },
      (err) => console.warn('Realtime opportunities listener info:', err)
    );

    const unsubNews = onSnapshot(
      query(collection(db, 'news'), limit(500)),
      (snapshot) => {
        setNewsList(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as News)));
      },
      (err) => console.warn('Realtime news listener info:', err)
    );

    const unsubDemoConfig = onSnapshot(
      doc(db, 'systemSettings', 'demoConfig'),
      (snap) => {
        setDemoPurged(Boolean(snap.exists() && snap.data()?.demoPurged === true));
      },
      (err) => console.warn('Realtime demoConfig listener info:', err)
    );

    return () => {
      unsubMembers();
      unsubAlumni();
      unsubPrograms();
      unsubLetters();
      unsubTalents();
      unsubPartners();
      unsubOpportunities();
      unsubNews();
      unsubDemoConfig();
    };
  }, [currentUser, isApproved, isActualSuperAdmin]);

  const notifications = useMemo(
    () =>
      buildLiveNotifications({
        letters,
        programs,
        newsList,
        pendingUserApprovals,
        pendingBranchApprovals,
        isSuperAdmin,
        isPcAdmin,
        activeOrgId,
        organizations: allOrganizations,
        readIds: new Set(readNotifIds),
      }),
    [
      letters,
      programs,
      newsList,
      pendingUserApprovals,
      pendingBranchApprovals,
      isSuperAdmin,
      isPcAdmin,
      activeOrgId,
      allOrganizations,
      readNotifIds,
    ]
  );

  const persistReadIds = (nextIds: string[]) => {
    setReadNotifIds(nextIds);
    if (currentUser?.uid && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          `ansor_read_notifs_${currentUser.uid}`,
          JSON.stringify(nextIds.slice(-100))
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const handleMarkAsRead = (id: string) => {
    if (!readNotifIds.includes(id)) {
      persistReadIds([...readNotifIds, id]);
    }
  };

  const handleMarkAllAsRead = () => {
    const allIds = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    persistReadIds(allIds);
  };

  const handleEnterPortalFromKta = () => {
    setKtaVerifyToken(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('kta');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  if (ktaVerifyToken) {
    return (
      <PublicKtaVerifyView
        ktaQueryToken={ktaVerifyToken}
        onEnterPortal={handleEnterPortalFromKta}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 flex flex-col items-center justify-center p-6 text-white space-y-5">
        <div className="w-20 h-20 rounded-2xl p-1.5 bg-white shadow-2xl flex items-center justify-center">
          <img
            src={ANSOR_LOGO_PATH}
            alt="Logo GP ANSOR"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="text-center space-y-1">
          <h1 className="font-extrabold text-lg tracking-wider">ANSOR CONNECT</h1>
          <p className="text-xs text-emerald-300 font-medium">
            Memverifikasi otorisasi & menyinkronkan data PC GP ANSOR Kota Pasuruan...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  if (!isApproved && !isActualSuperAdmin) {
    return <PendingApprovalView />;
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <OverviewDashboard
            members={members}
            alumni={alumni}
            programs={programs}
            letters={letters}
            talents={talents}
            news={newsList}
            demoPurged={demoPurged}
            onNavigate={setActiveModule}
          />
        );
      case 'members':
        return <MembersModule members={members} />;
      case 'alumni':
        return <AlumniModule alumni={alumni} />;
      case 'programs':
        return <ProgramsModule programs={programs} />;
      case 'letters':
        return <SmartLetterModule letters={letters} />;
      case 'talent':
        return (
          <TalentConnectModule
            talents={talents}
            partners={partners}
            opportunities={opportunities}
          />
        );
      case 'media':
        return <MediaCenterModule newsList={newsList} />;
      case 'settings':
        return <SettingsModule members={members} demoPurged={demoPurged} />;
      case 'superadmin':
        return isSuperAdmin ? (
          <SuperAdminPage />
        ) : (
          <OverviewDashboard
            members={members}
            alumni={alumni}
            programs={programs}
            letters={letters}
            talents={talents}
            news={newsList}
            demoPurged={demoPurged}
            onNavigate={setActiveModule}
          />
        );
      default:
        return (
          <OverviewDashboard
            members={members}
            alumni={alumni}
            programs={programs}
            letters={letters}
            talents={talents}
            news={newsList}
            demoPurged={demoPurged}
            onNavigate={setActiveModule}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        currentModule={activeModule}
        onSelectModule={setActiveModule}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {isActualSuperAdmin && overrideRole && (
          <div className="bg-slate-900 text-white px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-amber-400/40">
            <span>
              Mode Simulasi Role Aktif:{' '}
              <strong className="text-amber-300">{formatRoleLabel(overrideRole)}</strong>
            </span>
            <button
              type="button"
              onClick={() => setOverrideRole(null)}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Akhiri Simulasi Role
            </button>
          </div>
        )}

        <Navbar
          onToggleSidebar={() => setIsSidebarOpen(true)}
          activeModule={activeModule}
          onOpenNotifications={() => setIsNotifOpen(true)}
          unreadCount={unreadCount}
        />

        <SuperAdminBranchBanner />

        <main className="flex-1 px-4 lg:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          <BranchApprovalBanner />
          {renderModule()}
        </main>

        <footer className="border-t border-slate-200 bg-white py-4 px-4 lg:px-8 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="font-medium text-slate-600">
              © 2026{' '}
              <span className="font-bold text-emerald-900">
                ANSOR CONNECT — PC GP ANSOR Kota Pasuruan
              </span>
              . Platform Terintegrasi 4 PAC &amp; 34 PR Kelurahan.
            </p>
            <p className="text-slate-400 font-medium">
              User: {userProfile?.email} ({formatRoleLabel(userProfile?.role)})
            </p>
          </div>
        </footer>
      </div>

      <NotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        onNavigate={setActiveModule}
      />
    </div>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <FeedbackProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </FeedbackProvider>
    </AppErrorBoundary>
  );
}

export default App;
