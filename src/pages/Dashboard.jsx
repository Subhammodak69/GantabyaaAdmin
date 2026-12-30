import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bus, Calendar, CheckCircle2, Clock, Compass, Hotel, MapPin, RefreshCw, Star, TrendingUp, XCircle } from 'lucide-react';
import ManagementTable from '../component/common/ManagementTable';
import { apiCall } from '../utils/apiCall';

const statusConfig = {
  confirmed: { label: 'Confirmed', icon: CheckCircle2, cls: 'border text-success bg-success-soft border-success' },
  pending: { label: 'Pending', icon: Clock, cls: 'border text-warning bg-warning-soft border-warning' },
  cancelled: { label: 'Cancelled', icon: XCircle, cls: 'border text-danger bg-danger-soft border-danger' },
};

const colorMap = {
  emerald: { bg: 'bg-success-soft', text: 'text-success', ring: 'ring-success' },
  blue: { bg: 'bg-info-soft', text: 'text-info', ring: 'ring-info' },
  violet: { bg: 'bg-primary-soft', text: 'text-primary', ring: 'ring-primary' },
  amber: { bg: 'bg-warning-soft', text: 'text-warning', ring: 'ring-warning' },
  rose: { bg: 'bg-danger-soft', text: 'text-danger', ring: 'ring-danger' },
  cyan: { bg: 'bg-primary-soft', text: 'text-primary', ring: 'ring-primary' },
  orange: { bg: 'bg-warning-soft', text: 'text-warning', ring: 'ring-warning' },
  yellow: { bg: 'bg-warning-soft', text: 'text-warning', ring: 'ring-warning' },
};

const formatNumber = value => Number(value || 0).toLocaleString('en-IN');

