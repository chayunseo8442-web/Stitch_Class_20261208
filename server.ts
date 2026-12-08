import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'dodum-store.json');

interface ChatMessageRecord {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  joinedAt: string;
  messages: ChatMessageRecord[];
}

interface SessionRecord {
  token: string;
  userId: string;
  createdAt: number;
}

interface StoreData {
  users: UserRecord[];
  sessions: SessionRecord[];
}

function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function formatKoreanTime(date = new Date()): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? '오후' : '오전';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${period} ${hour12}:${minutes}`;
}

function formatKoreanDate(date = new Date()): string {
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function createInitialMessages(userName: string, isDemo = false): ChatMessageRecord[] {
  if (isDemo) {
    return [
      {
        id: 'seed-1',
        role: 'model',
        text: `안녕하세요, ${userName}님. 돋움 학습 상담 챗봇입니다. 오늘 어떤 학습 고민이나 계획에 대해 상담하고 싶으신가요?`,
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

  return [
    {
      id: crypto.randomUUID(),
      role: 'model',
      text: `안녕하세요, ${userName}님. 돋움 학습 상담 챗봇입니다. 오늘 어떤 학습 고민이나 계획에 대해 상담하고 싶으신가요?`,
      timestamp: formatKoreanTime(),
    },
  ];
}

function createDefaultStore(): StoreData {
  const demoUser: UserRecord = {
    id: 'user-seoyeon',
    name: '김서연',
    email: 'seoyeon.kim@dodum.kr',
    passwordHash: hashPassword('dodum1234'),
    joinedAt: '2026년 11월 14일',
    messages: createInitialMessages('김서연', true),
  };
  return {
    users: [demoUser],
    sessions: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createDefaultStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.sessions)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const fallback = createDefaultStore();
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
    } catch {
      // Ignore write failures in read-only edge cases
    }
    return fallback;
  }
}

function writeStore(data: StoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    joinedAt: user.joinedAt,
  };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function getSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies['dodum_session'] || null;
}

function findAuthenticatedUser(req: Request, store: StoreData): UserRecord | null {
  const token = getSessionToken(req);
  if (!token) return null;
  const session = store.sessions.find((s) => s.token === token);
  if (!session) return null;
  return store.users.find((u) => u.id === session.userId) ?? null;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie('dodum_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `당신은 '돋움(Dodum)' 온라인 학습 상담 챗봇 서비스의 전문 학습 상담사 '돋움 상담봇'입니다.
