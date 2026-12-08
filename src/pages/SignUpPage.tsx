import { useState, type FormEvent } from 'react';
import { GoogleMark } from '../components/GoogleMark';
import { loginWithGoogle, signUpAccount } from '../lib/api';
import type { PageKey, UserProfile } from '../types';

interface SignUpPageProps {
  onSignUpSuccess: (message: string) => void;
  onGoogleSignUpSuccess: (user: UserProfile) => void;
  onNavigate: (page: PageKey) => void;
}

export function SignUpPage({
  onSignUpSuccess,
  onGoogleSignUpSuccess,
  onNavigate,
}: SignUpPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('이름은 2자 이상 입력해 주세요.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('올바른 이메일 형식을 입력해 주세요.');
      return;
    }
    if (password.length < 6) {
      setError('비밀번호는 6자 이상으로 입력해 주세요.');
      return;
    }
    if (password !== confirmPassword) {
      setError('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpAccount({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
      onSignUpSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : '회원가입에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const user = await loginWithGoogle();
      onGoogleSignUpSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google 회원가입에 실패했습니다.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-page-margin py-section">
      <article className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md text-light-on-surface">회원가입</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            새 계정을 만들고 학습 상담 챗봇을 시작해 보세요.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="bg-light-error-container/60 border border-light-error/30 rounded px-gutter-md py-2.5 text-body-sm text-light-on-error-container"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">이름</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="이름을 입력하세요"
              autoComplete="name"
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">이메일</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@dodum.kr"
              autoComplete="email"
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">비밀번호</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호를 입력하세요 (6자 이상)"
              autoComplete="new-password"
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">비밀번호 확인</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="비밀번호를 다시 입력하세요"
              autoComplete="new-password"
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-primary text-light-on-primary font-label hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 transition-colors duration-state-change"
          >
            <span className="text-label-lg">{submitting ? '가입 처리 중...' : '회원가입 완료'}</span>
          </button>
        </form>

        <div className="flex items-center gap-gutter-md" aria-hidden="true">
          <div className="flex-1 h-px bg-light-outline-variant" />
          <span className="font-label text-label-sm text-light-on-surface-variant">또는</span>
          <div className="flex-1 h-px bg-light-outline-variant" />
        </div>

        <button
          type="button"
          disabled={submitting || googleLoading}
          onClick={handleGoogleSignUp}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 transition-colors duration-state-change whitespace-nowrap shrink-0"
        >
          <GoogleMark />
          <span className="text-label-lg">
            {googleLoading ? 'Google 계정 연결 중...' : 'Google 계정으로 회원가입'}
          </span>
        </button>

        <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-center gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            이미 계정이 있으신가요?
          </span>
          <a
            href="#login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('login');
            }}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            로그인
          </a>
        </footer>
      </article>
    </main>
  );
}
