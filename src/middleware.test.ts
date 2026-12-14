import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { config, middleware } from "./middleware";

/** Uten Supabase-oppsett slipper updateSession alt gjennom, så her testes bare rutingen. */
const req = (path: string, host = "northguest.com", headers: Record<string, string> = {}) =>
  new NextRequest(`https://${host}${path}`, { headers: { host, ...headers } });
const rewrite = (res: Response) => {
  const to = res.headers.get("x-middleware-rewrite");
  return to ? new URL(to).pathname + new URL(to).search : null;
};
const lang = (res: Response) => res.headers.get("x-middleware-request-x-fjordly-lang");

describe("middleware: språk i adressen", () => {
  it("skriver /sv/priser om til /priser med språket i et hode", async () => {
    const res = await middleware(req("/sv/priser?x=1"));
    expect(rewrite(res)).toBe("/priser?x=1");
    expect(lang(res)).toBe("sv");
  });
  it("skriver /en om til forsiden", async () => {
    const res = await middleware(req("/en"));
    expect(rewrite(res)).toBe("/");
    expect(lang(res)).toBe("en");
  });
  it("markedssider uten prefiks er norske når land og valg er ukjent", async () => {
    const res = await middleware(req("/priser"));
    expect(rewrite(res)).toBeNull();
    expect(lang(res)).toBe("nb");
  });
  it("sender besøkende til språket for landet sitt, men eget valg går foran", async () => {
    const ua = { "user-agent": "Mozilla/5.0 (Macintosh) Safari/605.1.15" };
    const dk = await middleware(req("/priser", "northguest.com", { ...ua, "x-vercel-ip-country": "DK" }));
    expect(dk.status).toBe(307);
    expect(new URL(dk.headers.get("location")!).pathname).toBe("/da/priser");
    const chosen = await middleware(req("/priser", "northguest.com", { ...ua, "x-vercel-ip-country": "DK", cookie: "fjordly_lang=nb" }));
    expect(lang(chosen)).toBe("nb");
    const sv = await middleware(req("/", "northguest.com", { ...ua, "x-vercel-ip-country": "NO", cookie: "fjordly_lang=sv" }));
    expect(new URL(sv.headers.get("location")!).pathname).toBe("/sv");
    const no = await middleware(req("/", "northguest.com", { ...ua, "x-vercel-ip-country": "NO" }));
    expect(lang(no)).toBe("nb");
    const bot = await middleware(req("/", "northguest.com", { "user-agent": "Googlebot/2.1", "x-vercel-ip-country": "US" }));
    expect(lang(bot)).toBe("nb");
    const blog = await middleware(req("/blogg", "northguest.com", { ...ua, "x-vercel-ip-country": "SE" }));
    expect(lang(blog)).toBe("nb");
  });
  it("sender prefiks på norske sider til adressen uten prefiks", async () => {
    const res = await middleware(req("/sv/blogg"));
    expect(res.status).toBe(308);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/blogg");
  });
  it("setter ikke språk for appen, og fjerner hodet hvis det kommer utenfra", async () => {
    const res = await middleware(req("/app", "northguest.com", { "x-fjordly-lang": "fi" }));
    expect(rewrite(res)).toBeNull();
    expect(lang(res)).toBeNull();
    expect(res.headers.get("x-middleware-override-headers") ?? "").not.toContain("x-fjordly-lang");
  });
  it("lar ukjente stier med prefiks gå til 404 på riktig språk", async () => {
    const res = await middleware(req("/da/finnes-ikke"));
    expect(rewrite(res)).toBeNull();
    expect(lang(res)).toBe("da");
  });
});

describe("middleware: vertenes nettsider", () => {
  it("skriver robots.txt og sitemap.xml om på underdomener", async () => {
    expect(rewrite(await middleware(req("/robots.txt", "hytta.northguest.site")))).toBe("/s/hytta/robots.txt");
    expect(rewrite(await middleware(req("/sitemap.xml", "hytta.northguest.site")))).toBe("/s/hytta/sitemap.xml");
  });
  it("bruker ikke språkprefiks på vertenes sider", async () => {
    const res = await middleware(req("/sv/priser", "hytta.northguest.site"));
    expect(rewrite(res)).toBe("/s/hytta/sv/priser");
    expect(lang(res)).toBeNull();
  });
  it("lar plattformens egne robots.txt og sitemap.xml være", async () => {
    for (const p of ["/robots.txt", "/sitemap.xml"]) {
      const res = await middleware(req(p));
      expect(rewrite(res)).toBeNull();
      expect(res.headers.get("location")).toBeNull();
    }
  });
  it("matcheren slipper .txt og .xml inn, men ikke bilder", () => {
    const re = new RegExp(`^${config.matcher[0]}$`);
    expect(re.test("/robots.txt")).toBe(true);
    expect(re.test("/sitemap.xml")).toBe(true);
    expect(re.test("/sv/priser")).toBe(true);
    expect(re.test("/bilde.png")).toBe(false);
    expect(re.test("/_next/static/x.js")).toBe(false);
  });
});
