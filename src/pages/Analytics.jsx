import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  Target,
  Users,
  X,
} from 'lucide-react';
import SelectField from '../component/common/SelectField';
import {
  fetchAnalyticsDashboard,
  fetchAnalyticsOverview,
  fetchConversionFunnel,
  fetchLeadScoreDistribution,
  fetchLiveStats,
  fetchTopEvents,
  fetchTopPages,
  fetchUtmPerformance,
  fetchVisitorDetails,
  fetchVisitors,
} from '../api/analytics';
import { requestAdminRealtimeSnapshot } from '../realtime/socket';

const numberFormat = value => Number(value || 0).toLocaleString('en-IN');
const dateFormat = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};
const durationFormat = value => {
  const seconds = Number(value || 0);
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
};
const moneyFormat = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const ANALYTICS_REALTIME_EVENTS = new Set([
  'visitor_connected',
  'visitor_disconnected',
  'visitor_identified',
  'visitor_location_updated',
  'page_view',
  'page_navigation',
  'activity',
  'click',
  'session_updated',
  'live_stats',
  'analytics:visitor_identified',
  'analytics.visitor_identified',
  'analytics:session_started',
  'analytics.session_started',
  'analytics:session_heartbeat',
  'analytics.session_heartbeat',
  'analytics:session_ended',
  'analytics.session_ended',
  'analytics:visitor_event',
  'analytics.visitor_event',
]);
const LIVE_ACTIVITY_EVENTS = new Set([
  'visitor_connected',
  'visitor_disconnected',
  'visitor_identified',
  'visitor_location_updated',
  'page_view',
  'page_navigation',
  'activity',
  'click',
  'session_updated',
  'session_started',
  'session_heartbeat',
  'session_ended',
  'visitor_event',
]);

const canonicalEventName = eventName => eventName?.replace(/^analytics[:.]/, '') || '';

function liveActivityLabel(eventName, payload) {
  const event = canonicalEventName(eventName);
  if (event === 'page_view' || event === 'page_navigation') return `Viewed ${payload.page || 'a page'}`;
  if (event === 'activity') return String(payload.activity || 'Activity').replaceAll('_', ' ');
  if (event === 'click') return `Clicked ${payload.selector || 'an element'}`;
  if (event === 'visitor_connected') return 'Came online';
  if (event === 'visitor_disconnected') return 'Went offline';
  if (event === 'visitor_identified') return payload.customer_id ? 'Identified as customer' : 'Visitor identified';
  if (event === 'visitor_event') return String(payload.event_name || 'Visitor event').replaceAll('_', ' ');
  if (event === 'session_started') return `Started session${payload.landing_page ?` on ${payload.landing_page}` : ''}`;
  if (event === 'session_ended') return 'Ended session';
  if (event === 'session_heartbeat') return 'Active session';
  if (event === 'session_updated') return String(payload.activity || 'Session updated').replaceAll('_', ' ');
  if (event === 'visitor_location_updated') return 'Location updated';
  return event.replaceAll('_', ' ');
}

function Card({ children, className = '' }) {
  return <section className={`rounded-2xl border bg-surface p-5 shadow-sm border-border ${className}`}>{children}</section>;
}

function SectionTitle({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary-soft p-2 text-primary"><Icon className="h-4 w-4" /></div>
        <div>
          <h2 className="font-semibold text-content">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-content-subtle">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ message = 'No data available for this period.' }) {
  return <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-content-subtle">{message}</div>;
}

function ProfileAvatar({ src, name, isCustomer = false }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-xs font-semibold text-content-muted">
      {src ? <img src={src} alt={name || 'Customer profile'} className="h-full w-full object-cover" /> : initials || (isCustomer ? <Users className="h-4 w-4" /> : <Eye className="h-4 w-4" />)}
    </span>
  );
}

