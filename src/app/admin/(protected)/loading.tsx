export default function AdminSectionLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Đang tải dữ liệu">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-7 w-56 rounded-lg bg-slate-200/80" />
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-lg bg-slate-200/70" />
          <div className="h-9 w-32 rounded-lg bg-slate-200/80" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200/70" />
            <div className="h-7 w-16 rounded bg-slate-200/90" />
            <div className="h-2 w-full rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex flex-wrap gap-2.5">
          <div className="h-10 min-w-[220px] flex-1 rounded-lg bg-slate-100" />
          <div className="h-10 w-44 rounded-lg bg-slate-100" />
        </div>
        <div className="space-y-2 pt-2">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-lg bg-slate-100/80"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
