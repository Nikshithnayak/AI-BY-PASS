import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GET as getGuideMd1 } from "@/app/guides/strip-c2pa-exif-ai-metadata/md/route";
import { GET as getGuideMd2 } from "@/app/guides/clean-ai-watermarks-pdf-resumes-audio/md/route";
import { GET as getImageSitemap } from "@/app/image-sitemap.xml/route";
import { GET as getLlmsFullTxt } from "@/app/llms-full.txt/route";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { buildHomepageJsonLd, TECHNICAL_GUIDES, TOOL_HUBS, toIsoDateTime } from "@/lib/seo";

describe("SEO, Structured Data, Sitemap, Robots & GEO Discovery", () => {
  it("generates complete Schema.org JSON-LD graph without deprecated HowTo markup", () => {
    const graphDoc = buildHomepageJsonLd();
    expect(graphDoc["@context"]).toBe("https://schema.org");

    const types = graphDoc["@graph"].map((node) => node["@type"]);
    expect(types).toContain("Organization");
    expect(types).toContain("WebSite");
    expect(types).toContain("WebPage");
    expect(types).toContain("WebApplication");
    expect(types).toContain("ItemList");
    expect(types).not.toContain("HowTo");

    const websiteNode = graphDoc["@graph"].find((n) => n["@type"] === "WebSite") as {
      name: string;
      url: string;
      alternateName?: string[];
    };
    expect(websiteNode.name).toBe("AI CONTENT REMOVER");
    expect(websiteNode.url).toBe("https://www.aicontentremover.in/");
    expect(websiteNode.alternateName).toContain("aicontentremover");

    const listNode = graphDoc["@graph"].find((n) => n["@type"] === "ItemList") as {
      itemListElement: Array<{ url: string }>;
    };
    expect(listNode.itemListElement).toHaveLength(TOOL_HUBS.length);
  });

  it("includes all 6 specialized tool hubs and guides in sitemap without auth forms", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    for (const hub of TOOL_HUBS) {
      expect(urls.some((u) => u.endsWith(`/${hub.slug}`))).toBe(true);
    }
    for (const guide of TECHNICAL_GUIDES) {
      expect(urls.some((u) => u.endsWith(`/guides/${guide.slug}`))).toBe(true);
    }
    expect(urls.some((u) => u.endsWith("/guides"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/metadata-inspector"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/tools/metadata-inspector"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/tools/unicode-text-cleaner"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/tools/video-metadata-checker"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/about"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/contact"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/authors/nikshith-nayak"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/login"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/forgot-password"))).toBe(false);
  });

  it("allows Googlebot and AI search crawlers while blocking private workspaces in robots.txt", () => {
    const cfg = robots();
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
    const botRule = rules.find((r) => Array.isArray(r.userAgent) && r.userAgent.includes("OAI-SearchBot"));

    expect(botRule).toBeDefined();
    expect(botRule?.userAgent).toContain("Claude-SearchBot");
    expect(botRule?.userAgent).toContain("PerplexityBot");
    expect(botRule?.userAgent).toContain("GPTBot");
    expect(botRule?.userAgent).toContain("ClaudeBot");
    expect(botRule?.userAgent).toContain("Google-Extended");
    expect(botRule?.userAgent).toContain("Googlebot");
    expect(botRule?.userAgent).toContain("Googlebot-Image");
    expect(botRule?.allow).toContain("/ai-audio-cleaner");
    expect(botRule?.allow).toContain("/favicon.ico");
    expect(botRule?.allow).toContain("/favicon-96x96.png");
    expect(botRule?.allow).toContain("/icon-512x512.png");
    expect(botRule?.allow).toContain("/logo-nav.webp");
    expect(botRule?.allow).toContain("/video-image-enhancer");
    expect(botRule?.allow).toContain("/metadata-inspector");
    expect(botRule?.allow).toContain("/tools/metadata-inspector");
    expect(botRule?.allow).toContain("/llms.txt");
    expect(botRule?.disallow).toContain("/api/");
  });

  it("serves valid llmstxt.org compliant /llms.txt discovery file", async () => {
    const res = await getLlmsTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("# AI Content Remover");
    expect(body).toContain("/ai-audio-cleaner");
    expect(body).toContain("/video-image-enhancer");
    expect(body).toContain("/gemini-watermark-remover");
    expect(body).toContain("/metadata-inspector");
    expect(body).toContain("/tools/metadata-inspector");
    expect(body).toContain("/about");
    expect(body).toContain("/compare");
    expect(body).toContain("/llms-full.txt");
    expect(body).toContain("/guides/remove-instagram-ai-info-label");
    expect(body).toContain("/guides/strip-c2pa-exif-ai-metadata");
    expect(body.split("\n").length).toBeLessThan(120);
  });

  it("serves /llms-full.txt, markdown guides, and valid ARD v0.91 .well-known/ard.json", async () => {
    const fullRes = await getLlmsFullTxt();
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers.get("content-type")).toContain("text/markdown");
    const fullBody = await fullRes.text();
    expect(fullBody).toContain("# AI CONTENT REMOVER");
    expect(fullBody).toContain("gemini-watermark-remover");
    expect(fullBody).toContain("chatgpt-claude-invisible-watermark-remover");
    expect(fullBody).toContain("/.well-known/ard.json");

    const md1 = await getGuideMd1();
    expect(md1.status).toBe(200);
    expect(md1.headers.get("content-type")).toContain("text/markdown");
    expect(await md1.text()).toContain("C2PA");

    const md2 = await getGuideMd2();
    expect(md2.status).toBe(200);
    expect(await md2.text()).toContain("Zero-Width");

    const ardRaw = fs.readFileSync(
      path.resolve("public/.well-known/ard.json"),
      "utf8"
    );
    const ard = JSON.parse(ardRaw);
    expect(Array.isArray(ard.entries)).toBe(true);
    expect(ard.entries.length).toBeGreaterThanOrEqual(1);
    expect(ard.entries[0]["@context"]).toBe("https://agenticresourcediscovery.org/context/v1");
    expect(ard.entries[0].identifier).toBe("urn:air:aicontentremover.in:skill:media-cleaner");
    expect(ard.entries[0].type).toBe("application/agent-skills+md");
    expect(ard.entries[0].url).toBe("https://www.aicontentremover.in/llms.txt");
    expect(Array.isArray(ard.entries[0].representativeQueries)).toBe(true);
  });

  it("serves valid image-sitemap URLs without 404 routes", async () => {
    const imgXmlRes = await getImageSitemap();
    expect(imgXmlRes.status).toBe(200);
    const imgXml = await imgXmlRes.text();
    expect(imgXml).toContain("https://www.aicontentremover.in/ai-image-remover");
    expect(imgXml).not.toContain("/ai-image-cleaner");

    expect(toIsoDateTime("2026-12-02")).toBe("2026-12-02T08:00:00Z");
    expect(toIsoDateTime("2026-12-02T12:00:00Z")).toBe("2026-12-02T12:00:00Z");
  });
});
