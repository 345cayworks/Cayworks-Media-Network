import { Player } from "./Player";

export const dynamic = "force-dynamic";

/**
 * Full-screen player for the Caytech SCREENX 640×400 display.
 *
 * Load this URL in a browser kiosk pointed at:
 *   /display/caytech?apiKey=cae_live_...&placement=<placement-key>
 *
 * Optional params:
 *   &platform=caytech-screens   (default: caytech-screens)
 *   &w=640                      (default: 640)
 *   &h=400                      (default: 400)
 *   &rotate=15                  (default: 15 — seconds per image, videos
 *                                play full-length regardless)
 *   &queue=5                    (default: 5 — ads fetched per refresh)
 *   &refresh=300                (default: 300 — seconds between queue
 *                                refetches when the queue still has ads)
 *   &reload=1800                (default: 1800 — seconds between hard page
 *                                reloads so the display picks up engine
 *                                updates automatically)
 *   &debug=1                    (show on-screen status overlay)
 *
 * The URL carries the API key — only put it on trusted, physically-secured
 * hardware, and prefer a short-TTL rotating key if your deployment allows.
 */
export default async function CaytechDisplayPage(props: {
  searchParams: Promise<{
    apiKey?: string;
    platform?: string;
    placement?: string;
    w?: string;
    h?: string;
    rotate?: string;
    queue?: string;
    refresh?: string;
    reload?: string;
    debug?: string;
  }>;
}) {
  const sp = await props.searchParams;
  const apiKey = (sp.apiKey ?? "").trim();
  const platform = (sp.platform ?? "caytech-screens").trim();
  const placement = (sp.placement ?? "").trim();
  const w = Number(sp.w ?? "640");
  const h = Number(sp.h ?? "400");
  const rotateSec = clamp(Number(sp.rotate ?? "15"), 3, 600);
  const queueSize = clamp(Number(sp.queue ?? "5"), 1, 20);
  const refreshSec = clamp(Number(sp.refresh ?? "300"), 30, 3600);
  const reloadSec = clamp(Number(sp.reload ?? "1800"), 300, 86400);
  const debug = sp.debug === "1";

  if (!apiKey || !placement) {
    return (
      <div
        style={{
          display: "flex",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: 40,
        }}
      >
        <div>
          <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 12 }}>
            Caytech Display — Setup Required
          </div>
          <div style={{ opacity: 0.7, fontSize: 14, maxWidth: 520 }}>
            Append <code>?apiKey=cae_live_...&amp;placement=&lt;placement-key&gt;</code>
            {" "}to the URL. See the page docstring for optional parameters.
          </div>
        </div>
      </div>
    );
  }

  return (
    <Player
      apiKey={apiKey}
      platform={platform}
      placement={placement}
      w={w}
      h={h}
      rotateSec={rotateSec}
      queueSize={queueSize}
      refreshSec={refreshSec}
      reloadSec={reloadSec}
      debug={debug}
    />
  );
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}
