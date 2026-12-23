import Link from "next/link";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader, LinkButton } from "@/components/ui";
import { bulkImportCreatives } from "../actions";

export const dynamic = "force-dynamic";

const SAMPLE_JSON = `[
  {
    "name": "Acme — Leaderboard",
    "placementType": "BANNER",
    "width": 728,
    "height": 90,
    "headline": "Rent collected in 2 days",
    "description": "CayRentManager handles it for you.",
    "ctaText": "Start free",
    "destinationUrl": "https://example.com/?utm=leaderboard",
    "altText": "Dashboard showing collected rent"
  }
]`;

export default async function BulkImportCreativesPage(props: {
  searchParams: Promise<{
    imported?: string;
    skipped?: string;
    errorsB64?: string;
    attachedTo?: string;
    error?: string;
    attachTo?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  await requireRole(STAFF_ROLES);

  const campaigns = await prisma.campaign.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      advertiser: { select: { businessName: true } },
    },
    take: 200,
  });

  const imported = Number(searchParams.imported ?? "");
  const skipped = Number(searchParams.skipped ?? "");
  const hasResult = Number.isFinite(imported) && searchParams.imported !== undefined;
  const errors = decodeErrors(searchParams.errorsB64);
  const attachedTo = searchParams.attachedTo
    ? campaigns.find((c) => c.id === searchParams.attachedTo)
    : null;

  // Default-select the attachTo campaign if arriving from one.
  const preselectedCampaign = searchParams.attachTo ?? "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Import Creatives"
        subtitle="Paste a JSON array of creatives (one per placement). Images can be attached afterwards on each creative."
        action={<LinkButton href="/admin/creatives">Back to library</LinkButton>}
      />

      {searchParams.error && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {searchParams.error}
        </div>
      )}

      {hasResult && (
        <div
          className={
            skipped > 0
              ? "rounded-md bg-amber-50 px-3 py-3 text-sm text-amber-900"
              : "rounded-md bg-emerald-50 px-3 py-3 text-sm text-emerald-900"
          }
        >
          <div className="font-semibold">
            Imported {imported} creative{imported === 1 ? "" : "s"}
            {skipped > 0 && ` · Skipped ${skipped}`}
            {attachedTo && ` · Attached to "${attachedTo.name}"`}
          </div>
          {errors.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-xs">
              {errors.map((line, i) => (
                <li key={i} className="font-mono">
                  {line}
                </li>
              ))}
              {skipped > errors.length && (
                <li className="italic">
                  … and {skipped - errors.length} more (open the audit log for
                  the full list)
                </li>
              )}
            </ul>
          )}
          {imported > 0 && (
            <div className="mt-2 text-xs">
              <Link
                href="/admin/creatives?approval=PENDING"
                className="underline underline-offset-2"
              >
                Review pending approvals →
              </Link>
            </div>
          )}
        </div>
      )}

      <form action={bulkImportCreatives} className="card space-y-5 p-5">
        <div>
          <label className="label" htmlFor="json">
            Creative JSON
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            Paste the JSON block from your ad-generator prompt. Each row needs
            at minimum: <code className="rounded bg-slate-100 px-1">name</code>{" "}
            (or title/headline),{" "}
            <code className="rounded bg-slate-100 px-1">placementType</code>,
            and{" "}
            <code className="rounded bg-slate-100 px-1">destinationUrl</code>.
            Accepts a JSON array or one object per line. <br />
            Optional per row:{" "}
            <code className="rounded bg-slate-100 px-1">width</code>,{" "}
            <code className="rounded bg-slate-100 px-1">height</code>,{" "}
            <code className="rounded bg-slate-100 px-1">headline</code>,{" "}
            <code className="rounded bg-slate-100 px-1">description</code>,{" "}
            <code className="rounded bg-slate-100 px-1">ctaText</code>,{" "}
            <code className="rounded bg-slate-100 px-1">imageUrl</code>,{" "}
            <code className="rounded bg-slate-100 px-1">videoUrl</code>.
          </p>
          <textarea
            id="json"
            name="json"
            required
            rows={18}
            placeholder={SAMPLE_JSON}
            spellCheck={false}
            className="input mt-2 font-mono text-xs"
          />
        </div>

        <div>
          <label className="label" htmlFor="attachTo">
            Attach every imported creative to a campaign (optional)
          </label>
          <select
            id="attachTo"
            name="attachTo"
            defaultValue={preselectedCampaign}
            className="input mt-1"
          >
            <option value="">— Leave standalone —</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.advertiser.businessName} — {c.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Auto-publish runs once after the batch. Imports land as{" "}
            <b>PENDING</b> and will not serve until approved.
          </p>
        </div>

        <details className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-slate-700">
            Field reference
          </summary>
          <div className="mt-2 space-y-1 text-slate-600">
            <div>
              <b>placementType</b> → BANNER | CARD | NATIVE | SIDEBAR | VIDEO
              | SKYSCRAPER | SCREENX. Aliases: LEADERBOARD, MEDIUM_RECTANGLE,
              LARGE_RECTANGLE, WIDE_SKYSCRAPER, HALF_PAGE, SCREENX_400, CAYTECH
              are accepted. SCREENX requires exact 640×400 pixels — no ±15%
              tolerance, no fallback.
            </div>
            <div>
              <b>name</b> is used as the operator-facing title.{" "}
              <b>headline</b> is kept in <i>description</i> when different —
              the on-image copy is otherwise baked into the asset.
            </div>
            <div>
              <b>altText</b> is accepted but not stored (no column). Add it to
              the image file&apos;s metadata on upload.
            </div>
            <div>
              <b>creativeType</b> is auto-inferred (IMAGE unless placementType
              is VIDEO) — override by passing it explicitly.
            </div>
          </div>
        </details>

        <div className="flex items-center justify-end gap-2">
          <Link
            href="/admin/creatives"
            className="btn-secondary"
          >
            Cancel
          </Link>
          <button type="submit" className="btn-primary">
            Import
          </button>
        </div>
      </form>
    </div>
  );
}

function decodeErrors(b64: string | undefined): string[] {
  if (!b64) return [];
  try {
    return Buffer.from(b64, "base64").toString("utf8").split("\n").filter(Boolean);
  } catch {
    return [];
  }
}
