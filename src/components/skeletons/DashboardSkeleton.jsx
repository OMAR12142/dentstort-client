import Card from '../Card';

export default function DashboardSkeleton() {
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-neutral-light/40">
        <div className="space-y-2">
          <div className="skeleton h-8 w-52 bg-base-300 rounded-lg border-0 shadow-none" />
          <div className="skeleton h-4 w-64 bg-base-300 rounded-lg border-0 shadow-none" />
        </div>
        <div className="skeleton h-10 w-full sm:w-64 bg-base-300 rounded-xl border-0 shadow-none" />
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
        {/* Left column: 4 KPI cards + shifts + earnings */}
        <div className="lg:col-span-2 xl:col-span-3 space-y-6 sm:space-y-8">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse p-4 shadow-none">
                <div className="flex items-center justify-between mb-3">
                  <div className="skeleton w-9 h-9 rounded-xl bg-base-300 border-0 shadow-none" />
                  <div className="skeleton w-14 h-5 rounded-lg bg-base-300 border-0 shadow-none" />
                </div>
                <div className="skeleton h-7 w-24 bg-base-300 rounded-lg mb-2 border-0 shadow-none" />
                <div className="skeleton h-3 w-20 bg-base-300 rounded-lg border-0 shadow-none" />
              </Card>
            ))}
          </div>

          <Card className="animate-pulse p-5 shadow-none space-y-3">
            <div className="skeleton h-6 w-40 bg-base-300 rounded-lg border-0 shadow-none" />
            <div className="skeleton h-14 w-full bg-base-300 rounded-xl border-0 shadow-none" />
            <div className="skeleton h-14 w-full bg-base-300 rounded-xl border-0 shadow-none" />
          </Card>
        </div>

        {/* Right column: Appointments + Tasks */}
        <div className="space-y-6 sm:space-y-8">
          {[1, 2].map((i) => (
            <Card key={i} className="animate-pulse p-5 shadow-none space-y-3">
              <div className="skeleton h-6 w-44 bg-base-300 rounded-lg border-0 shadow-none" />
              <div className="skeleton h-16 w-full bg-base-300 rounded-xl border-0 shadow-none" />
              <div className="skeleton h-16 w-full bg-base-300 rounded-xl border-0 shadow-none" />
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
