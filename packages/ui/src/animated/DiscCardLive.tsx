"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DiscCard, type DiscCardProps } from "./DiscCard";

// <DiscCard> wired to your Spotify: polls an endpoint that returns { track } for the song on your
// player (or the last one you played) and puts it on the disc. The disc keeps spinning either way.
// Only Spotify's data is ever shown: until the first answer the disc is blank, never a stand-in.
// With nothing on the player, the last song seen on it stays up unless the history has a newer one,
// since Spotify only adds a song to the history once enough of it has been listened to.
// Clicking opens the song in Spotify. The docs ship the endpoint at /api/spotify-now-playing.
//
// It always renders the same <DiscCard>, swapping only its data, so a new song arriving never
// remounts the card: a hover in progress and the disc's angle carry straight through.

export interface DiscCardTrack {
  isPlaying?: boolean;
  title: string;
  artist: string;
  album?: string;
  image?: string;
  url?: string;
  /** When it was last on the player, or when the history says it was played (epoch ms). */
  playedAt?: number;
  /** `player`: on the player now. `history`: the last song played, with nothing on the player. */
  source?: "player" | "history";
}

export interface DiscCardLiveProps
  extends Omit<DiscCardProps, "cover" | "artist" | "title" | "playing" | "togglePlayOnClick" | "onPlayingChange"> {
  /** URL returning `{ track }` (see DiscCardTrack), or `{ track: null }` when there is nothing. */
  endpoint?: string;
  /** How often to ask what's on the player, in ms. Polling pauses while the tab is hidden. */
  refreshInterval?: number;
  /** Open the song (track.url) in a new tab on click. */
  openOnClick?: boolean;
}

const STORAGE_PREFIX = "disc-card:last-track:";
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function readCached(endpoint: string): DiscCardTrack | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + endpoint);
    const track = raw ? (JSON.parse(raw) as DiscCardTrack) : null;
    return track?.title ? track : null;
  } catch {
    return null;
  }
}

function writeCached(endpoint: string, track: DiscCardTrack) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + endpoint, JSON.stringify(track));
  } catch {
    // storage blocked: nothing to remember
  }
}

export function DiscCardLive({
  endpoint = "/api/spotify-now-playing",
  refreshInterval = 10_000,
  openOnClick = true,
  onClick,
  ...props
}: DiscCardLiveProps) {
  const [track, setTrack] = useState<DiscCardTrack | null>(null);
  const [answered, setAnswered] = useState(false);
  const trackRef = useRef<DiscCardTrack | null>(null);
  trackRef.current = track;

  // Before the first paint, put the last remembered song on the disc.
  useIsomorphicLayoutEffect(() => {
    const cached = readCached(endpoint);
    if (cached) setTrack((current) => current ?? cached);
  }, [endpoint]);

  useEffect(() => {
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      clearTimeout(timer);
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        const data = response.ok ? await response.json() : null;
        const next = data?.track as DiscCardTrack | null | undefined;
        // An empty response keeps whatever is on the disc rather than dropping to the defaults.
        const shown = trackRef.current;
        const staleHistory =
          next?.source === "history" &&
          shown?.playedAt !== undefined &&
          shown.playedAt > (next.playedAt ?? 0);
        if (next?.title && !staleHistory) {
          // Stamp player songs with our own clock, so the comparison above never trips on clock skew.
          const stamped = next.source === "player" ? { ...next, playedAt: Date.now() } : next;
          setTrack(stamped);
          writeCached(endpoint, stamped);
        }
        if (response.ok) setAnswered(true);
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
      }
      if (!document.hidden) timer = setTimeout(load, refreshInterval);
    };
    const onVisibility = () => {
      if (!document.hidden) load();
      else clearTimeout(timer);
    };

    load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [endpoint, refreshInterval]);

  return (
    <DiscCard
      {...props}
      cover={track?.image}
      artist={track?.artist ?? (answered ? "Spotify" : "")}
      title={track?.title ?? (answered ? "Nothing played yet" : "")}
      playing
      togglePlayOnClick={false}
      onClick={(e) => {
        onClick?.(e);
        if (openOnClick && track?.url) window.open(track.url, "_blank", "noopener,noreferrer");
      }}
    />
  );
}

export default DiscCardLive;
