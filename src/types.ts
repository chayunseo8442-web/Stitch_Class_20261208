export type PageKey = 'main' | 'chat' | 'user' | 'login' | 'signup';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}