function TrackedVisitorRow({ visitor, onViewDetails, isOnline }) {
  const isCustomer = Boolean(visitor.customer_id);
  const displayName = isCustomer ? visitor.customer_name || 'Customer' : visitor.visitor_code || 'Anonymous visitor';
  return (
    <tr>
      <td className="py-3">
        <div className="flex items-center gap-3">
          <ProfileAvatar src={visitor.customer_profile_pic} name={displayName} isCustomer={isCustomer} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{displayName}</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-content-subtle">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOnline ? 'bg-success' : 'bg-surface-muted'}`} />
              <span className="truncate">{isOnline ? 'Online' : 'Offline'} · {isCustomer ? visitor.customer_email || visitor.customer_mobile || 'Customer account' : visitor.fingerprint || 'No fingerprint'}</span>
            </p>
          </div>
        </div>
      </td>
      <td className="py-3">{[visitor.city, visitor.country].filter(Boolean).join(', ') || 'Unknown'}</td>
      <td className="py-3">{[visitor.device, visitor.browser, visitor.os].filter(Boolean).join(' · ') || 'Unknown'}</td>
      <td className="py-3 text-content-subtle">{dateFormat(visitor.last_seen)}</td>
      <td className="py-3 text-right"><button type="button" onClick={() => onViewDetails(visitor)} className="rounded-lg border border-border px-3 py-1.5 font-semibold text-primary hover:bg-primary-soft">View profile</button></td>
    </tr>
  );
}

