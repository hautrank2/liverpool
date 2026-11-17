// Snapshot of the men's first-team schedule, verified 10/11/2026.
export const FIXTURES_SOURCE = "https://www.liverpoolfc.com/matches/mens-team/fixtures";

const fixtures = [
  { home: "Liverpool", away: "Manchester United", kickoff: "2026-11-22T16:30:00Z", venue: "Anfield", competition: "Premier League" },
  { home: "Club Brugge", away: "Liverpool", kickoff: "2026-11-25T20:00:00Z", venue: "Jan Breydel Stadium", competition: "Champions League" },
  { home: "Everton", away: "Liverpool", kickoff: "2026-11-29T12:00:00Z", venue: "Hill Dickinson Stadium", competition: "Premier League" },
  { home: "Liverpool", away: "Sunderland", kickoff: "2026-12-02T19:30:00Z", venue: "Anfield", competition: "Premier League" },
  { home: "Chelsea", away: "Liverpool", kickoff: "2026-12-05T12:30:00Z", venue: "Stamford Bridge", competition: "Premier League" },
  { home: "Liverpool", away: "Porto", kickoff: "2026-12-09T20:00:00Z", venue: "Anfield", competition: "Champions League" },
].map((fixture) => ({ ...fixture, time: Date.parse(fixture.kickoff) }));

export const nextFixture = (now: number) => fixtures.find(({ time }) => time > now);

const vietnamKickoff = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "short",
  timeStyle: "short",
  hourCycle: "h23",
});

export const fixtureTime = (time: number) => vietnamKickoff.format(time);
