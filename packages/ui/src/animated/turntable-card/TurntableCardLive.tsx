"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { TurntableCard, type TurntableCardProps } from "./TurntableCard";
import { sampleTracks } from "./TurntableCardDemo";
import type { Track } from "./types";

// The whole thing, wired to your listening: polls an endpoint that returns { user, tracks } (newest
// first, the playing song on top with `nowPlaying: true`). When a song starts, the record spins up
// and the arm drops onto it; when it stops, the record coasts down. The docs ship one at
// /api/recent-tracks backed by Spotify (falling back to Last.fm).
//
// It always renders the same <TurntableCard>, swapping only its data, so new plays arriving never
// remount the card: a hover in progress and the record's angle carry straight through.

export interface Feed {
  user: string | null;
  tracks: Track[];
}

export interface TurntableCardLiveProps extends Omit<TurntableCardProps, "tracks"> {
  /** URL returning `{ user, tracks }`. */
  endpoint?: string;
  /** How often to check for a new song, in ms. Polling pauses while the tab is hidden. */
  refreshInterval?: number;
  /** Shown until the first response, and whenever the endpoint has nothing. Defaults to sample plays. */
  fallback?: Track[];
}

// The last feed that had plays is kept in localStorage, so a reload (or an endpoint that comes back
// empty) shows the last song you actually played instead of the sample plays.
const STORAGE_PREFIX = "turntable-card:last-feed:";

function readCachedFeed(endpoint: string): Feed | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + endpoint);
    const data = raw ? JSON.parse(raw) : null;
    return Array.isArray(data?.tracks) && data.tracks.length ? { user: data.user ?? null, tracks: data.tracks } : null;
  } catch {
    return null;
  }
}

function writeCachedFeed(endpoint: string, feed: Feed) {
  try {
    // A song that was playing when saved isn't playing any more; stamp it with when we last saw it.
    const now = Date.now();
    const tracks = feed.tracks.map(({ nowPlaying, ...track }) => (nowPlaying ? { ...track, playedAt: track.playedAt ?? now } : track));
    window.localStorage.setItem(STORAGE_PREFIX + endpoint, JSON.stringify({ user: feed.user, tracks }));
  } catch {
    // storage full or blocked: nothing to remember
  }
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function TurntableCardLive({ endpoint = "/api/recent-tracks", refreshInterval = 15_000, fallback, history = 3, user, ...props }: TurntableCardLiveProps) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const samples = useMemo(() => fallback ?? sampleTracks(), [fallback]);

  // Before the first paint, put the last remembered song on the deck.
  useIsomorphicLayoutEffect(() => {
    const cached = readCachedFeed(endpoint);
    if (cached) setFeed((current) => current ?? cached);
  }, [endpoint]);

  useEffect(() => {
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const url = new URL(endpoint, window.location.href);
        url.searchParams.set("limit", String(Math.min(6, history + 1)));
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const data = response.ok ? await response.json() : null;
        // An empty response keeps whatever was last played on the deck rather than dropping to samples.
        if (Array.isArray(data?.tracks) && data.tracks.length) {
          const next: Feed = { user: data.user ?? null, tracks: data.tracks };
          setFeed(next);
          writeCachedFeed(endpoint, next);
        }
      } catch {
        // offline or aborted: keep showing what we have
      }
      schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(load, refreshInterval);
    };
    const onVisibility = () => (document.visibilityState === "visible" ? load() : clearTimeout(timer));

    load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [endpoint, refreshInterval, history]);

  const live = feed?.tracks.length ? feed : null;
  return <TurntableCard tracks={live?.tracks ?? samples} user={user ?? live?.user ?? (live ? undefined : "sjk__music")} history={history} {...props} />;
}
