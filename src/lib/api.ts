import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { ChatMessage, UserProfile } from '../types';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 50;
const EMAIL_MAX_LENGTH = 120;
const TEXT_MAX_LENGTH = 8000;

function formatKoreanDate(date = new Date()): string {
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function formatKoreanTime(date = new Date()): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? '오후' : '오전';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${period} ${hour12}:${minutes}`;
}

export function getGuestPreviewMessages(): ChatMessage[] {
  return [
    {
      id: 'seed-1',
      role: 'model',
      text: '안녕하세요, 김서연님. 돋움 학습 상담 챗봇입니다. 오늘 어떤 학습 고민이나 계획에 대해 상담하고 싶으신가요?',
      timestamp: '오후 6:24',
    },
    {
      id: 'seed-2',
      role: 'user',
      text: '전공 과목 개념 정리는 끝냈는데, 문제 풀이에 들어가면 시간이 부족해서 자꾸 실수를 해요. 어떻게 연습해야 할까요?',
      timestamp: '오후 6:25',
    },
    {
      id: 'seed-3',
      role: 'model',
      text: '개념 이해가 끝난 상태라면 한 번에 많은 문제를 풀기보다 5~10문제 단위로 시간을 재며 풀이 속도를 점검하는 방법이 효과적입니다. 틀린 문제는 개념 부족인지 시간 압박 때문인지 나누어 기록해 보세요.',
      timestamp: '오후 6:25',
    },
  ];
}

function mapAuthError(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code: unknown }).code);
    switch (code) {
      case 'auth/email-already-in-use':
        return '이미 가입된 이메일 주소입니다.';
      case 'auth/invalid-email':
        return '올바른 이메일 형식을 입력해 주세요.';
      case 'auth/weak-password':
        return '비밀번호는 6자 이상으로 입력해 주세요.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return '이메일 또는 비밀번호가 올바르지 않습니다.';
      case 'auth/too-many-requests':
        return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
      case 'auth/popup-closed-by-user':
        return 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.';
      case 'auth/popup-blocked':
        return '브라우저에서 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.';
      case 'auth/operation-not-allowed':
        return 'Firebase 콘솔(Authentication > Sign-in method)에서 해당 로그인 제공업체를 먼저 활성화해 주세요.';
      case 'auth/unauthorized-domain':
        return '현재 도메인이 Firebase Authentication 승인된 도메인에 등록되어 있지 않습니다.';
      case 'auth/requires-recent-login':
        return '보안을 위해 다시 로그인한 후 회원 탈퇴를 진행해 주세요.';
      default:
        break;
    }
  }
  return err instanceof Error ? err.message : '인증 처리 중 오류가 발생했습니다.';
}

function normalizeName(rawName: string | null | undefined, fallbackEmail: string): string {
  const trimmed = (rawName ?? '').trim();
  if (trimmed.length >= NAME_MIN_LENGTH) {
    return trimmed.slice(0, NAME_MAX_LENGTH);
  }
  const prefix = fallbackEmail.split('@')[0]?.trim() || '학습자';
  return prefix.length >= NAME_MIN_LENGTH ? prefix.slice(0, NAME_MAX_LENGTH) : '돋움 학습자';
}

async function seedInitialGreeting(uid: string, name: string): Promise<void> {
  const msgId = `welcome_${Date.now()}`;
  const path = `users/${uid}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'messages', msgId), {
      userId: uid,
      role: 'model',
      text: `안녕하세요, ${name}님. 돋움 학습 상담 챗봇입니다. 오늘 어떤 학습 고민이나 계획에 대해 상담하고 싶으신가요?`,
      timestampLabel: formatKoreanTime(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const pendingProfilePromises = new Map<string, Promise<UserProfile>>();

export async function ensureFirestoreUserProfile(
  fbUser: FirebaseUser,
  providerType: 'password' | 'google',
  explicitName?: string,
): Promise<UserProfile> {
  const uid = fbUser.uid;
  const existingPromise = pendingProfilePromises.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const work = (async (): Promise<UserProfile> => {
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    if (snap.exists()) {
      const data = snap.data();
      return {
        id: uid,
        name: String(data.name ?? normalizeName(fbUser.displayName, fbUser.email ?? '')),
        email: String(data.email ?? fbUser.email ?? ''),
        joinedAt: String(data.joinedAt ?? formatKoreanDate()),
      };
    }

    const email = (fbUser.email ?? '').trim().toLowerCase().slice(0, EMAIL_MAX_LENGTH);
    const name = normalizeName(explicitName ?? fbUser.displayName, email);
    const joinedAt = formatKoreanDate();

    try {
      await setDoc(userRef, {
        uid,
        name,
        email,
        joinedAt,
        provider: providerType,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    await seedInitialGreeting(uid, name);

    return {
      id: uid,
      name,
      email,
      joinedAt,
    };
  })();

  pendingProfilePromises.set(uid, work);
  try {
    return await work;
  } finally {
    pendingProfilePromises.delete(uid);
  }
}

export function subscribeAuthState(
  onReadyUser: (user: UserProfile | null) => void,
): () => void {
  return onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      onReadyUser(null);
      return;
    }
    const providerId = fbUser.providerData[0]?.providerId;
    const providerType: 'password' | 'google' =
      providerId === 'google.com' ? 'google' : 'password';
    try {
      const profile = await ensureFirestoreUserProfile(fbUser, providerType);
      onReadyUser(profile);
    } catch {
      onReadyUser({
        id: fbUser.uid,
        name: normalizeName(fbUser.displayName, fbUser.email ?? ''),
        email: fbUser.email ?? '',
        joinedAt: formatKoreanDate(),
      });
    }
  });
}

export async function signUpAccount(payload: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ user: UserProfile; message: string }> {
  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();

  if (cleanName.length < NAME_MIN_LENGTH || cleanName.length > NAME_MAX_LENGTH) {
    throw new Error(`이름은 ${NAME_MIN_LENGTH}자 이상 ${NAME_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > EMAIL_MAX_LENGTH) {
    throw new Error('올바른 이메일 형식을 입력해 주세요.');
  }
  if (payload.password.length < 6) {
    throw new Error('비밀번호는 6자 이상으로 입력해 주세요.');
  }
  if (payload.password !== payload.confirmPassword) {
    throw new Error('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, payload.password);
    await updateProfile(credential.user, { displayName: cleanName });
    const profile = await ensureFirestoreUserProfile(credential.user, 'password', cleanName);
    await signOut(auth);
    return {
      user: profile,
      message: '회원가입이 완료되었습니다. 가입한 이메일로 로그인해 주세요.',
    };
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<UserProfile> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    throw new Error('올바른 이메일 형식을 입력해 주세요.');
  }
  if (!payload.password) {
    throw new Error('비밀번호를 입력해 주세요.');
  }

  try {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, payload.password);
    return await ensureFirestoreUserProfile(credential.user, 'password');
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function loginWithGoogle(): Promise<UserProfile> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return await ensureFirestoreUserProfile(credential.user, 'google');
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function updateUserProfile(payload: {
  name: string;
  email: string;
}): Promise<UserProfile> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('로그인이 필요한 기능입니다.');
  }

  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();

  if (cleanName.length < NAME_MIN_LENGTH || cleanName.length > NAME_MAX_LENGTH) {
    throw new Error(`이름은 ${NAME_MIN_LENGTH}자 이상 ${NAME_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > EMAIL_MAX_LENGTH) {
    throw new Error('올바른 이메일 형식을 입력해 주세요.');
  }

  const uid = fbUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      name: cleanName,
      email: cleanEmail,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  await updateProfile(fbUser, { displayName: cleanName }).catch(() => undefined);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const data = snap.data();
  return {
    id: uid,
    name: String(data?.name ?? cleanName),
    email: String(data?.email ?? cleanEmail),
    joinedAt: String(data?.joinedAt ?? formatKoreanDate()),
  };
}

export async function deleteUserAccount(): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('로그인이 필요한 기능입니다.');
  }

  const uid = fbUser.uid;
  const messagesPath = `users/${uid}/messages`;
  const userPath = `users/${uid}`;

  // Delete subcollection messages while parent doc still exists (Master Gate rule)
  try {
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('userId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, messagesPath);
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }

  try {
    await deleteUser(fbUser);
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function fetchChatHistory(): Promise<{
  authenticated: boolean;
  messages: ChatMessage[];
}> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return {
      authenticated: false,
      messages: getGuestPreviewMessages(),
    };
  }

  const uid = fbUser.uid;
  const path = `users/${uid}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('userId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    const sortedDocs = [...snap.docs].sort((a, b) => {
      const aTime = a.data().createdAt?.toMillis?.() ?? 0;
      const bTime = b.data().createdAt?.toMillis?.() ?? 0;
      if (aTime !== bTime) return aTime - bTime;
      return a.id.localeCompare(b.id);
    });
    const messages: ChatMessage[] = sortedDocs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        role: data.role === 'user' ? 'user' : 'model',
        text: String(data.text ?? ''),
        timestamp: String(data.timestampLabel ?? ''),
      };
    });
    return {
      authenticated: true,
      messages,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resetChatHistory(userName?: string): Promise<ChatMessage[]> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return [
      {
        id: `guest-reset-${Date.now()}`,
        role: 'model',
        text: '안녕하세요. 돋움 학습 상담 챗봇입니다. 오늘 어떤 학습 고민이나 계획에 대해 상담하고 싶으신가요?',
        timestamp: formatKoreanTime(),
      },
    ];
  }

  const uid = fbUser.uid;
  const messagesPath = `users/${uid}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('userId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, messagesPath);
  }

  const name = normalizeName(userName ?? fbUser.displayName, fbUser.email ?? '');
  await seedInitialGreeting(uid, name);
  const res = await fetchChatHistory();
  return res.messages;
}

export async function saveChatMessageToFirestore(
  role: 'user' | 'model',
  text: string,
  timestampLabel: string,
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) return;

  const uid = fbUser.uid;
  const safeText = text.trim().slice(0, TEXT_MAX_LENGTH);
  if (!safeText) return;

  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'messages', msgId), {
      userId: uid,
      role,
      text: safeText,
      timestampLabel: timestampLabel.slice(0, 30),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function streamChatMessage(
  message: string,
  history: Array<{ role: 'user' | 'model'; text: string }>,
  onChunk: (delta: string) => void,
  userName?: string,
): Promise<{ text: string; timestamp: string }> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, userName }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const errMsg =
      typeof (errData as { error?: unknown }).error === 'string'
        ? (errData as { error: string }).error
        : '상담 답변을 요청하는 중 오류가 발생했습니다.';
    throw new Error(errMsg);
  }

  if (!res.body) {
    throw new Error('응답 스트림을 읽을 수 없습니다.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finalResult: { text: string; timestamp: string } | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const line = rawEvent.split('\n').find((l) => l.startsWith('data: '));
      if (!line) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;

      const parsed = JSON.parse(jsonStr) as
        | { type: 'chunk'; text: string }
        | { type: 'done'; text: string; timestamp: string }
        | { type: 'error'; error: string };

      if (parsed.type === 'chunk') {
        onChunk(parsed.text);
      } else if (parsed.type === 'error') {
        throw new Error(parsed.error);
      } else if (parsed.type === 'done') {
        finalResult = { text: parsed.text, timestamp: parsed.timestamp };
      }
    }
  }

  if (!finalResult) {
    throw new Error('상담 답변 수신이 완료되지 않았습니다. 다시 시도해 주세요.');
  }

  if (auth.currentUser) {
    await saveChatMessageToFirestore('user', message, formatKoreanTime());
    await saveChatMessageToFirestore('model', finalResult.text, finalResult.timestamp);
  }

  return finalResult;
}
