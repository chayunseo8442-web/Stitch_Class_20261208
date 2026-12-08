import type { PageKey, UserProfile } from '../types';

interface MainPageProps {
  user: UserProfile | null;
  onNavigate: (page: PageKey) => void;
}

export function MainPage({ user, onNavigate }: MainPageProps) {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-page-margin py-section">
      <div className="max-w-5xl w-full flex flex-col items-center text-center gap-gutter-xl">
        <div className="inline-flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container">
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            forum
          </span>
          <span className="font-label text-label-md">온라인 학습 상담 챗봇 서비스</span>
        </div>

        <div className="flex flex-col items-center gap-gutter-md">
          <h1 className="font-bithumb-italic text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            학습 고민이 생길때, 바로 묻고 답을 찾는 상담 챗봇
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
           파이썬 학습 방향 설정부터 공부 습관 점검까지, 돋움 학습 상담 챗봇과 대화를 나누며 나에게 맞는 학습 해답을 차분하게 정리해 보세요.
          </p>
        </div>

        {/* Primary CTA & Secondary Account Links */}
        <div className="flex flex-wrap items-center justify-center gap-gutter-md">
          {/* From Uiverse.io by Galahhad - https://uiverse.io/Galahhad/ancient-emu-61 | MIT License, Copyright (c) Galahhad (Galahad) */}
          <a
            href="#chat"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('chat');
            }}
            className="uiverse-chitchat-btn rounded whitespace-nowrap shrink-0"
          >
            <span className="uiverse-chitchat-label">학습 상담 시작하기</span>
          </a>

          <a
            href={user ? '#chat' : '#login'}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(user ? 'chat' : 'login');
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="text-label-lg">
              {user ? `${user.name}님, 상담 이어하기` : '로그인하고 이어서 상담하기'}
            </span>
          </a>
        </div>

        {/* Minimal Conversation Preview Card */}
        <article className="w-full max-w-2xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md text-left">
          <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  smart_toy
                </span>
              </span>
              <span className="font-label text-label-lg text-light-on-surface">돋움 상담봇</span>
            </div>
            <span className="font-label text-label-sm text-light-on-surface-variant">상담 예시</span>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            <div className="self-end max-w-md px-gutter-md py-2.5 rounded-md bg-light-primary text-light-on-primary">
              <p className="font-body text-body-md text-pretty">
                시험 기간이 얼마 남지 않았는데 복습 계획을 어떻게 세우면 좋을까요?
              </p>
            </div>
            <div className="self-start max-w-lg px-gutter-md py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface">
              <p className="font-body text-body-md text-pretty">
                남은 일수를 기준으로 핵심 과목부터 우선순위를 정하고, 하루 복습 분량을 짧게 나누어 점검해 보는 것을 권장합니다. 현재 가장 고민되는 과목을 알려주시겠어요?
              </p>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
