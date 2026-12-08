import { useState } from 'react';
import type { PageKey, UserProfile } from '../types';

interface HeaderProps {
  currentPage: PageKey;
  user: UserProfile | null;
  onNavigate: (page: PageKey) => void;
}

export function Header({ currentPage, user, onNavigate }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (page: PageKey) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  const linkClass = (page: PageKey) =>
    currentPage === page
      ? 'font-label text-label-lg text-light-primary font-semibold whitespace-nowrap shrink-0'
      : 'font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0';

  const signUpClass =
    currentPage === 'signup'
      ? 'inline-flex items-center justify-center px-gutter-md py-2 rounded bg-light-surface-container-lowest border border-light-primary text-light-primary font-label font-semibold transition-colors duration-state-change whitespace-nowrap shrink-0'
      : 'inline-flex items-center justify-center px-gutter-md py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0';

  return (
    <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-6xl mx-auto px-4 sm:px-page-margin h-16 flex items-center justify-between gap-gutter-lg">
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('main');
          }}
          className="inline-flex items-center gap-gutter-sm text-light-on-surface hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
        >
          <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary text-light-on-primary">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              school
            </span>
          </span>
          <span className="font-title text-title-md text-light-on-surface">돋움</span>
        </a>

        {/* Desktop Navigation */}
        <nav aria-label="주 메뉴" className="hidden md:flex items-center gap-gutter-lg">
          <a
            href="#main"
            aria-current={currentPage === 'main' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('main');
            }}
            className={linkClass('main')}
          >
            홈
          </a>
          <a
            href="#chat"
            aria-current={currentPage === 'chat' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('chat');
            }}
            className={linkClass('chat')}
          >
            챗봇상담
          </a>
          <a
            href="#user"
            aria-current={currentPage === 'user' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('user');
            }}
            className={linkClass('user')}
          >
            회원정보 관리
          </a>

          <div className="h-4 w-px bg-light-outline-variant" aria-hidden="true" />

          <a
            href="#login"
            aria-current={currentPage === 'login' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('login');
            }}
            className={linkClass('login')}
          >
            {user ? `${user.name}님` : '로그인'}
          </a>
          <a
            href="#signup"
            aria-current={currentPage === 'signup' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('signup');
            }}
            className={signUpClass}
          >
            <span className="text-label-md">회원가입</span>
          </a>
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {mobileMenuOpen ? 'close' : 'menu'}
          </span>
        </button>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="모바일 주 메뉴"
          className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 flex flex-col gap-2"
        >
          <a
            href="#main"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('main');
            }}
            className={`px-3 py-2.5 rounded ${currentPage === 'main' ? 'bg-light-secondary-container text-light-primary font-semibold' : 'text-light-on-surface-variant'}`}
          >
            홈
          </a>
          <a
            href="#chat"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('chat');
            }}
            className={`px-3 py-2.5 rounded ${currentPage === 'chat' ? 'bg-light-secondary-container text-light-primary font-semibold' : 'text-light-on-surface-variant'}`}
          >
            챗봇상담
          </a>
          <a
            href="#user"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('user');
            }}
            className={`px-3 py-2.5 rounded ${currentPage === 'user' ? 'bg-light-secondary-container text-light-primary font-semibold' : 'text-light-on-surface-variant'}`}
          >
            회원정보 관리
          </a>
          <div className="h-px bg-light-outline-variant my-1" aria-hidden="true" />
          <a
            href="#login"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('login');
            }}
            className={`px-3 py-2.5 rounded ${currentPage === 'login' ? 'bg-light-secondary-container text-light-primary font-semibold' : 'text-light-on-surface-variant'}`}
          >
            {user ? `${user.name}님 (계정 전환)` : '로그인'}
          </a>
          <a
            href="#signup"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('signup');
            }}
            className={`px-3 py-2.5 rounded border text-center ${currentPage === 'signup' ? 'border-light-primary text-light-primary font-semibold' : 'border-light-outline-variant text-light-on-surface'}`}
          >
            회원가입
          </a>
        </nav>
      )}
    </header>
  );
}
