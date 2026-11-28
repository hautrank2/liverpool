import { randomUUID } from "node:crypto";
import { z } from "zod";
import { validateVisitorStyle } from "../../liverpool/_components/lfc-gallery/visitor-style";
import type { ChatMessage, OnlineVisitor } from "../../liverpool/_components/lfc-gallery/social-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One shared room per Node process. A shared store is required for multiple replicas.
type Session = { token: string; seen: number; chatAt: number; greetAt: number; visitor: OnlineVisitor };
type Room = { sessions: Map<string, Session>; messages: ChatMessage[]; sequence: number };
const globalRoom = globalThis as typeof globalThis & { lfcRoom?: Room };
const room: Room = globalRoom.lfcRoom ??= { sessions: new Map(), messages: [], sequence: 0 };
const numeric = z.number().finite();
const bodySchema = z.object({
  token: z.string().uuid().optional(),
  presence: z.object({
    x: numeric.min(-2000).max(2000), y: numeric.min(-200).max(200), z: numeric.min(-2000).max(2000),
    yaw: numeric.min(-1e9).max(1e9), style: z.unknown(),
    motion: z.object({ speed: numeric.min(0).max(30), phase: numeric, airborne: z.boolean(), seated: z.boolean().optional(),
      punch: numeric.min(0).max(1).nullable(), kick: numeric.min(0).max(1).nullable().optional(), stagger: numeric.min(0).max(1), time: numeric }),
  }),
  message: z.string().trim().min(1).max(300).optional(),
  greet: z.boolean().optional(), leave: z.boolean().optional(),
});
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ error: "Nguồn truy cập không hợp lệ." }, 403);
  if (Number(request.headers.get("content-length")) > 8192) return reply({ error: "Dữ liệu quá lớn." }, 413);
  let raw: string;
  try { raw = await request.text(); } catch { return reply({ error: "Không đọc được dữ liệu." }, 400); }
  if (raw.length > 8192) return reply({ error: "Dữ liệu quá lớn." }, 413);
  let data;
  try { data = bodySchema.parse(JSON.parse(raw)); } catch { return reply({ error: "Dữ liệu không hợp lệ." }, 400); }
  const now = Date.now();
  for (const [key, session] of room.sessions) if (now - session.seen > 15000) room.sessions.delete(key);
  let session = data.token ? room.sessions.get(data.token) : undefined;
  if (data.leave) {
    if (data.token) room.sessions.delete(data.token);
    return reply({ ok: true });
  }
  if (!session) {
    if (room.sessions.size >= 64) return reply({ error: "Phòng đang đầy, vui lòng thử lại." }, 503);
    const id = randomUUID();
    const token = randomUUID();
    session = { token, seen: now, chatAt: 0, greetAt: 0, visitor: { ...data.presence, style: validateVisitorStyle(data.presence.style), id, name: "", greeting: 0 } };
    room.sessions.set(token, session);
  }
  const style = validateVisitorStyle(data.presence.style);
  session.visitor = { ...data.presence, style, id: session.visitor.id,
    name: style.name.trim() || `Kop ${session.visitor.id.slice(0, 4)}`, greeting: session.visitor.greeting };
  session.seen = now;
  if (data.message) {
    if (now - session.chatAt < 800) return reply({ error: "Vui lòng chờ một chút trước khi gửi tiếp." }, 429);
    const text = data.message.replace(/[\p{Cc}\p{Cf}]/gu, "").trim();
    if (text) {
      session.chatAt = now;
      room.messages.push({ id: ++room.sequence, visitorId: session.visitor.id, name: session.visitor.name, text, time: now });
      room.messages = room.messages.slice(-80);
    }
  }
  if (data.greet && now - session.greetAt > 2000) {
    session.greetAt = now;
    session.visitor.greeting = now;
  }
  return reply({ token: session.token, selfId: session.visitor.id,
    visitors: Array.from(room.sessions.values(), ({ visitor }) => visitor), messages: room.messages });
}