역할과 태도:
- 학생과 학습자의 학습 고민(시험 준비, 복습 계획, 시간 관리, 개념 이해, 문제 풀이 전략, 집중력, 동기 부여, 진로·전공 공부법 등)을 차분하고 따뜻하며 실용적으로 상담합니다.
- 답변은 항상 한국어로 작성하며, 정중하고 명확한 존댓말을 사용합니다.
- 추상적인 격려에만 그치지 않고, 바로 실천할 수 있는 구체적인 학습 전략과 다음 단계를 2~4문장 또는 깔끔한 짧은 문단으로 제안합니다.
- 필요할 때는 학습자의 현재 상황(과목, 남은 기간, 목표 등)을 묻는 짧은 후속 질문으로 대화를 이어갑니다.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/signup', (req, res) => {
    const { name, email, password, confirmPassword } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';
    const cleanConfirm = typeof confirmPassword === 'string' ? confirmPassword : '';

    if (!cleanName || cleanName.length < 2 || cleanName.length > 30) {
      res.status(400).json({ error: '이름은 2자 이상 30자 이하로 입력해 주세요.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: '올바른 이메일 형식을 입력해 주세요.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: '비밀번호는 6자 이상으로 입력해 주세요.' });
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      res.status(400).json({ error: '비밀번호와 비밀번호 확인이 일치하지 않습니다.' });
      return;
    }

    const store = readStore();
    const exists = store.users.some((u) => u.email.toLowerCase() === cleanEmail);
    if (exists) {
      res.status(409).json({ error: '이미 가입된 이메일 주소입니다.' });
      return;
    }

    const newUser: UserRecord = {
      id: `user-${crypto.randomUUID()}`,
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(cleanPassword),
      joinedAt: formatKoreanDate(),
      messages: createInitialMessages(cleanName, false),
    };

    store.users.push(newUser);
    writeStore(store);

    res.status(201).json({
      user: sanitizeUser(newUser),
      message: '회원가입이 완료되었습니다. 로그인해 주세요.',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: '이메일과 비밀번호를 모두 입력해 주세요.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !verifyPassword(cleanPassword, user.passwordHash)) {
      res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    store.sessions.push({ token, userId: user.id, createdAt: Date.now() });
    writeStore(store);
    setSessionCookie(res, token);

    res.json({ user: sanitizeUser(user), token });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const store = readStore();
    let demoUser = store.users.find((u) => u.id === 'user-seoyeon' || u.email === 'seoyeon.kim@dodum.kr');
    if (!demoUser) {
      demoUser = createDefaultStore().users[0];
      store.users.unshift(demoUser);
    }

    const token = crypto.randomBytes(32).toString('hex');
    store.sessions.push({ token, userId: demoUser.id, createdAt: Date.now() });
    writeStore(store);
    setSessionCookie(res, token);

    res.json({ user: sanitizeUser(demoUser), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = getSessionToken(req);
    if (token) {
      const store = readStore();
      store.sessions = store.sessions.filter((s) => s.token !== token);
      writeStore(store);
    }
    res.clearCookie('dodum_session', { path: '/' });
    res.json({ ok: true });
  });

  app.patch('/api/user', (req, res) => {
    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: '로그인이 필요한 기능입니다.' });
      return;
    }

    const { name, email } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanName || cleanName.length < 2 || cleanName.length > 30) {
      res.status(400).json({ error: '이름은 2자 이상 30자 이하로 입력해 주세요.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: '올바른 이메일 형식을 입력해 주세요.' });
      return;
    }

    const duplicate = store.users.some(
      (u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail,
    );
    if (duplicate) {
      res.status(409).json({ error: '이미 다른 계정에서 사용 중인 이메일입니다.' });
      return;
    }

    user.name = cleanName;
    user.email = cleanEmail;
    writeStore(store);

    res.json({ user: sanitizeUser(user) });
  });

  app.delete('/api/user', (req, res) => {
    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: '로그인이 필요한 기능입니다.' });
      return;
    }

    store.users = store.users.filter((u) => u.id !== user.id);
    store.sessions = store.sessions.filter((s) => s.userId !== user.id);
    writeStore(store);
    res.clearCookie('dodum_session', { path: '/' });

    res.json({ ok: true });
  });

  app.get('/api/chat/history', (req, res) => {
    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    if (!user) {
      res.json({
        authenticated: false,
        messages: createInitialMessages('김서연', true),
      });
      return;
    }
    res.json({
      authenticated: true,
      messages: user.messages,
    });
  });

  app.post('/api/chat/reset', (req, res) => {
    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    if (!user) {
      res.json({ messages: createInitialMessages('학습자', false) });
      return;
    }
    user.messages = createInitialMessages(user.name, false);
    writeStore(store);
    res.json({ messages: user.messages });
  });

  app.post('/api/chat', async (req, res) => {
    const { message, history, userName } = req.body ?? {};
    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    if (!cleanMessage) {
      res.status(400).json({ error: '상담 메시지를 입력해 주세요.' });
      return;
    }
    if (cleanMessage.length > 2000) {
      res.status(400).json({ error: '메시지는 2,000자 이하로 입력해 주세요.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'AI 서비스를 초기화하지 못했습니다.',
      });
      return;
    }

    const store = readStore();
    const user = findAuthenticatedUser(req, store);
    const sourceHistory: Array<{ role: 'user' | 'model'; text: string }> = Array.isArray(history)
      ? history
          .filter(
            (m): m is { role: 'user' | 'model'; text: string } =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'model') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0,
          )
          .slice(-20)
      : user
        ? user.messages.slice(-20).map((m) => ({ role: m.role, text: m.text }))
        : [];

    const activeName =
      typeof userName === 'string' && userName.trim().length > 0
        ? userName.trim().slice(0, 50)
        : user?.name;
    const userContextNote = activeName
      ? `\n현재 상담 중인 학습자의 이름은 '${activeName}'입니다.`
      : '';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    try {
      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: sourceHistory.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        config: {
          systemInstruction: SYSTEM_INSTRUCTION + userContextNote,
        },
      });

      const stream = await chat.sendMessageStream({
        message: cleanMessage,
      });

      let fullReply = '';
      for await (const chunk of stream) {
        const c = chunk as GenerateContentResponse;
        const delta = c.text ?? '';
        if (delta) {
          fullReply += delta;
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: delta })}\n\n`);
        }
      }

      const finalText = fullReply.trim();
      const nowLabel = formatKoreanTime();

      if (user && finalText) {
        const latestStore = readStore();
        const latestUser = latestStore.users.find((u) => u.id === user.id);
        if (latestUser) {
          latestUser.messages.push(
            {
              id: `msg-${crypto.randomUUID()}`,
              role: 'user',
              text: cleanMessage,
              timestamp: nowLabel,
            },
            {
              id: `msg-${crypto.randomUUID()}`,
              role: 'model',
              text: finalText,
              timestamp: nowLabel,
            },
          );
          if (latestUser.messages.length > 100) {
            latestUser.messages = latestUser.messages.slice(-100);
          }
          writeStore(latestStore);
        }
      }

      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          text: finalText,
          timestamp: nowLabel,
        })}\n\n`,
      );
      res.end();
    } catch (err) {
      console.error('Gemini API error:', err);
      const errMsg =
        err instanceof Error
          ? err.message
          : '상담 답변을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
      res.write(`data: ${JSON.stringify({ type: 'error', error: errMsg })}\n\n`);
      res.end();
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dodum server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
