import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { subscribeAuthState } from './lib/api';
import { ChatbotPage } from './pages/ChatbotPage';
import { LoginPage } from './pages/LoginPage';
import { MainPage } from './pages/MainPage';
import { SignUpPage } from './pages/SignUpPage';
import { UserManagementPage } from './pages/UserManagementPage';
import type { PageKey, UserProfile } from './types';

const PAGE_TITLES: Record<PageKey, string> = {
  main: '돋움 — 학습 상담 챗봇 웹 서비스',
  chat: '챗봇 상담 — 돋움',
  user: '회원 정보 관리 — 돋움',
  login: '로그인 — 돋움',
  signup: '회원가입 — 돋움',
};

function parseHashPage(): PageKey {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (raw === 'chat' || raw === 'user' || raw === 'login' || raw === 'signup') {
    return raw;
  }
  return 'main';
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageKey>(() => parseHashPage());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeAuthState((profile) => {
      setUser(profile);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[currentPage];
  }, [currentPage]);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(parseHashPage());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((page: PageKey) => {
    if (page !== 'login') {
      setLoginNotice(null);
    }
    setCurrentPage(page);
    const nextHash = page === 'main' ? '#main' : `#${page}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo(0, 0);
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
        <Header currentPage={currentPage} user={null} onNavigate={navigate} />
        <main className="flex-1 flex items-center justify-center px-4">
          <p className="font-body text-body-md text-light-on-surface-variant">
            로그인 상태를 확인하고 있습니다...
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      <Header currentPage={currentPage} user={user} onNavigate={navigate} />

      {currentPage === 'main' && <MainPage user={user} onNavigate={navigate} />}

      {currentPage === 'chat' && <ChatbotPage user={user} onNavigate={navigate} />}

      {currentPage === 'user' && (
        <UserManagementPage user={user} onUserChange={setUser} onNavigate={navigate} />
      )}

      {currentPage === 'login' && (
        <LoginPage
          noticeMessage={loginNotice}
          onLoginSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setLoginNotice(null);
            navigate('chat');
          }}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'signup' && (
        <SignUpPage
          onSignUpSuccess={(msg) => {
            setLoginNotice(msg);
            setCurrentPage('login');
            window.location.hash = '#login';
            window.scrollTo(0, 0);
          }}
          onGoogleSignUpSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setLoginNotice(null);
            navigate('chat');
          }}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'main' && <Footer onNavigate={navigate} />}
    </div>
  );
}
