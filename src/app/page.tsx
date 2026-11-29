import { Suspense } from "react";
import { Workbench } from "@/components/Workbench";

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F4F6F9]" />}>
      <Workbench />
    </Suspense>
  );
}
