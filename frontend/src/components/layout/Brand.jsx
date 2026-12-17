import Image from "next/image";
import Link from "next/link";

export default function Brand({ dark = false, href = "/" }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2.5 text-[1.15rem] font-bold tracking-[-.04em] ${dark ? "text-white" : "text-ink"}`}>
      <Image src="/icon.svg" width={40} height={40} alt="" className="brand-mark" unoptimized loading="eager" />
      <span>Cloud<span className="text-brand">Pulse</span></span>
    </Link>
  );
}
