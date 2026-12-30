import React from 'react';

const pageDefinitions = [
  { match: (path) => path === '/' || path === '/dashboard', title: 'Dashboard', type: 'dashboard' },
  { match: (path) => path === '/analytics', title: 'Analytics', type: 'analytics' },
  { match: (path) => path === '/financial', title: 'Financial management', type: 'financial' },
  { match: (path) => path === '/bookings/calendar', title: 'Booking calendar', type: 'calendar' },
  { match: (path) => path === '/home-page', title: 'Home page editor', type: 'editor' },
  { match: (path) => path === '/profile', title: 'Profile', type: 'profile' },
  { match: (path) => path === '/staff-management', title: 'Staff management', type: 'table' },
  { match: (path) => path === '/customers', title: 'Customers', type: 'table' },
  { match: (path) => path === '/customers/new' || /^\/customers\/[^/]+\/edit$/.test(path), title: 'Customer form', type: 'form' },
  { match: (path) => /^\/customers\/[^/]+$/.test(path), title: 'Customer details', type: 'detail' },
  { match: (path) => path === '/referrals', title: 'Referrals', type: 'table' },
  { match: (path) => path === '/referrals/configuration', title: 'Referral configuration', type: 'settings' },
  { match: (path) => path === '/promotional-contacts', title: 'Promotional contacts', type: 'table' },
  { match: (path) => path === '/rules-regulations', title: 'Rules and regulations', type: 'settings' },
  { match: (path) => path === '/points', title: 'Points management', type: 'table' },
  { match: (path) => path === '/backups', title: 'Backups', type: 'financial' },
  { match: (path) => path.startsWith('/enquiries/') && path.endsWith('/lead'), title: 'Lead details', type: 'detail' },
  { match: (path) => path === '/enquiries' || path.startsWith('/enquiries/'), title: 'Enquiries', type: 'table' },
  { match: (path) => /^\/leads\/[^/]+$/.test(path), title: 'Lead details', type: 'detail' },
  { match: (path) => path === '/document-management', title: 'Document management', type: 'table' },
  { match: (path) => path === '/tour-offers', title: 'Tour offers', type: 'table' },
  { match: (path) => path === '/destinations', title: 'Destinations', type: 'table' },
  { match: (path) => path === '/hotels', title: 'Hotels', type: 'table' },
  { match: (path) => path === '/vendors', title: 'Vendors', type: 'table' },
  { match: (path) => path === '/vehicles', title: 'Vehicles', type: 'table' },
  { match: (path) => path === '/quotations/new', title: 'Create quotation', type: 'form' },
  { match: (path) => path === '/quotations', title: 'Quotations', type: 'table' },
  { match: (path) => /^\/quotations\/[^/]+$/.test(path), title: 'Quotation details', type: 'detail' },
  { match: (path) => path === '/bookings/new', title: 'Create booking', type: 'form' },
  { match: (path) => path === '/bookings', title: 'Bookings', type: 'table' },
  { match: (path) => /^\/bookings\/[^/]+$/.test(path), title: 'Booking details', type: 'detail' },
  { match: (path) => path === '/tour-packages', title: 'Tour packages', type: 'table' },
  { match: (path) => path === '/tour-packages/new' || /^\/tour-packages\/[^/]+\/edit$/.test(path), title: 'Tour package form', type: 'form' },
  { match: (path) => path === '/tour-variants/new' || /^\/tour-packages\/[^/]+\/variants\/(?:new|[^/]+\/edit)$/.test(path), title: 'Tour variant form', type: 'form' },
  { match: (path) => path === '/tour-variants', title: 'Tour variants', type: 'table' },
  { match: (path) => path.startsWith('/tour-packages/') && path.endsWith('/variants'), title: 'Tour variants', type: 'table' },
  { match: (path) => path.startsWith('/tour-packages/') && path.endsWith('/reviews'), title: 'Tour reviews', type: 'detail' },
  { match: (path) => path.startsWith('/tour-packages/') && path.endsWith('/details'), title: 'Tour details', type: 'detail' },
  { match: (path) => path === '/users', title: 'Users', type: 'table' },
  { match: (path) => path === '/projects', title: 'Projects', type: 'table' },
  { match: (path) => path === '/qr-codes', title: 'QR codes', type: 'table' },
  { match: (path) => path === '/tech-provider', title: 'Tech providers', type: 'table' },
  { match: (path) => path === '/subscription-packs', title: 'Subscription packs', type: 'table' },
  { match: (path) => path === '/subscriptions', title: 'Subscriptions', type: 'table' },
  { match: (path) => path === '/custom-pricing', title: 'Custom pricing', type: 'settings' },
  { match: (path) => path === '/ai-providers', title: 'AI providers', type: 'table' },
  { match: (path) => path === '/ai-pricing', title: 'AI pricing', type: 'settings' },
];

