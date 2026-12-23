"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Ad = {
  id: string;
  creativeId: string;
  title: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  destinationUrl?: string;
  ctaText?: string;
  creativeType: "IMAGE" | "VIDEO" | "NATIVE" | "HTML";
  format: string;
  width?: number;
  height?: number;
  impressionUrl: string;
};

type Props = {
  apiKey: string;
  platform: string;
  placement: string;
  w: number;
  h: number;
  rotateSec: number;
  queueSize: number;
  refreshSec: number;
  reloadSec: number;
  debug: boolean;
};

type Status = {
  lastFetchAt: number | null;
  lastFetchOk: boolean;
  lastError: string | null;
  queueDepth: number;
  currentIndex: number;
  currentAdId: string | null;
  servedSinceLoad: number;
  bootAt: number;
};

export function Player(props: Props) {
  const [queue, setQueue] = useState<Ad[]>([]);
  const [current, setCurrent] = useState<Ad | null>(null);
  const [fadeKey, setFadeKey] = useState(0);
  const [status, setStatus] = useState<Status>({
    lastFetchAt: null,
    lastFetchOk: false,
    lastError: null,
    queueDepth: 0,
    currentIndex: -1,
    currentAdId: null,
    servedSinceLoad: 0,
    bootAt: Date.now(),
  });
  const [showDebug, setShowDebug] = useState(props.debug);

  const queueRef = useRef<Ad[]>([]);
  const indexRef = useRef<number>(-1);
  const seenImpressionsRef = useRef<Set<string>>(new Set());
  const rotateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build the serve URL. We hit the rotation queue endpoint so one request
  // gets us N ads in weighted order.
  const buildUrl = useCallback(() => {
    const base = typeof window !== "undefined" ? window.location.origin : "";
    const url = new URL("/api/ads/serve", base);
    url.searchParams.set("platform", props.platform);
    url.searchParams.set("placement", props.placement);
    url.searchParams.set("apiKey", props.apiKey);
    url.searchParams.set("count", String(props.queueSize));
    url.searchParams.set("w", String(props.w));
    url.searchParams.set("h", String(props.h));
    url.searchParams.set("variant", "screenx");
    return url.toString();
  }, [props]);

  // Fetch a fresh queue. Keeps whatever we have on failure.
  const fetchQueue = useCallback(async () => {
    try {
      const res = await fetch(buildUrl(), { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const ads: Ad[] = Array.isArray(json.ads)
        ? json.ads
        : json.ad
          ? [json.ad]
          : [];
      queueRef.current = ads;
      indexRef.current = -1;
      setQueue(ads);
      setStatus((s) => ({
        ...s,
        lastFetchAt: Date.now(),
        lastFetchOk: true,
        lastError: null,
        queueDepth: ads.length,
      }));
    } catch (err) {
      setStatus((s) => ({
        ...s,
        lastFetchAt: Date.now(),
        lastFetchOk: false,
        lastError: err instanceof Error ? err.message : "fetch failed",
      }));
    }
  }, [buildUrl]);

  // Fire impression beacon exactly once per ad id per session.
  const fireImpression = useCallback((ad: Ad) => {
    if (seenImpressionsRef.current.has(ad.id)) return;
    seenImpressionsRef.current.add(ad.id);
    try {
      if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
        navigator.sendBeacon(ad.impressionUrl);
      } else {
        fetch(ad.impressionUrl, { method: "POST", keepalive: true }).catch(
          () => {},
        );
      }
    } catch {
      // Beacon is best-effort — never throw into the render loop.
    }
  }, []);

  // Advance to the next ad in the queue. Refetches when we run out.
  const advance = useCallback(async () => {
    if (queueRef.current.length === 0) {
      // Empty queue — try to fetch. If still empty after fetch, leave the
      // screen on the fallback black frame and try again shortly.
      await fetchQueue();
      if (queueRef.current.length === 0) {
        setCurrent(null);
        setStatus((s) => ({ ...s, currentIndex: -1, currentAdId: null }));
        return;
      }
    }

    indexRef.current = (indexRef.current + 1) % queueRef.current.length;
    const nextAd = queueRef.current[indexRef.current];
    setCurrent(nextAd);
    setFadeKey((k) => k + 1);
    fireImpression(nextAd);
    setStatus((s) => ({
      ...s,
      currentIndex: indexRef.current,
      currentAdId: nextAd.id,
      servedSinceLoad: s.servedSinceLoad + 1,
    }));

    // Schedule the next rotation. For videos we let onEnded trigger advance;
    // for images we use the rotateSec timer.
    if (rotateTimerRef.current) clearTimeout(rotateTimerRef.current);
    if (nextAd.creativeType !== "VIDEO") {
      rotateTimerRef.current = setTimeout(advance, props.rotateSec * 1000);
    }
  }, [fetchQueue, fireImpression, props.rotateSec]);

  // Boot: initial fetch, then start the rotation.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await fetchQueue();
      if (!cancelled) advance();
    })();
    return () => {
      cancelled = true;
      if (rotateTimerRef.current) clearTimeout(rotateTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic queue refresh (picks up new creatives + approval changes).
  useEffect(() => {
    const t = setInterval(() => {
      fetchQueue();
    }, props.refreshSec * 1000);
    return () => clearInterval(t);
  }, [fetchQueue, props.refreshSec]);

  // Hard page reload on an interval so the display picks up code updates
  // without on-site intervention.
  useEffect(() => {
    const t = setTimeout(() => {
      if (typeof window !== "undefined") window.location.reload();
    }, props.reloadSec * 1000);
    return () => clearTimeout(t);
  }, [props.reloadSec]);

  // Ctrl+Shift+D toggles the debug overlay on-site.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "d") {
        setShowDebug((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <AdFrame
        ad={current}
        fadeKey={fadeKey}
        onVideoEnd={advance}
        w={props.w}
        h={props.h}
      />
      {showDebug && (
        <DebugOverlay
          status={status}
          queue={queue}
          props={props}
          onDismiss={() => setShowDebug(false)}
        />
      )}
    </>
  );
}

function AdFrame({
  ad,
  fadeKey,
  onVideoEnd,
  w,
  h,
}: {
  ad: Ad | null;
  fadeKey: number;
  onVideoEnd: () => void;
  w: number;
  h: number;
}) {
  // No ad — solid black. SCREENX is strict-match + no-fallback, so this is
  // the correct state when nothing in the campaign fits the slot. Never
  // show a logo or error here; the whole point is "wrong asset never
  // reaches the hardware."
  if (!ad) {
    return <div style={{ position: "absolute", inset: 0, background: "#000" }} />;
  }

  const fadeStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#000",
    animation: "cx-fade-in 400ms ease-out",
  };

  if (ad.creativeType === "VIDEO" && ad.videoUrl) {
    return (
      <div key={fadeKey} style={fadeStyle}>
        <video
          src={ad.videoUrl}
          autoPlay
          muted
          playsInline
          onEnded={onVideoEnd}
          onError={onVideoEnd}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            background: "#000",
          }}
        />
        <style>{`@keyframes cx-fade-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
      </div>
    );
  }

  if (ad.imageUrl) {
    return (
      <div key={fadeKey} style={fadeStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ad.imageUrl}
          alt={ad.title}
          width={w}
          height={h}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
        <style>{`@keyframes cx-fade-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
      </div>
    );
  }

  // Creative with no media URL — treat as empty to avoid rendering garbage.
  return <div style={{ position: "absolute", inset: 0, background: "#000" }} />;
}

