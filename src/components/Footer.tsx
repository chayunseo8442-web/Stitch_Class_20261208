import type { PageKey } from '../types';

interface FooterProps {
  onNavigate: (page: PageKey) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-light-outline-variant bg-light-surface-container-low py-gutter-lg px-4 sm:px-page-margin">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          돋움 학습 상담 챗봇 웹 서비스
        </span>
        <div className="flex items-center gap-gutter-lg">
          <a
            href="#login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('login');
            }}
            className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            로그인
          </a>
          <a
            href="#signup"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('signup');
            }}
            className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            회원가입
          </a>
        </div>
      </div>
    </footer>
  );
}
