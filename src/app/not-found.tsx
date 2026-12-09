import Link from "next/link";
import { ArrowLeft, Compass, FileSearch } from "lucide-react";
import { StudioBar } from "@/components/StudioBar";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      <StudioBar />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
            <FileSearch className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono-tabular text-xs font-bold uppercase tracking-widest text-[#2563EB]">
            Error 404
          </p>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Page Not Found
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
            The URL you requested does not exist or may have moved. Jump back to the AI Content
            Remover studio or open one of our dedicated media cleaning hubs below.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Studio Home
            </Link>
            <Link
              href="/gemini-watermark-remover"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Compass className="h-3.5 w-3.5 text-[#2563EB]" />
              Gemini Watermark Remover
            </Link>
            <Link
              href="/guides"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Technical Guides
            </Link>
            <Link
              href="/billing"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Plans &amp; Pricing
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
