import { useEffect, useRef, useState, type FormEvent } from 'react';
import { fetchChatHistory, resetChatHistory, sendChatMessage } from '../lib/api';
import type { ChatMessage, PageKey, UserProfile } from '../types';

interface ChatbotPageProps {
  user: UserProfile | null;
  onNavigate: (page: PageKey) => void;
}

function formatNowKorean(): string {
  const date = new Date();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? '오후' : '오전';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${period} ${hour12}:${minutes}`;
}

export function ChatbotPage({ user, onNavigate }: ChatbotPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    setErrorMessage(null);
    fetchChatHistory()
      .then((res) => {
        if (!active) return;
        setMessages(res.messages);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : '대화 내역을 불러오지 못했습니다.',
        );
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleReset = async () => {
    if (isSending) return;
    setErrorMessage(null);
    try {
      const fresh = await resetChatHistory(user?.name);
      setMessages(fresh);
      inputRef.current?.focus();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '대화를 초기화하지 못했습니다.',
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isSending) return;

    setErrorMessage(null);
    const optimisticUserMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: formatNowKorean(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const result = await sendChatMessage(trimmed);
      const botMsg: ChatMessage = {
        id: `local-bot-${Date.now()}`,
        role: 'model',
        text: result.answer,
        timestamp: result.timestamp || formatNowKorean(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : '서버와의 통신 중 알 수 없는 오류가 발생했습니다.',
      );
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  return (
    <main className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-4 sm:px-page-margin py-gutter-xl gap-gutter-lg">
      {/* Conversation Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              smart_toy
            </span>
          </span>
          <div className="flex flex-col">
            <h1 className="font-title text-title-lg text-light-on-surface">학습 상담 챗봇</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              궁금한 학습 고민이나 상담 내용을 입력해 주세요.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-gutter-md py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              로그인하여 기록 저장
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            disabled={isSending}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-label-md text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-low disabled:opacity-50 transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              refresh
            </span>
            <span>새 상담</span>
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div
          role="alert"
          className="bg-light-error-container/60 border border-light-error/30 rounded-md px-gutter-md py-3 flex items-center justify-between gap-gutter-md text-light-on-error-container"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              error
            </span>
            <p className="font-body text-body-sm break-all">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-label-sm font-semibold underline shrink-0"
          >
            닫기
          </button>
        </div>
      )}

      {/* Conversation Thread */}
      <section
        id="chat-thread"
        aria-label="챗봇 대화 영역"
        className="flex-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg min-h-[520px] max-h-[65vh] overflow-y-auto"
      >
        {loadingHistory ? (
          <div className="flex-1 flex items-center justify-center text-light-on-surface-variant font-body text-body-md">
            대화 내역을 불러오고 있습니다...
          </div>
        ) : (
          <>
            {messages.length === 0 && !isSending && (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-sm text-light-on-surface-variant">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    forum
                  </span>
                </span>
                <p className="font-body text-body-md">
                  궁금한 학습 고민이나 질문을 입력하고 메시지 보내기를 눌러 주세요.
                </p>
              </div>
            )}

            {messages.map((msg) =>
              msg.role === 'model' ? (
                <div key={msg.id} className="flex flex-col items-start gap-gutter-xs max-w-2xl">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                        smart_toy
                      </span>
                    </span>
                    <span className="font-label text-label-md text-light-on-surface">
                      돋움 상담봇
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                  <div className="px-gutter-md py-3 rounded-md bg-light-surface-container-low text-light-on-surface">
                    <p className="font-body text-body-md text-pretty whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="flex flex-col items-end gap-gutter-xs self-end max-w-2xl"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {msg.timestamp}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface">나</span>
                  </div>
                  <div className="px-gutter-md py-3 rounded-md bg-light-primary text-light-on-primary">
                    <p className="font-body text-body-md text-pretty whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  </div>
                </div>
              ),
            )}

            {isSending && (
              <div className="flex flex-col items-start gap-gutter-xs max-w-2xl">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
                    <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                      smart_toy
                    </span>
                  </span>
                  <span className="font-label text-label-md text-light-on-surface">
                    돋움 상담봇
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    응답 대기 중
                  </span>
                </div>
                <div className="px-gutter-md py-3 rounded-md bg-light-surface-container-low text-light-on-surface">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    답변을 불러오고 있습니다...
                  </p>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={threadEndRef} />
      </section>

      {/* Message Input Area */}
      <form
        id="chat-form"
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md"
      >
        <label htmlFor="chat-message-input" className="sr-only">
          상담 메시지 입력
        </label>
        <input
          ref={inputRef}
          id="chat-message-input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isSending}
          placeholder="학습 상담 내용을 입력하세요..."
          autoComplete="off"
          className="flex-1 min-w-0 px-gutter-md py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none disabled:opacity-60 transition-colors duration-state-change"
        />
        <button
          type="submit"
          disabled={isSending || !inputValue.trim()}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-50 transition-colors duration-state-change whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            send
          </span>
          <span className="text-label-lg">{isSending ? '응답 중...' : '메시지 보내기'}</span>
        </button>
      </form>
    </main>
  );
}
