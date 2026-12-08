import { useEffect, useState, type FormEvent } from 'react';
import { GoogleMark } from '../components/GoogleMark';
import {
  deleteUserAccount,
  loginWithGoogle,
  logoutAccount,
  updateUserProfile,
} from '../lib/api';
import type { PageKey, UserProfile } from '../types';

interface UserManagementPageProps {
  user: UserProfile | null;
  onUserChange: (user: UserProfile | null) => void;
  onNavigate: (page: PageKey) => void;
}

const PREVIEW_USER: UserProfile = {
  id: 'preview',
  name: '김서연',
  email: 'seoyeon.kim@dodum.kr',
  joinedAt: '2026년 11월 14일',
};

export function UserManagementPage({
  user,
  onUserChange,
  onNavigate,
}: UserManagementPageProps) {
  const displayUser = user ?? PREVIEW_USER;

  const [nameInput, setNameInput] = useState(displayUser.name);
  const [emailInput, setEmailInput] = useState(displayUser.email);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    setNameInput(displayUser.name);
    setEmailInput(displayUser.email);
  }, [displayUser.name, displayUser.email]);

  useEffect(() => {
    if (!showDeleteModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setShowDeleteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDeleteModal, deleting]);

  const handleGoogleConnect = async () => {
    setGoogleConnecting(true);
    setFeedback(null);
    try {
      const loggedIn = await loginWithGoogle();
      onUserChange(loggedIn);
      setFeedback({ type: 'success', text: `${loggedIn.name}님 계정으로 로그인되었습니다.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google 로그인에 실패했습니다.',
      });
    } finally {
      setGoogleConnecting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    onUserChange(null);
    onNavigate('login');
  };

  const handleUpdateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback({
        type: 'error',
        text: '회원 정보를 수정하려면 먼저 로그인해 주세요.',
      });
      return;
    }

    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();
    if (cleanName.length < 2) {
      setFeedback({ type: 'error', text: '이름은 2자 이상 입력해 주세요.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: 'error', text: '올바른 이메일 형식을 입력해 주세요.' });
      return;
    }

    setSaving(true);
    try {
      const updated = await updateUserProfile({ name: cleanName, email: cleanEmail });
      onUserChange(updated);
      setFeedback({ type: 'success', text: '회원 정보가 성공적으로 수정되었습니다.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : '회원 정보 수정에 실패했습니다.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!user) {
      setShowDeleteModal(false);
      setFeedback({
        type: 'error',
        text: '회원 탈퇴를 진행하려면 먼저 로그인해 주세요.',
      });
      return;
    }
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteUserAccount();
      onUserChange(null);
      setShowDeleteModal(false);
      onNavigate('signup');
    } catch (err) {
      setShowDeleteModal(false);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : '계정 삭제 중 오류가 발생했습니다.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-page-margin py-section flex flex-col gap-gutter-xl">
      {/* Page Title */}
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          회원 정보 관리
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          등록된 회원 정보를 확인하고 수정하거나 계정을 관리할 수 있습니다.
        </p>
      </div>

      {/* Unauthenticated Preview Notice */}
      {!user && (
        <div className="bg-light-secondary-container/70 border border-light-primary/20 rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <p className="font-body text-body-sm text-light-on-secondary-container">
            로그인 후 실제 회원 정보를 확인하고 수정·탈퇴할 수 있습니다.
          </p>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleGoogleConnect}
              disabled={googleConnecting}
              className="inline-flex items-center gap-2 px-gutter-md py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-label-md font-label hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0"
            >
              <GoogleMark />
              <span>{googleConnecting ? '연결 중...' : 'Google 로그인'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md font-label hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
            >
              이메일 로그인
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-md px-gutter-md py-3 border flex items-center gap-gutter-sm ${
            feedback.type === 'success'
              ? 'bg-accent-subtle border-light-primary/30 text-light-on-secondary-container'
              : 'bg-light-error-container/60 border-light-error/30 text-light-on-error-container'
          }`}
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            {feedback.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span className="font-body text-body-sm">{feedback.text}</span>
        </div>
      )}

      {/* Section 1: User Information Display Area */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-lg text-light-on-surface">기본 회원 정보</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {user ? '현재 로그인된 계정의 정보입니다.' : '예시 회원 계정의 정보입니다.'}
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded border border-light-outline-variant text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0"
              >
                로그아웃
              </button>
            )}
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                person
              </span>
            </span>
          </div>
        </header>

        <dl className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs p-gutter-md rounded bg-light-surface-container-low">
            <dt className="font-label text-label-sm text-light-on-surface-variant">이름</dt>
            <dd className="font-body text-body-lg text-light-on-surface font-medium">
              {displayUser.name}
            </dd>
          </div>
          <div className="flex flex-col gap-gutter-xs p-gutter-md rounded bg-light-surface-container-low">
            <dt className="font-label text-label-sm text-light-on-surface-variant">이메일</dt>
            <dd className="font-body text-body-lg text-light-on-surface font-medium break-all">
              {displayUser.email}
            </dd>
          </div>
          <div className="flex flex-col gap-gutter-xs p-gutter-md rounded bg-light-surface-container-low md:col-span-2">
            <dt className="font-label text-label-sm text-light-on-surface-variant">가입일</dt>
            <dd className="font-body text-body-md text-light-on-surface tabular-nums">
              {displayUser.joinedAt}
            </dd>
          </div>
        </dl>
      </article>

      {/* Section 2: User Information Management Area */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
        <header className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
          <h2 className="font-title text-title-lg text-light-on-surface">회원 정보 수정</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            변경을 원하는 항목을 수정한 뒤 저장 버튼을 눌러주세요.
          </p>
        </header>

        <form onSubmit={handleUpdateSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">이름</span>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">이메일</span>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full px-gutter-md py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
            />
          </label>

          <footer className="pt-gutter-sm flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="text-label-lg">{saving ? '저장 중...' : '정보 수정하기'}</span>
            </button>
          </footer>
        </form>
      </article>

      {/* Section 3: Visually Distinct Account Deletion Area */}
      <article
        aria-label="계정 삭제 영역"
        className="bg-light-error-container/40 border border-light-error/30 rounded-md p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-col gap-gutter-xs max-w-md">
          <div className="flex items-center gap-gutter-xs text-light-on-error-container">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              warning
            </span>
            <h2 className="font-title text-title-md text-light-on-error-container">계정 삭제</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-error-container text-balance">
            회원 탈퇴 시 계정 정보가 삭제되며, 일반 정보 수정 작업과 별도로 진행됩니다.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowDeleteModal(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-error-container border border-light-error/40 text-light-on-error-container font-label hover:bg-light-error hover:text-light-on-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error focus-visible:ring-offset-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
        >
          <span className="text-label-lg">회원 탈퇴</span>
        </button>
      </article>

      {/* Accessible Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-tertiary/50 px-4"
        >
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-lg">
            <div className="flex items-center gap-gutter-sm text-light-error">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                warning
              </span>
              <h3 id="delete-modal-title" className="font-title text-title-lg text-light-on-surface">
                정말 탈퇴하시겠습니까?
              </h3>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              계정을 삭제하면 저장된 회원 정보와 학습 상담 대화 내역이 영구적으로 삭제되며 복구할 수 없습니다.
            </p>
            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="px-gutter-md py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
              >
                취소
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="px-gutter-md py-2 rounded bg-light-error text-light-on-error text-label-md font-label hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {deleting ? '탈퇴 처리 중...' : '탈퇴 확인'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
