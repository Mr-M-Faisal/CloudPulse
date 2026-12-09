import Link from "next/link";

export default function ServerNotFound() {
  return (
    <section className="panel max-w-lg p-6">
      <h1 className="text-2xl font-semibold">Server not found</h1>
      <Link href="/servers" className="action action-secondary mt-4">Back to servers</Link>
    </section>
  );
}