const formatCurrency = (amount, currency) => {
  const value = Number(amount || 0);
  const code = typeof currency === 'string' ? currency.trim().toUpperCase() : '';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: code.length === 3 ? code : 'INR',
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency || ''} ${formatNumber(value)}`.trim();
  }
};

const formatDate = value => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
};

const formatGrowth = value => {
  const growth = Number(value || 0);
  return `${growth > 0 ? '+' : ''}${growth}%`;
};

//This is Dashboard
const Dashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiCall('/api/v1/admin/dashboard', 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.success === false) {
        throw new Error(payload?.message || payload?.detail || `Dashboard request failed (${response.status})`);
      }
      setDashboard(payload?.data || {});
    } catch (requestError) {
      setError(requestError.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const currentDateLabel = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (loading && !dashboard) {
    return <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-content-subtle"><RefreshCw className="h-4 w-4 animate-spin" />Loading dashboard...</div>;
  }

  if (error && !dashboard) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-danger">{error}</p>
        <button type="button" onClick={loadDashboard} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const summary = dashboard?.summary || {};
  const platform = dashboard?.platform_metrics || {};
  const analytics = dashboard?.revenue_analytics || {};
  const monthlyHistory = Array.isArray(analytics.monthly_history) ? analytics.monthly_history : [];
  const destinations = Array.isArray(dashboard?.top_destinations) ? dashboard.top_destinations : [];
  const bookings = Array.isArray(dashboard?.recent_bookings) ? dashboard.recent_bookings : [];
  const filteredBookings = activeTab === 'all'
    ? bookings
    : bookings.filter(booking => String(booking.status || '').toLowerCase() === activeTab);

  const stats = [
    { id: 'revenue', label: 'Total Revenue', value: formatCurrency(summary.total_revenue?.amount, summary.total_revenue?.currency), change: summary.total_revenue?.growth_percentage, sub: summary.total_revenue?.comparison_period, color: 'emerald' },
    { id: 'due', label: 'Due Amount', value: formatCurrency(summary.due_amount, summary.total_revenue?.currency), color: 'rose' },
    { id: 'bookings', label: 'Total Bookings', value: formatNumber(summary.total_bookings?.count), change: summary.total_bookings?.growth_percentage, sub: summary.total_bookings?.comparison_period, color: 'blue' },
    { id: 'users', label: 'Registered Users', value: formatNumber(summary.registered_users?.count), change: summary.registered_users?.growth_percentage, sub: summary.registered_users?.comparison_period, color: 'violet' },
    { id: 'trips', label: 'Active Trips', value: formatNumber(summary.active_trips?.count), change: summary.active_trips?.growth_percentage, sub: summary.active_trips?.comparison_period, color: 'amber' },
  ];
  const quickStats = [
    { label: 'Hotels Listed', value: platform.hotels_listed, icon: Hotel, color: 'rose' },
    { label: 'Tour Packages', value: platform.tour_packages, icon: Compass, color: 'cyan' },
    { label: 'Bus Routes', value: platform.bus_routes, icon: Bus, color: 'orange' },
    { label: 'Average Rating', value: platform.average_rating, icon: Star, color: 'yellow' },
  ];
  const maxRevenue = Math.max(...monthlyHistory.map(item => Number(item.revenue) || 0), 0);
  const bookingCurrency = bookings.find(booking => booking.currency)?.currency || summary.total_revenue?.currency;

  return (
    <div className="space-y-3 pb-6">
      <div className="text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-content md:text-3xl">Travel Operations Overview</h1>
            <p className="mt-1 text-sm text-content-subtle">{currentDateLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {[
              { label: "Today's Bookings", value: formatNumber(summary.today_bookings) },
              { label: "Today's Revenue", value: formatCurrency(summary.today_revenue, bookingCurrency) },
              { label: 'Pending Actions', value: formatNumber(summary.pending_actions) },
            ].map(item => (
              <div key={item.label} className="rounded-xl border border-border bg-surface-muted px-3 py-2 text-center">
                <p className="text-[10px] uppercase tracking-wide text-content-subtle">{item.label}</p>
                <p className="mt-1 text-lg font-bold text-content">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5 xl:gap-4">
        {stats.map(stat => {
          const color = colorMap[stat.color];
          const growth = Number(stat.change || 0);
          const GrowthIcon = growth < 0 ? ArrowDownRight : ArrowUpRight;
          return (
            <div key={stat.id} className="group min-w-0 rounded-2xl border bg-surface p-3 shadow-sm transition-shadow duration-200 hover:shadow-md border-border sm:p-4 xl:p-5">
              <div className="flex items-start justify-between gap-1">
                <span className="min-w-0 text-[10px] font-semibold uppercase leading-3 tracking-wide text-content-subtle sm:text-xs sm:leading-normal">{stat.label}</span>
                <div className={`shrink-0 rounded-lg p-2 ${color.bg} ${color.text} ring-1 ${color.ring} sm:rounded-xl sm:p-2.5 xl:p-3`}><TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" /></div>
              </div>
              <div className="mt-2 sm:mt-3"><span className="whitespace-nowrap text-base font-bold leading-5 text-content sm:text-xl xl:text-2xl">{stat.value}</span></div>
              {stat.change !== undefined && (
                <div className="mt-1 flex flex-wrap items-center gap-x-1">
                  <GrowthIcon className={`h-3 w-3 shrink-0 ${growth < 0 ? 'text-danger' : 'text-success'}`} />
                  <span className={`text-[10px] font-semibold sm:text-xs ${growth < 0 ? 'text-danger' : 'text-success'}`}>{formatGrowth(growth)}</span>
                  <span className="hidden text-xs text-content-subtle sm:inline">{stat.sub || ''}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-4 md:grid-cols-4">
        {quickStats.map(item => {
          const Icon = item.icon;
          const color = colorMap[item.color];
          return (
            <div key={item.label} className="flex items-center gap-4 rounded-xl border bg-surface p-4 shadow-sm border-border">
              <div className={`shrink-0 rounded-xl p-3 ${color.bg} ${color.text}`}><Icon className="h-5 w-5" /></div>
              <div><p className="text-xl font-bold text-content">{item.value ?? '-'}</p><p className="mt-0.5 text-xs text-content-subtle">{item.label}</p></div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-2xl border bg-surface p-6 shadow-sm border-border lg:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <div><h2 className="flex items-center gap-2 text-base font-bold text-content"><TrendingUp className="h-4 w-4 text-info" />Revenue Analytics</h2><p className="mt-0.5 text-xs text-content-subtle">Monthly revenue history</p></div>
            <div className="text-right"><p className="text-xl font-bold text-content">{formatCurrency(analytics.current_month_revenue, summary.total_revenue?.currency)}</p><p className={`flex items-center justify-end gap-1 text-xs font-medium ${Number(analytics.growth_this_month_percentage) < 0 ? 'text-danger' : 'text-success'}`}><ArrowUpRight className="h-3 w-3" />{formatGrowth(analytics.growth_this_month_percentage)} this month</p></div>
          </div>
          {monthlyHistory.length ? (
            <div className="flex h-36 items-end gap-3 px-2 pt-4">
              {monthlyHistory.map((item, index) => {
                const revenue = Number(item.revenue) || 0;
                const height = maxRevenue ? Math.max((revenue / maxRevenue) * 100, 2) : 2;
                return <div key={`${item.month}-${index}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={formatCurrency(revenue, summary.total_revenue?.currency)}><span className="max-w-full truncate text-[10px] font-semibold text-info">{formatCurrency(revenue, summary.total_revenue?.currency)}</span><div className="relative w-full overflow-hidden rounded-t-md" style={{ height: `${height}px` }}><div className={`absolute inset-0 rounded-t-md ${index === monthlyHistory.length - 1 ? 'bg-gradient-to-t from-info to-primary' : 'bg-gradient-to-t from-info to-info-soft'}`} /></div><span className="text-[10px] font-medium text-content-subtle">{item.month}</span></div>;
              })}
            </div>
          ) : <p className="py-12 text-center text-sm text-content-subtle">No revenue history available</p>}
          <div className="mt-4 grid grid-cols-1 min-[340px]:grid-cols-3 divide-x divide-border border-t border-border pt-4">
            {[
              { label: 'Avg / Month', value: formatCurrency(analytics.average_monthly_revenue, summary.total_revenue?.currency) },
              { label: 'Peak Month', value: analytics.peak_month || '-' },
              { label: 'Growth YoY', value: formatGrowth(analytics.yoy_growth_percentage) },
            ].map(item => <div key={item.label} className="px-4 text-center first:pl-0 last:pr-0"><p className="text-sm font-bold text-content">{item.value}</p><p className="mt-0.5 text-xs text-content-subtle">{item.label}</p></div>)}
          </div>
        </div>

        <div className="rounded-2xl border bg-surface p-6 shadow-sm border-border lg:col-span-2">
          <h2 className="mb-5 flex items-center gap-2 text-base font-bold text-content"><MapPin className="h-4 w-4 text-primary" />Top Destinations</h2>
          {destinations.length ? <div className="space-y-4">{destinations.map((destination, index) => {
            const maxBookings = Math.max(...destinations.map(item => Number(item.total_bookings) || 0), 0);
            const width = maxBookings ? (Number(destination.total_bookings || 0) / maxBookings) * 100 : 0;
            return <div key={`${destination.rank}-${destination.name}`}><div className="mb-1.5 flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2">{destination.image_url ? <img src={destination.image_url} alt={destination.image_alt || destination.name || ""} className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-content-subtle"><MapPin className="h-4 w-4" /></span>}<span className="truncate text-sm font-semibold text-content-muted">{destination.name}</span><span className="text-[10px] font-bold text-content-subtle">#{destination.rank ?? index + 1}</span></div><span className="shrink-0 text-xs font-semibold text-content-subtle">{formatNumber(destination.total_bookings)}</span></div><div className="h-2 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-gradient-to-r from-info to-primary transition-[width] duration-700" style={{ width: `${width}%` }} /></div></div>;
          })}</div> : <p className="py-8 text-center text-sm text-content-subtle">No destination data available</p>}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-surface shadow-sm border-border">
        <div className="flex flex-col justify-between gap-4 border-b border-border p-6 sm:flex-row sm:items-center">
          <div><h2 className="flex items-center gap-2 text-base font-bold text-content"><Calendar className="h-4 w-4 text-info" />Recent Bookings</h2><p className="mt-0.5 text-xs text-content-subtle">Latest travel reservations across the platform</p></div>
          <div className="flex gap-2 rounded-xl bg-surface-muted p-1">{['all', 'confirmed', 'pending', 'cancelled'].map(tab => <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`rounded-2xl px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${activeTab === tab ? 'text-content shadow-sm bg-surface' : 'text-content-subtle hover:text-content-muted'}`}>{tab}</button>)}</div>
        </div>
        <div className="overflow-x-auto"><ManagementTable><table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/80 text-xs font-semibold uppercase tracking-wider text-content-subtle"><tr><th className="px-6 py-4">Booking</th><th className="px-6 py-4">Traveller</th><th className="px-6 py-4">Destination</th><th className="px-6 py-4">Package</th><th className="px-6 py-4">Amount</th><th className="px-6 py-4">Date</th><th className="px-6 py-4">Status</th></tr></thead>
          <tbody className="divide-y divide-border">{filteredBookings.length === 0 ? <tr><td colSpan="7" className="px-6 py-12 text-center text-sm text-content-subtle">No bookings found</td></tr> : filteredBookings.map(booking => {
            const status = statusConfig[String(booking.status || '').toLowerCase()] || { label: booking.status || 'Unknown', icon: Clock, cls: 'border border-border bg-surface-muted text-content-muted' };
            const StatusIcon = status.icon;
            return <tr key={booking.booking_id} className="transition-colors hover:bg-surface-muted/60"><td className="px-6 py-4 font-mono text-xs font-semibold text-primary">{booking.booking_code || booking.booking_number || booking.booking_id || '—'}</td><td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-info-soft text-xs font-bold text-info">{booking.customer?.initials || '—'}</div><span className="text-sm font-semibold text-content">{booking.customer?.name || '-'}</span></div></td><td className="px-6 py-4 text-sm text-content-muted">{booking.destination || '-'}</td><td className="px-6 py-4 text-xs text-content-subtle">{booking.package_name || '-'}</td><td className="px-6 py-4 font-semibold text-content">{formatCurrency(booking.amount, booking.currency)}</td><td className="px-6 py-4 text-xs text-content-subtle">{formatDate(booking.booking_date)}</td><td className="px-6 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${status.cls}`}><StatusIcon className="h-3 w-3" />{status.label}</span></td></tr>;
          })}</tbody>
        </table></ManagementTable></div>
        <div className="flex items-center justify-between border-t border-border px-6 py-3"><p className="text-xs text-content-subtle">Showing {filteredBookings.length} of {bookings.length} bookings</p><button type="button" aria-label="Refresh dashboard" title="Refresh dashboard" onClick={loadDashboard} className="inline-flex items-center gap-2 text-sm font-semibold text-info hover:text-info"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">Refresh</span></button></div>
      </div>
    </div>
  );
};

export default Dashboard;
