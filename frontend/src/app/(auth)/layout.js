import Brand from "@/components/layout/Brand";

export default function AuthLayout({ children }) {
  return (
    <main className="mx-auto grid max-w-md gap-8 px-6 py-12 sm:py-20">
      <Brand />
      {children}
    </main>
  );
}
