import type { SessionState } from "@/types/agent";

class SessionStore {
  private store = new Map<string, SessionState>();

  getOrCreate(chatId: string): SessionState {
    if (!this.store.has(chatId)) {
      this.store.set(chatId, { chatId });
    }
    return this.store.get(chatId)!;
  }

  update(chatId: string, partial: Partial<SessionState>): void {
    const existing = this.getOrCreate(chatId);
    this.store.set(chatId, { ...existing, ...partial });
  }

  get(chatId: string): SessionState | undefined {
    return this.store.get(chatId);
  }
}

export const sessionStore = new SessionStore();
export type { SessionStore };
