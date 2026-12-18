import PublicAppearance from "@/components/workspace/Appearance";
import Brand from "@/components/layout/Brand";
import ProductPreview from "@/components/layout/ProductPreview";

export default function AuthLayout({ children }) {
  return (
    <main className="auth-shell grid min-h-dvh lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:px-12">
        <div className="flex items-center justify-between"><Brand /><PublicAppearance /></div>
        <div className="mx-auto grid w-full max-w-[28rem] flex-1 content-center py-8 sm:py-12">{children}</div>
      </div>
      <aside className="auth-art hidden min-w-0 place-items-center px-10 py-14 lg:grid xl:px-20" aria-label="CloudPulse product preview">
        <div className="w-full max-w-[35rem]">
          <h2 className="max-w-[15ch] text-[clamp(2rem,3.3vw,3.5rem)] leading-[1.08] font-semibold tracking-[-.055em]">See what’s happening across your stack.</h2>
          <p className="mt-4 mb-7 max-w-[23rem] text-base leading-7 text-muted">Live server metrics, endpoint checks, and incidents in one workspace.</p>
          <div className="auth-preview"><ProductPreview /></div>
        </div>
      </aside>
    </main>
  );
}
