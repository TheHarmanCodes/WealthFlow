import { useSyncExternalStore } from "react";
import type { ChatAttachment } from "@/lib/ai-chat-schema";

export interface PendingAiHandoff {
  attachment: ChatAttachment;
  suggestedPrompt: string;
  quickSuggestions: string[];
  createdAt: number;
}

let pendingAiHandoffState: PendingAiHandoff | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PendingAiHandoff | null {
  return pendingAiHandoffState;
}

export function setPendingAiHandoff(handoff: PendingAiHandoff): void {
  pendingAiHandoffState = handoff;
  emitChange();
}

export function consumePendingAiHandoff(): PendingAiHandoff | null {
  const current = pendingAiHandoffState;
  if (!current) return null;
  pendingAiHandoffState = null;
  emitChange();
  return current;
}

export function usePendingAiHandoff(): PendingAiHandoff | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
