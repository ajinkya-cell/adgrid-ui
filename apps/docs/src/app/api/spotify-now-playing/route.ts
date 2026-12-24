import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// What <DiscCardLive> polls: the song on your Spotify right now, with where it is in the track.
//   GET /api/spotify-now-playing
// Needs SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET / SPOTIFY_REFRESH_TOKEN (scopes
// user-read-currently-playing and user-read-recently-played). Playing or paused, the current song
// comes back with its progress. With nothing on the player it returns the last song played, stopped:
// whichever is newer of the last song this server saw on the player and Spotify's history, because
// Spotify only adds a song to the history once enough of it has been listened to.
// Never errors: no data → { track: null }.

export interface NowPlaying {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  image?: string;
  url?: string;
  /** Position in the track when the server read it, in ms. */
  progressMs: number;
  durationMs: number;
  /** Server time the progress was read at (epoch ms), so the client can carry it forward. */
  fetchedAt: number;
  /** When it was last on the player (now, for the current song) or finished, per history (epoch ms). */
  playedAt: number;
  /** `player`: on the player now. `history`: from recently-played or the last song seen on the player. */
  source: "player" | "history";
}

interface SpotifyTrack {
  name: string;
  duration_ms?: number;
  artists?: { name: string }[];
  album?: { name?: string; images?: { url: string; width: number }[] };
  external_urls?: { spotify?: string };
}

const TIMEOUT = 5000;
let cachedToken: { value: string; expires: number } | null = null;
// The last song seen on the player. Lives as long as this server instance does.
let lastSeen: NowPlaying | null = null;

async function token(id: string, secret: string, refresh: string) {
  if (cachedToken && cachedToken.expires > Date.now() + 30_000) return cachedToken.value;
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`Spotify token ${response.status}`);
  const data = await response.json();
  cachedToken = { value: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

const shape = (
  t: SpotifyTrack,
  isPlaying: boolean,
  progressMs: number,
  fetchedAt: number,
  playedAt: number,
  source: NowPlaying["source"],
): NowPlaying => ({
  isPlaying,
  title: t.name || "Untitled",
  artist: t.artists?.map((a) => a.name).join(", ") || "Unknown artist",
  album: t.album?.name ?? "",
  // The disc and the album are ~300px drawn at up to 2x, so take the largest cover (640px).
  image: [...(t.album?.images ?? [])].sort((a, b) => b.width - a.width)[0]?.url,
  url: t.external_urls?.spotify,
  progressMs: Math.max(0, progressMs),
  durationMs: t.duration_ms ?? 0,
  fetchedAt,
  playedAt,
  source,
});

const reply = (track: NowPlaying | null, maxAge: number) =>
  NextResponse.json({ track }, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` } });

export async function GET() {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) return reply(null, 60);

  try {
    const access = await token(id, secret, refresh);
    const get = (path: string) =>
      fetch(`https://api.spotify.com/v1${path}`, {
        headers: { Authorization: `Bearer ${access}` },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT),
      });

    // 200 with a track = something on the player (playing or paused); 204 = nothing on it.
    const current = await get("/me/player/currently-playing");
    if (current.status === 200) {
      const data = await current.json();
      if (data?.currently_playing_type === "track" && data.item) {
        const now = Date.now();
        lastSeen = shape(data.item, Boolean(data.is_playing), data.progress_ms ?? 0, now, now, "player");
        return reply(lastSeen, 3);
      }
    }

    let fromHistory: NowPlaying | null = null;
    const recent = await get("/me/player/recently-played?limit=1");
    if (recent.ok) {
      const data = await recent.json();
      const entry = data?.items?.[0];
      if (entry?.track) {
        fromHistory = shape(entry.track, false, 0, Date.now(), Date.parse(entry.played_at) || 0, "history");
      }
    }
    // A song left on the player then cleared may never reach the history; keep it if it's newer.
    const remembered = lastSeen ? { ...lastSeen, isPlaying: false, source: "history" as const } : null;
    const newest =
      remembered && (!fromHistory || remembered.playedAt > fromHistory.playedAt) ? remembered : fromHistory;
    if (newest) return reply(newest, 10);
  } catch (error) {
    console.error("spotify-now-playing:", error);
  }
  return reply(null, 10);
}