const Pulse = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-surface-muted ${className}`} />
);

function PageHeading({ title }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-content sm:text-2xl">{title}</h1>
        <Pulse className="h-3 w-56 max-w-full" />
      </div>
      <Pulse className="h-10 w-28 shrink-0 rounded-xl" />
    </div>
  );
}

function MetricCards({ count = 4 }) {
  const columnsClass = count === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4';
  return (
    <div className={`grid grid-cols-2 gap-3 ${columnsClass}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <Pulse className="h-3 w-20" />
          <Pulse className="mt-4 h-7 w-24" />
          <Pulse className="mt-3 h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

function TableSkeleton({ rows = 6, columns = 4 }) {
  const columnTemplate = `repeat(${columns}, minmax(0, 1fr))`;
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="grid gap-4 border-b border-border bg-surface-muted px-4 py-4" style={{ gridTemplateColumns: columnTemplate }}>
        {Array.from({ length: columns }, (_, index) => <Pulse key={index} className="h-3 w-24 max-w-full" />)}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="grid gap-4 border-b border-border/70 px-4 py-4 last:border-b-0" style={{ gridTemplateColumns: columnTemplate }}>
          {Array.from({ length: columns }, (_, column) => (
            <Pulse key={column} className={`h-4 max-w-full ${column === 0 ? 'w-36' : 'w-24'}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <MetricCards count={5} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <Pulse className="h-5 w-44" />
          <Pulse className="mt-5 h-64 w-full rounded-xl" />
        </section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <Pulse className="h-5 w-40" />
          <div className="mt-5 space-y-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Pulse className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2"><Pulse className="h-3 w-32" /><Pulse className="h-3 w-20" /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <TableSkeleton rows={4} columns={5} />
    </>
  );
}

function CalendarSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-5 flex items-center justify-between"><Pulse className="h-8 w-8" /><Pulse className="h-5 w-40" /><Pulse className="h-8 w-8" /></div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }, (_, index) => <Pulse key={index} className="h-14 rounded-xl sm:h-20" />)}
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-5">
        <Pulse className="h-5 w-44" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: 4 }, (_, index) => <Pulse key={index} className="h-20 rounded-xl" />)}
        </div>
      </section>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <section key={index} className="rounded-2xl border border-border bg-surface p-4">
            <Pulse className="h-3 w-24" /><Pulse className="mt-3 h-5 w-36" />
          </section>
        ))}
      </div>
      <div className="flex gap-3 overflow-hidden border-b border-border pb-3">
        {Array.from({ length: 5 }, (_, index) => <Pulse key={index} className="h-8 w-24 shrink-0 rounded-full" />)}
      </div>
      <section className="rounded-2xl border border-border bg-surface p-5">
        <Pulse className="h-5 w-48" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="space-y-2"><Pulse className="h-3 w-24" /><Pulse className="h-4 w-40 max-w-full" /></div>
          ))}
        </div>
      </section>
      <TableSkeleton rows={3} columns={4} />
    </>
  );
}

function FormSkeleton() {
  return (
    <>
      <div className="flex gap-2 overflow-hidden">{Array.from({ length: 4 }, (_, index) => <Pulse key={index} className="h-9 w-32 shrink-0 rounded-xl" />)}</div>
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <Pulse className="h-5 w-56" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className={`space-y-2 ${index === 6 ? 'sm:col-span-2' : ''}`}>
              <Pulse className="h-3 w-28" /><Pulse className="h-11 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function EditorSkeleton() {
  return (
    <>
      <div className="flex gap-2 overflow-hidden">{Array.from({ length: 5 }, (_, index) => <Pulse key={index} className="h-9 w-28 shrink-0 rounded-full" />)}</div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <section className="space-y-5 rounded-2xl border border-border bg-surface p-5">
          <Pulse className="h-5 w-48" />
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="space-y-2"><Pulse className="h-3 w-32" /><Pulse className="h-11 w-full rounded-xl" /></div>)}
        </section>
        <section className="rounded-2xl border border-border bg-surface p-4">
          <Pulse className="h-5 w-36" /><Pulse className="mt-4 aspect-video w-full rounded-xl" />
          <div className="mt-4 space-y-3"><Pulse className="h-4 w-3/4" /><Pulse className="h-3 w-full" /><Pulse className="h-3 w-5/6" /></div>
        </section>
      </div>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-5">
      {Array.from({ length: 3 }, (_, section) => (
        <section key={section} className="rounded-2xl border border-border bg-surface p-5">
          <Pulse className="h-5 w-44" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {Array.from({ length: section === 0 ? 4 : 2 }, (_, index) => (
              <div key={index} className="space-y-2"><Pulse className="h-3 w-28" /><Pulse className="h-11 w-full rounded-xl" /></div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <>
      <section className="flex flex-wrap gap-3 rounded-2xl border border-border bg-surface p-4">
        {Array.from({ length: 4 }, (_, index) => <Pulse key={index} className="h-10 w-40 max-w-full rounded-xl" />)}
      </section>
      <MetricCards count={4} />
      <section className="rounded-2xl border border-border bg-surface p-5">
        <Pulse className="h-5 w-40" /><Pulse className="mt-5 h-64 w-full rounded-xl" />
      </section>
      <TableSkeleton rows={4} columns={5} />
    </>
  );
}

function FinancialSkeleton() {
  return (
    <>
      <div className="flex gap-2 overflow-hidden">{Array.from({ length: 5 }, (_, index) => <Pulse key={index} className="h-9 w-28 shrink-0 rounded-full" />)}</div>
      <MetricCards count={4} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <TableSkeleton rows={5} columns={5} />
        <section className="rounded-2xl border border-border bg-surface p-5"><Pulse className="h-5 w-40" /><Pulse className="mt-5 h-48 w-full rounded-xl" /></section>
      </div>
    </>
  );
}

function ProfileSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <section className="flex flex-col items-center rounded-2xl border border-border bg-surface p-6">
        <Pulse className="h-28 w-28 rounded-full" /><Pulse className="mt-4 h-5 w-36" /><Pulse className="mt-2 h-3 w-48 max-w-full" />
        <Pulse className="mt-6 h-10 w-full rounded-xl" />
      </section>
      <FormSkeleton />
    </div>
  );
}

function getPageDefinition(pathname) {
  return pageDefinitions.find(({ match }) => match(pathname)) || { title: 'Page', type: 'table' };
}

export default function PageSkeleton({ pathname = '/' }) {
  const { title, type } = getPageDefinition(pathname);
  let content;

  switch (type) {
    case 'dashboard': content = <DashboardSkeleton />; break;
    case 'analytics': content = <AnalyticsSkeleton />; break;
    case 'financial': content = <FinancialSkeleton />; break;
    case 'calendar': content = <CalendarSkeleton />; break;
    case 'detail': content = <DetailSkeleton />; break;
    case 'form': content = <FormSkeleton />; break;
    case 'editor': content = <EditorSkeleton />; break;
    case 'profile': content = <ProfileSkeleton />; break;
    case 'settings': content = <SettingsSkeleton />; break;
    default: content = <TableSkeleton />;
  }

  return (
    <div className="min-h-[55vh] space-y-5" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading {title}…</span>
      <PageHeading title={title} />
      {content}
    </div>
  );
}
