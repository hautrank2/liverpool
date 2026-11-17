import { NEXT_MATCH, nextMatchSchema } from "~/app/liverpool/_data/next-match";

export const GET = () => Response.json(nextMatchSchema.parse(NEXT_MATCH), {
  headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" },
});
