export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold text-blue-700">BrightPath PPDK</h1>
      <p className="text-slate-600 text-center max-w-md">
        Accessible digital learning platform for special needs children at
        PPDK USM.
      </p>
      <div className="flex flex-col gap-2 text-sm text-slate-500">
        <p>Scaffold status: M1 infrastructure in progress</p>
        <p>Student app &amp; teacher dashboard routes arrive with M3/M8.</p>
      </div>
    </main>
  );
}
