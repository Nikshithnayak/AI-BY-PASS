import { describe, expect, it } from "vitest";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { buildHomepageJsonLd, TECHNICAL_GUIDES, TOOL_HUBS } from "@/lib/seo";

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
    expect(botRule?.userAgent).toContain("Googlebot");
    expect(botRule?.allow).toContain("/ai-audio-cleaner");
    expect(botRule?.allow).toContain("/video-image-enhancer");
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
    expect(body).toContain("/guides/strip-c2pa-exif-ai-metadata");
    expect(body.split("\n").length).toBeLessThan(120);
  });
});
