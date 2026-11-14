export default function Loading() {
  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="h-3 w-40 animate-pulse rounded bg-white/10" />
      <div className="mt-3 h-8 w-2/3 max-w-xl animate-pulse rounded bg-white/10" />
      <div className="mt-3 h-3 w-full max-w-2xl animate-pulse rounded bg-white/6" />
      <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-white/6 bg-white/[0.03]" />
        ))}
      </div>
      <div className="mt-6 h-64 animate-pulse rounded-2xl border border-white/6 bg-white/[0.03]" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl border border-white/6 bg-white/[0.03]" />
        ))}
      </div>
    </main>
  );
}