function TrackedVisitorCard({ visitor, onViewDetails, isOnline }) {
  const isCustomer = Boolean(visitor.customer_id);
  const displayName = isCustomer ? visitor.customer_name || 'Customer' : visitor.visitor_code || 'Anonymous visitor';
  return (
    <article className="rounded-xl border border-border p-3">
      <div className="flex items-center gap-3">
        <ProfileAvatar src={visitor.customer_profile_pic} name={displayName} isCustomer={isCustomer} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-content-subtle">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOnline ? 'bg-success' : 'bg-surface-muted'}`} />
            <span className="truncate">{isOnline ? 'Online' : 'Offline'} · {isCustomer ? visitor.customer_email || visitor.customer_mobile || 'Customer account' : visitor.fingerprint || 'No fingerprint'}</span>
          </p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div className="min-w-0">
          <dt className="text-content-subtle">Location</dt>
          <dd className="mt-0.5 break-words">{[visitor.city, visitor.country].filter(Boolean).join(', ') || 'Unknown'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-content-subtle">Device</dt>
          <dd className="mt-0.5 break-words">{[visitor.device, visitor.browser, visitor.os].filter(Boolean).join(' · ') || 'Unknown'}</dd>
        </div>
        <div className="col-span-2 min-w-0">
          <dt className="text-content-subtle">Last seen</dt>
          <dd className="mt-0.5">{dateFormat(visitor.last_seen)}</dd>
        </div>
      </dl>
      <button type="button" onClick={() => onViewDetails(visitor)} className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-soft">View profile</button>
    </article>
  );
}

const Analytics = () => {
  const [dateFilter, setDateFilter] = useState('90d');
  const [overview, setOverview] = useState(null);
  const [businessDashboard, setBusinessDashboard] = useState(null);
  const [topPages, setTopPages] = useState([]);
  const [topEvents, setTopEvents] = useState([]);
  const [utmPerformance, setUtmPerformance] = useState([]);
  const [scoreDistribution, setScoreDistribution] = useState([]);
  const [funnel, setFunnel] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [liveVisitors, setLiveVisitors] = useState([]);
  const [liveActivities, setLiveActivities] = useState([]);
  const [expandedLiveVisitors, setExpandedLiveVisitors] = useState([]);
  const [livePresenceError, setLivePresenceError] = useState('');
  const [visitorPagination, setVisitorPagination] = useState({});
  const [visitorPage, setVisitorPage] = useState(1);
  const [visitorSearch, setVisitorSearch] = useState('');
  const [visitorSearchInput, setVisitorSearchInput] = useState('');
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [visitorsLoading, setVisitorsLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState('');
  const realtimeRefreshTimer = useRef(null);
  const livePresenceRevision = useRef(0);
  const visitorRequestRevision = useRef(0);
  const analyticsRequestRevision = useRef(0);

  const loadAnalytics = useCallback(async () => {
    const requestRevision = ++analyticsRequestRevision.current;
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      fetchAnalyticsOverview(dateFilter),
      fetchTopPages(dateFilter),
      fetchTopEvents(dateFilter),
      fetchUtmPerformance(dateFilter),
      fetchLeadScoreDistribution(dateFilter),
      fetchConversionFunnel(dateFilter),
    ]);

    if (requestRevision !== analyticsRequestRevision.current) return;

    const [overviewResult, pagesResult, eventsResult, utmResult, scoresResult, funnelResult] = results;
    if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value);
    if (pagesResult.status === 'fulfilled') setTopPages(pagesResult.value);
    if (eventsResult.status === 'fulfilled') setTopEvents(eventsResult.value);
    if (utmResult.status === 'fulfilled') setUtmPerformance(utmResult.value);
    if (scoresResult.status === 'fulfilled') setScoreDistribution(scoresResult.value);
    if (funnelResult.status === 'fulfilled') setFunnel(funnelResult.value);

    const firstFailure = results.find(result => result.status === 'rejected');
    if (firstFailure) setError(firstFailure.reason?.message || 'Some analytics data could not be loaded.');
    setLoading(false);
  }, [dateFilter]);

  const loadBusinessDashboard = useCallback(async () => {
    try {
      setBusinessDashboard(await fetchAnalyticsDashboard());
    } catch (requestError) {
      setError(requestError.message || 'Unable to load analytics dashboard.');
    }
  }, []);

  const loadVisitors = useCallback(async () => {
    const requestRevision = ++visitorRequestRevision.current;
    setVisitorsLoading(true);
    try {
      const result = await fetchVisitors({ search: visitorSearch, page: visitorPage, pageSize: 20, dateFilter });
      if (requestRevision === visitorRequestRevision.current) {
        setVisitors(result.items);
        setVisitorPagination(result.pagination);
      }
    } catch (requestError) {
      if (requestRevision === visitorRequestRevision.current) setError(requestError.message || 'Unable to load visitors.');
    } finally {
      if (requestRevision === visitorRequestRevision.current) setVisitorsLoading(false);
    }
  }, [visitorPage, visitorSearch, dateFilter]);

  const loadLivePresence = useCallback(async () => {
    const revision = livePresenceRevision.current;
    try {
      const result = await fetchLiveStats();
      if (revision === livePresenceRevision.current) {
        setLiveVisitors(Array.isArray(result.active_visitors) ? result.active_visitors : []);
        setLivePresenceError('');
      }
    } catch (requestError) {
      setLivePresenceError(requestError.message || 'Unable to load live visitor activity.');
    }
  }, []);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);
  useEffect(() => { loadBusinessDashboard(); }, [loadBusinessDashboard]);
  useEffect(() => { loadVisitors(); }, [loadVisitors]);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setVisitorPage(1);
      setVisitorSearch(visitorSearchInput);
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [visitorSearchInput]);
  useEffect(() => {
    loadLivePresence();
    requestAdminRealtimeSnapshot();
  }, [loadLivePresence]);

  useEffect(() => {
    const handleRealtimeEvent = event => {
      const detail = event.detail || {};
      const eventName = detail.event || '';
      const payload = detail.payload || {};
      const canonicalEvent = canonicalEventName(eventName);
      const visitorId = payload.visitor_id;
      if (eventName === 'live_stats') {
        livePresenceRevision.current += 1;
        if (Array.isArray(payload.active_visitors)) {
          setLiveVisitors(payload.active_visitors);
          setLivePresenceError('');
        } else if (!requestAdminRealtimeSnapshot()) {
          loadLivePresence();
        }
      } else if (visitorId && ['visitor_connected', 'visitor_disconnected', 'visitor_identified', 'page_view', 'page_navigation', 'activity', 'click', 'session_updated', 'visitor_location_updated'].includes(canonicalEvent)) {
        livePresenceRevision.current += 1;
        setLiveVisitors(current => {
          if (canonicalEvent === 'visitor_disconnected') return current.filter(visitor => visitor.visitor_id !== visitorId);
          const existing = current.find(visitor => visitor.visitor_id === visitorId);
          if (!existing && canonicalEvent !== 'visitor_connected') return current;
          const timestamp = payload.timestamp || payload.created_at || new Date().toISOString();
          const updated = {
            ...(existing || {}),
            ...payload,
            visitor_id: visitorId,
            page: payload.page || payload.landing_page || existing?.page || null,
            activity: payload.activity || (canonicalEvent === 'page_view' ? 'page_view' : existing?.activity),
            last_activity: payload.last_activity || timestamp,
            visitor_type: payload.visitor_type || (payload.customer_id ? 'customer' : existing?.visitor_type || 'visitor'),
            is_anonymous: payload.is_anonymous ?? (payload.customer_id !== undefined ? !payload.customer_id : existing?.is_anonymous ?? true),
          };
          return existing
            ? current.map(visitor => visitor.visitor_id === visitorId ? updated : visitor)
            : [updated, ...current];
        });
      }

      if (visitorId && LIVE_ACTIVITY_EVENTS.has(canonicalEvent)) {
        const occurredAt = payload.timestamp || payload.created_at || payload.started_at || payload.ended_at || new Date().toISOString();
        const activityId = payload.event_id || `${visitorId}:${canonicalEvent}:${occurredAt}`;
        setLiveActivities(current => [
          { id: activityId, visitorId, event: canonicalEvent, label: liveActivityLabel(eventName, payload), occurredAt, visitorType: payload.visitor_type || (payload.customer_id ? 'customer' : 'visitor') },
          ...current.filter(item => item.id !== activityId),
        ].slice(0, 30));
      }

      if (ANALYTICS_REALTIME_EVENTS.has(eventName)) {
        window.clearTimeout(realtimeRefreshTimer.current);
        realtimeRefreshTimer.current = window.setTimeout(() => {
          loadAnalytics();
          loadVisitors();
        }, 250);
      }
    };
    window.addEventListener('cobtravels:realtime:event', handleRealtimeEvent);
    return () => {
      window.removeEventListener('cobtravels:realtime:event', handleRealtimeEvent);
      window.clearTimeout(realtimeRefreshTimer.current);
    };
  }, [loadAnalytics, loadLivePresence, loadVisitors]);

  const openVisitor = async visitor => {
    setDetailsLoading(true);
    try {
      setSelectedVisitor(await fetchVisitorDetails(visitor.id));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load visitor details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const maxScoreCount = Math.max(...scoreDistribution.map(item => Number(item.count) || 0), 1);
  const maxFunnelCount = Math.max(...funnel.map(item => Number(item.visitor_count) || 0), 1);
  const maxPageViews = Math.max(...topPages.map(item => Number(item.views) || 0), 1);
  const maxEventCount = Math.max(...topEvents.map(item => Number(item.count) || 0), 1);
  const pageTotal = visitorPagination.total_pages || 1;
  const dateFilterOptions = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'this_week', label: 'This week' },
    { value: 'this_month', label: 'This month' },
    { value: '60d', label: 'Last 60 days' },
    { value: '90d', label: 'Last 90 days' },
  ];
  const selectedDateFilter = dateFilterOptions.find(option => option.value === dateFilter) || dateFilterOptions[5];
  const periodLabel = selectedDateFilter.label.toLowerCase();

  const statCards = useMemo(() => [
    { label: 'Total Visitors', value: overview?.total_visitors, icon: Users, color: 'indigo' },
    { label: 'Visitors in Period', value: overview?.visitors_today, icon: Eye, color: 'blue' },
    { label: 'Live Visitors', value: liveVisitors.length, icon: Activity, color: 'emerald' },
    { label: 'Events in Period', value: overview?.total_events_today, icon: BarChart3, color: 'violet' },
    { label: 'Average Lead Score', value: Number(overview?.average_lead_score || 0).toFixed(2), icon: Target, color: 'amber' },
    { label: 'High-intent Visitors', value: overview?.high_intent_visitors_count, icon: Target, color: 'rose' },
  ], [liveVisitors.length, overview]);

  return (
    <div className="space-y-5 pb-8 text-content">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Visitor intelligence</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-content-subtle">Understand traffic, intent, conversion, and live visitor activity.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <SelectField
              options={dateFilterOptions}
              value={selectedDateFilter}
              onChange={option => setDateFilter(option?.value || '90d')}
              isSearchable={false}
              menuPlacement="auto"
            />
          </div>
          <button type="button" onClick={() => { loadAnalytics(); loadVisitors(); loadBusinessDashboard(); }} className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
            <RefreshCw className={`h-4 w-4 ${loading || visitorsLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-warning bg-warning-soft px-4 py-3 text-sm text-warning">{error}</div>}

      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {statCards.map(card => {
          const Icon = card.icon;
          const isLiveCard = card.label === 'Live Visitors';
          const hasLiveVisitors = isLiveCard && liveVisitors.length > 0;
          return (
            <Card key={card.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">{card.label}</span>
                <span className="relative flex h-4 w-4 items-center justify-center">
                  {hasLiveVisitors && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/30" />}
                  <Icon className={`relative h-4 w-4 ${hasLiveVisitors ? 'animate-pulse text-success' : 'text-primary'}`} />
                </span>
              </div>
              <p className={`mt-3 text-2xl font-bold ${hasLiveVisitors ? 'animate-pulse text-success' : ''}`}>{loading && !overview ? '—' : numberFormat(card.value)}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle icon={Target} title="Conversion funnel" subtitle={`Visitor movement for ${periodLabel}`} />
          {funnel.length ? <div className="space-y-4">{funnel.map(item => <div key={item.stage}><div className="mb-1 flex justify-between text-xs"><span className="font-semibold">{item.stage}</span><span className="text-content-subtle">{numberFormat(item.visitor_count)} · {Number(item.conversion_rate || 0).toFixed(1)}%</span></div><div className="h-3 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-gradient-to-r from-primary to-primary" style={{ width: `${Math.max(2, (Number(item.visitor_count) / maxFunnelCount) * 100)}%` }} /></div></div>)}</div> : <EmptyState />}
        </Card>

        <Card>
          <SectionTitle icon={Target} title="Lead-score distribution" subtitle="Current lead intent" />
          {scoreDistribution.length ? <div className="space-y-4">{scoreDistribution.map(item => <div key={item.score_range}><div className="mb-1 flex justify-between text-xs"><span>{item.score_range}</span><strong>{numberFormat(item.count)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-warning" style={{ width: `${Math.max(2, (Number(item.count) / maxScoreCount) * 100)}%` }} /></div></div>)}</div> : <EmptyState />}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <SectionTitle icon={Globe2} title="Top pages" subtitle={`Most viewed pages for ${periodLabel}`} />
          {topPages.length ? <div className="space-y-3">{topPages.map(item => <div key={item.page}><div className="flex items-center justify-between gap-3 text-xs"><span className="truncate font-medium" title={item.page}>{item.page}</span><span className="shrink-0 text-content-subtle">{numberFormat(item.views)} views · {numberFormat(item.unique_visitors)} unique</span></div><div className="mt-1 h-2 rounded-full bg-surface-muted"><div className="h-full rounded-full bg-info" style={{ width: `${Math.max(2, (Number(item.views) / maxPageViews) * 100)}%` }} /></div></div>)}</div> : <EmptyState />}
        </Card>

        <Card>
          <SectionTitle icon={Activity} title="Top events" subtitle={`Most frequent telemetry events for ${periodLabel}`} />
          {topEvents.length ? <div className="space-y-3">{topEvents.map(item => <div key={item.event_name} className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate text-xs font-medium">{item.event_name}</span><span className="rounded-full bg-surface-muted px-2 py-1 text-[10px] font-semibold text-content-muted">{item.category || 'Other'}</span><div className="w-24"><div className="h-2 rounded-full bg-surface-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (Number(item.count) / maxEventCount) * 100)}%` }} /></div></div><strong className="w-12 text-right text-xs">{numberFormat(item.count)}</strong></div>)}</div> : <EmptyState />}
        </Card>
      </div>

      <Card>
        <SectionTitle icon={MapPin} title="UTM performance" subtitle={`Campaign sessions and conversion for ${periodLabel}`} />
        {utmPerformance.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="border-b border-border text-[10px] uppercase tracking-wider text-content-subtle"><tr><th className="pb-3">Source</th><th className="pb-3">Medium</th><th className="pb-3">Campaign</th><th className="pb-3 text-right">Sessions</th><th className="pb-3 text-right">Conversions</th><th className="pb-3 text-right">Avg. duration</th></tr></thead><tbody className="divide-y divide-border">{utmPerformance.map((item, index) => <tr key={`${item.utm_source}-${item.utm_medium}-${item.utm_campaign}-${index}`}><td className="py-3 font-semibold">{item.utm_source || '—'}</td><td className="py-3">{item.utm_medium || '—'}</td><td className="py-3">{item.utm_campaign || '—'}</td><td className="py-3 text-right">{numberFormat(item.session_count)}</td><td className="py-3 text-right font-semibold text-success">{numberFormat(item.conversion_count)}</td><td className="py-3 text-right">{durationFormat(item.avg_duration_seconds)}</td></tr>)}</tbody></table></div> : <EmptyState />}
      </Card>

      <Card>
        <SectionTitle icon={BarChart3} title="Business snapshot" subtitle="Analytics dashboard totals from the backend" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['New enquiries today', businessDashboard?.today?.new_enquiries],
            ['New bookings today', businessDashboard?.today?.new_bookings],
            ['Today revenue', moneyFormat(businessDashboard?.today?.revenue)],
            ['Pending collections', moneyFormat(businessDashboard?.today?.pending_collections)],
            ['Confirmed revenue', moneyFormat(businessDashboard?.future_business?.confirmed_revenue)],
            ['Projected profit', moneyFormat(businessDashboard?.future_business?.projected_profit)],
            ['Confirmed bookings', businessDashboard?.pipeline?.confirmed_bookings_count],
            ['Pipeline conversion', `${Number(businessDashboard?.pipeline?.conversion_rate || 0).toFixed(1)}%`],
          ].map(([label, value]) => <div key={label} className="rounded-xl bg-surface-muted p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">{label}</p><p className="mt-1 text-lg font-bold">{value ?? '—'}</p></div>)}
        </div>
      </Card>

      <Card>
        <SectionTitle icon={Activity} title="Live visitors" subtitle="Select a visitor to expand their activity" action={<div className="flex items-center gap-3 text-[11px] font-semibold"><span className="inline-flex items-center gap-1.5 text-info"><span className="relative flex h-2 w-2">{liveVisitors.length > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />}<span className={`relative inline-flex h-2 w-2 rounded-full ${liveVisitors.length > 0 ? 'bg-success' : 'bg-surface-muted'}`} /></span>{numberFormat(liveVisitors.filter(visitor => visitor.visitor_type === 'customer' || visitor.customer_id).length)} customers</span><span className="text-content-subtle">{numberFormat(liveVisitors.filter(visitor => visitor.visitor_type !== 'customer' && !visitor.customer_id).length)} visitors</span></div>} />
        {livePresenceError && <p className="mb-3 text-xs text-warning">{livePresenceError}</p>}
        {liveVisitors.length ? <div className="divide-y divide-border">
          {liveVisitors.map(visitor => {
            const isCustomer = visitor.visitor_type === 'customer' || Boolean(visitor.customer_id);
            const displayName = isCustomer ? visitor.customer_name || 'Customer' : visitor.visitor_code || 'Anonymous visitor';
            const activities = liveActivities.filter(item => item.visitorId === visitor.visitor_id);
            const isExpanded = expandedLiveVisitors.includes(visitor.visitor_id);
            return <div key={visitor.visitor_id} className="py-2">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedLiveVisitors(current => isExpanded
                  ? current.filter(id => id !== visitor.visitor_id)
                  : [...current, visitor.visitor_id])}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-muted"
              >
                <span className="relative shrink-0">
                  <ProfileAvatar src={visitor.customer_profile_pic} name={displayName} isCustomer={isCustomer} />
                  <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-surface bg-success" />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-semibold">{displayName}</span>
                    <span className={`text-[10px] font-semibold uppercase ${isCustomer ? 'text-info' : 'text-success'}`}>{isCustomer ? 'Customer' : 'Visitor'}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-content-subtle">{visitor.page || visitor.current_url || 'Page not reported'} · {[visitor.city, visitor.country].filter(Boolean).join(', ') || visitor.device || 'Location unknown'}</span>
                </span>
                <span className="hidden shrink-0 text-xs text-content-subtle sm:block">{String(visitor.activity || 'Browsing').replaceAll('_', ' ')} · {dateFormat(visitor.last_activity)}</span>
                <span className="shrink-0 text-[10px] text-content-subtle">{activities.length} events</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-content-subtle transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
              </button>
              {isExpanded && <div className="ml-[3.25rem] mr-2 mt-2 border-l border-border py-1 pl-4">
                {activities.length ? <div className="space-y-3">{activities.map(item => <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0"><p className="font-medium">{item.label}</p><p className="mt-0.5 truncate text-content-subtle">{visitor.page || visitor.current_url || ''}</p></div>
                  <time className="shrink-0 text-[10px] text-content-subtle">{dateFormat(item.occurredAt)}</time>
                </div>)}</div> : <p className="text-xs text-content-subtle">No activity events received yet.</p>}
              </div>}
            </div>;
          })}
        </div> : <EmptyState message="No customers or visitors are active right now." />}
      </Card>

      <Card>
        <SectionTitle icon={Users} title="Tracked visitors" subtitle="Customer and visitor profiles, including offline visitors" action={<div className="flex items-center gap-2 rounded-full bg-success-soft px-3 py-1 text-[10px] font-semibold text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" />Realtime enabled</div>} />
        <div className="mb-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input aria-label="Search tracked visitors" value={visitorSearchInput} onChange={event => setVisitorSearchInput(event.target.value)} placeholder="Search customer, fingerprint, IP, city, country..." className="w-full rounded-xl border border-border bg-surface py-3 pl-9 pr-3 text-sm outline-none focus:border-primary" />
          </div>
        </div>
        {visitorsLoading ? <div className="flex justify-center p-10"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : visitors.length ? <>
          <div className="space-y-3 lg:hidden">{visitors.map(visitor => <TrackedVisitorCard key={visitor.id} visitor={visitor} onViewDetails={openVisitor} isOnline={liveVisitors.some(active => active.visitor_id === visitor.id)} />)}</div>
          <div className="hidden overflow-x-auto lg:block"><table className="w-full text-left text-xs"><thead className="border-b border-border text-[10px] uppercase tracking-wider text-content-subtle"><tr><th className="pb-3">Profile</th><th className="pb-3">Location</th><th className="pb-3">Device</th><th className="pb-3">Last seen</th><th className="pb-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-border">{visitors.map(visitor => <TrackedVisitorRow key={visitor.id} visitor={visitor} onViewDetails={openVisitor} isOnline={liveVisitors.some(active => active.visitor_id === visitor.id)} />)}</tbody></table></div>
        </> : <EmptyState message="No visitors match this search." />}
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xs"><span className="text-content-subtle">{numberFormat(visitorPagination.total_items)} total visitors</span><div className="flex items-center gap-2"><button type="button" disabled={!visitorPagination.has_previous} onClick={() => setVisitorPage(page => Math.max(1, page - 1))} className="rounded-lg border border-border p-1.5 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><span>Page {visitorPage} of {pageTotal}</span><button type="button" disabled={!visitorPagination.has_next} onClick={() => setVisitorPage(page => page + 1)} className="rounded-lg border border-border p-1.5 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div></div>
      </Card>

      {selectedVisitor && <div className="admin-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedVisitor(null); }}><div className="admin-modal-panel max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-border-strong/70 bg-surface p-5"><div className="mb-5 flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Visitor profile</p><h2 className="mt-1 text-xl font-bold">{selectedVisitor.visitor?.visitor_code || 'Visitor'}</h2><p className="mt-1 text-xs text-content-subtle">{selectedVisitor.visitor?.fingerprint || 'No fingerprint'}</p></div><button type="button" onClick={() => setSelectedVisitor(null)} className="rounded-lg p-2 text-content-subtle hover:bg-surface-muted"><X className="h-5 w-5" /></button></div>{detailsLoading ? <div className="flex justify-center p-10"><RefreshCw className="h-5 w-5 animate-spin" /></div> : <div className="grid gap-5 lg:grid-cols-2"><div><h3 className="mb-3 font-semibold">Sessions ({numberFormat(selectedVisitor.total_sessions)})</h3><div className="space-y-2">{(selectedVisitor.sessions || []).map(session => <div key={session.id} className="rounded-xl bg-surface-muted p-3 text-xs"><div className="flex justify-between gap-3"><span className="font-semibold">{session.landing_page || 'Unknown landing page'}</span><span className="text-content-subtle">{durationFormat(session.duration_seconds)}</span></div><p className="mt-1 text-content-subtle">{numberFormat(session.page_views)} page views · {dateFormat(session.started_at)}</p><p className="mt-1 text-content-subtle">{session.utm_source || session.utm_medium || session.utm_campaign ? [session.utm_source, session.utm_medium, session.utm_campaign].filter(Boolean).join(' / ') : 'No campaign data'}</p></div>)}{!selectedVisitor.sessions?.length && <EmptyState message="No sessions recorded." />}</div></div><div><h3 className="mb-3 font-semibold">Recent events ({numberFormat(selectedVisitor.total_events)})</h3><div className="space-y-2">{(selectedVisitor.recent_events || []).map(event => <div key={event.id} className="flex gap-3 rounded-xl bg-surface-muted p-3 text-xs"><Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="font-semibold">{event.event_name}</p><p className="mt-1 text-content-subtle">{event.page || 'Unknown page'} · {dateFormat(event.created_at)}</p></div></div>)}{!selectedVisitor.recent_events?.length && <EmptyState message="No events recorded." />}</div></div></div>}</div></div>}
    </div>
  );
};

export default Analytics;