function DebugOverlay({
  status,
  queue,
  props,
  onDismiss,
}: {
  status: Status;
  queue: Ad[];
  props: Props;
  onDismiss: () => void;
}) {
  const uptime = Math.round((Date.now() - status.bootAt) / 1000);
  const sinceFetch = status.lastFetchAt
    ? Math.round((Date.now() - status.lastFetchAt) / 1000)
    : null;
  return (
    <div
      style={{
        position: "absolute",
        top: 8,
        left: 8,
        maxWidth: 420,
        fontFamily: "ui-monospace, monospace",
        fontSize: 11,
        lineHeight: 1.5,
        background: "rgba(0,0,0,0.75)",
        color: "#0f0",
        padding: "8px 10px",
        borderRadius: 6,
        border: "1px solid rgba(0,255,0,0.3)",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        Caytech display — Ctrl+Shift+D to hide
      </div>
      <div>platform: {props.platform}</div>
      <div>placement: {props.placement}</div>
      <div>size: {props.w}×{props.h}</div>
      <div>uptime: {uptime}s</div>
      <div>served: {status.servedSinceLoad}</div>
      <div>queue: {status.queueDepth} ads</div>
      <div>current: #{status.currentIndex + 1} ({status.currentAdId ?? "none"})</div>
      <div>last fetch: {sinceFetch != null ? `${sinceFetch}s ago · ${status.lastFetchOk ? "ok" : "FAIL"}` : "—"}</div>
      {status.lastError && <div style={{ color: "#f88" }}>error: {status.lastError}</div>}
      <details style={{ marginTop: 6 }}>
        <summary style={{ cursor: "pointer" }}>queue</summary>
        <ol style={{ paddingLeft: 20, margin: 4 }}>
          {queue.map((a, i) => (
            <li key={a.id + i}>
              {a.title} ({a.width}×{a.height}, {a.creativeType})
            </li>
          ))}
        </ol>
      </details>
      <button
        onClick={onDismiss}
        style={{
          marginTop: 6,
          background: "transparent",
          color: "#0f0",
          border: "1px solid #0f0",
          padding: "2px 8px",
          borderRadius: 4,
          cursor: "pointer",
          font: "inherit",
        }}
      >
        hide
      </button>
    </div>
  );
}
