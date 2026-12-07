"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, FileSearch, ShieldCheck } from "lucide-react";
import { inspectUnicodeText } from "@/lib/client-forensics";

const SAMPLE_AI_TEXT =
  "Here is a sample AI draft\u200B containing invisible zero-width\u200D spaces and Cyrillic \u043E / \u0430 homoglyphs.\u{E0001}";

export function UnicodeTextCleanerClient() {
  const [rawText, setRawText] = useState(SAMPLE_AI_TEXT);
  const [copied, setCopied] = useState(false);

  const audit = inspectUnicodeText(rawText);
  const totalRemoved =
    audit.zeroWidthCount + audit.unicodeTagCount + audit.homoglyphCount;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
          <FileSearch className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
          <span>Browser Unicode Watermark &amp; Homoglyph Scrubber</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          100% Local Browser Memory — Zero Text Sent to Servers
        </span>
      </div>

      <div className="space-y-4 text-xs">
        <div>
          <label
            htmlFor="unicode-cleaner-input"
            className="mb-1.5 block font-semibold text-slate-800"
          >
            Paste ChatGPT, Claude, Gemini, or DeepSeek text to detect and remove invisible tokens
          </label>
          <textarea
            id="unicode-cleaner-input"
            rows={6}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setCopied(false);
            }}
            placeholder="Paste drafted prose, code, essays, or resume bullets here..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Zero-Width Invisible Chars</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
              {audit.zeroWidthCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Unicode Tag Block (U+E0000)</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
              {audit.unicodeTagCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Cyrillic Lookalike Homoglyphs</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-slate-900">
              {audit.homoglyphCount}
            </p>
          </div>
        </div>

        {audit.examples.length > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
            <span className="font-semibold">
              Detected &amp; scrubbed {totalRemoved} hidden signal
              {totalRemoved === 1 ? "" : "s"}:{" "}
            </span>
            <span className="font-mono-tabular">{audit.examples.join(" · ")}</span>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] font-medium text-emerald-900">
            Clean UTF-8 verified: zero hidden invisible markers or Cyrillic homoglyphs present.
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="mb-1.5 text-[11px] font-semibold text-slate-700">
            Cleaned Output Preview (Normalized UTF-8)
          </p>
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
            {audit.cleaned || "Paste text above to inspect cleaned UTF-8 output."}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(audit.cleaned);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied Clean UTF-8" : "Copy Clean UTF-8"}
          </button>

          <Link
            href="/resume-pdf-ai-remover"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Need PDF / DOCX w:rsid &amp; ATS Audit?
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
