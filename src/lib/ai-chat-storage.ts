import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import {
  chatMessageSchema,
  type ChatAttachment,
  type ChatMessage,
} from "./ai-chat-schema";
import {
  ENABLE_STATIC_AI_DEMO,
  STATIC_DEMO_MESSAGES,
  generateStaticAiReply,
} from "./ai-demo-messages";

export const AI_CHAT_STORAGE_KEY = "@ai_chat_messages_v1";

export async function loadChatMessages(): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(AI_CHAT_STORAGE_KEY);
    if (raw === null) {
      const initial = ENABLE_STATIC_AI_DEMO ? [...STATIC_DEMO_MESSAGES] : [];
      await saveChatMessages(initial);
      return initial;
    }

    const parsedJson = JSON.parse(raw);
    const validated = z.array(chatMessageSchema).safeParse(parsedJson);
    if (validated.success) {
      return validated.data;
    }
  } catch (e) {
    console.warn("[AIChat] Failed to load messages:", e);
  }

  const fallback = ENABLE_STATIC_AI_DEMO ? [...STATIC_DEMO_MESSAGES] : [];
  await saveChatMessages(fallback);
  return fallback;
}

export async function saveChatMessages(messages: ChatMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(AI_CHAT_STORAGE_KEY, JSON.stringify(messages));
  } catch (e) {
    console.warn("[AIChat] Failed to save messages:", e);
  }
}

export async function resetDemoChatMessages(): Promise<ChatMessage[]> {
  const seeded = ENABLE_STATIC_AI_DEMO ? [...STATIC_DEMO_MESSAGES] : [];
  await saveChatMessages(seeded);
  return seeded;
}

export async function clearChatMessages(): Promise<ChatMessage[]> {
  await saveChatMessages([]);
  return [];
}

export function generateAiReply(
  userText: string,
  attachments: ChatAttachment[],
): ChatMessage {
  return generateStaticAiReply(userText, attachments);
}
