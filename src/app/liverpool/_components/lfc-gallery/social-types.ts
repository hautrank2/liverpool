import type { AvatarMotion } from "./avatar";
import type { VisitorStyle } from "./visitor-style";

export type VisitorPresence = {
  x: number; y: number; z: number; yaw: number;
  style: VisitorStyle;
  motion: AvatarMotion;
};
export type OnlineVisitor = VisitorPresence & { id: string; name: string; greeting: number };
export type ChatMessage = { id: number; visitorId: string; name: string; text: string; time: number };
export type SocialState = {
  connected: boolean;
  visitors: OnlineVisitor[];
  messages: ChatMessage[];
};
export const EMPTY_SOCIAL: SocialState = { connected: false, visitors: [], messages: [] };
