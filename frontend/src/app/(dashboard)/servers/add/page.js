import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AddServerForm from "@/components/servers/AddServerForm";

export default function AddServerPage() {
  return (
    <section className="max-w-xl">
      <Link href="/servers" className="inline-flex items-center gap-2 text-sm text-teal-300 hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Back to servers
      </Link>
      <AddServerForm />
    </section>
  );
}
