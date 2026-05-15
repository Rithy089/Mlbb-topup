export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <h1 className="text-4xl font-bold">
          MLBB Top Up
        </h1>

        <p className="mt-4 text-slate-400">
          Fast and cheap Mobile Legends diamonds top up.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">
              86 Diamonds
            </h2>

            <p className="mt-2 text-slate-400">
              Fast delivery
            </p>

            <button className="mt-6 rounded-xl bg-blue-600 px-4 py-2 font-medium hover:bg-blue-500">
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}