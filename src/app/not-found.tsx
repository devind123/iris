import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="px-5 py-20 md:px-10">
      <h1 className="text-[34px] tracking-[-0.035em]">This page isn&apos;t here</h1>
      <p className="mt-2 mb-6 text-soft">The case may belong to another visitor&apos;s workspace.</p>
      <Link href="/work" className={buttonVariants()}>Go to My work</Link>
    </div>
  );
}
