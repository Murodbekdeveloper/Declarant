import type { NextRequest } from "next/server";
import { TNVED_SAMPLE } from "@/lib/tnved-mock";

/**
 * GET /reference/api/tnvedList/:code
 *
 * Mirrors the original cargo.customs.uz DataTables endpoint.
 *
 * Behaviour:
 *  - If CARGO_API_BASE is configured, the request (incl. the caller's
 *    Cookie/session) is proxied to the real upstream — so in production,
 *    served on the authenticated domain, this returns live TNVED data.
 *  - Otherwise it serves the local sample, filtered/paginated the same way,
 *    so the search works in development.
 */
export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/reference/api/tnvedList/[code]">,
) {
  const { code } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const sEcho = Number(sp.get("sEcho") ?? "1");

  // ----- Proxy to the real upstream when configured -----
  const upstream = process.env.CARGO_API_BASE;
  if (upstream) {
    const target = `${upstream.replace(/\/$/, "")}/reference/api/tnvedList/${code}?${sp.toString()}`;
    const res = await fetch(target, {
      headers: {
        // forward the session so the authenticated endpoint accepts it
        cookie: req.headers.get("cookie") ?? "",
        accept: "application/json",
      },
      cache: "no-store",
    });
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
    });
  }

  // ----- Local fallback: filter the sample like server-side DataTables -----
  const search = (sp.get("sSearch") ?? "").trim().toLowerCase();
  const start = Number(sp.get("iDisplayStart") ?? "0");
  const length = Number(sp.get("iDisplayLength") ?? "8");
  const sortDir = (sp.get("sSortDir_0") ?? "asc").toLowerCase();

  let rows = TNVED_SAMPLE;
  if (search) {
    rows = rows.filter(
      (r) => r.id.toLowerCase().includes(search) || r.name.toLowerCase().includes(search),
    );
  }

  const sorted = [...rows].sort((a, b) =>
    sortDir === "desc" ? b.id.localeCompare(a.id) : a.id.localeCompare(b.id),
  );
  const page = sorted.slice(start, start + length);

  return Response.json({
    sEcho,
    iTotalRecords: TNVED_SAMPLE.length,
    iTotalDisplayRecords: rows.length,
    aaData: page,
  });
}
