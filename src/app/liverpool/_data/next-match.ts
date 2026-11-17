import { z } from "zod";

export const nextMatchSchema = z.object({
  id: z.string().min(1).max(100),
  home: z.string().min(1).max(40),
  away: z.string().min(1).max(40),
  competition: z.string().min(1).max(40),
  venue: z.string().min(1).max(60),
  kickoff: z.iso.datetime(),
  verifiedOn: z.iso.date(),
  sourceMode: z.literal("verified-snapshot"),
  sources: z.array(z.url()).min(1).max(5),
});

export type NextMatch = z.infer<typeof nextMatchSchema>;

// The current API snapshot is deliberately fixed, until a live fixture provider is configured.
export const NEXT_MATCH: NextMatch = {
  id: "liverpool-manchester-united-2026-11-22",
  home: "Liverpool",
  away: "Manchester United",
  competition: "Premier League",
  venue: "Anfield",
  kickoff: "2026-11-22T16:30:00Z",
  verifiedOn: "2026-11-13",
  sourceMode: "verified-snapshot",
  sources: [
    "https://www.liverpoolfc.com/matches/mens-team/liverpool-v-manchester-united-english-premier-league-20261122",
    "https://www.manutd.com/en/matches/mens-team/liverpool-v-manchester-united-premier-league-20261122",
    "https://www.premierleague.com/en/news/4675097/all-380-fixtures-for-season-2026-27",
  ],
};

export const matchSchedule = (match: NextMatch) => {
  const kickoff = new Date(match.kickoff);
  return {
    date: new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }).format(kickoff),
    vietnam: new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(kickoff),
    uk: new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(kickoff),
  };
};
