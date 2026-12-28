import React, { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Sliders,
  RefreshCw,
  Save,
  Calendar,
  Clock,
  User,
  ShieldCheck,
} from 'lucide-react';
import ReferralTabs from '../component/referrals/ReferralTabs';
import { apiCall, handleApiError } from '../utils/apiCall';
import { sanitizeNumericInput } from '../utils/inputValidation';
import { useAuth } from '../context/AuthContext';

const formatDate = (val) => {
  if (!val) return '—';
  try {
    return new Date(val).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return val;
  }
};

const ReferralsConfiguration = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states
  const [defaultRewardAmount, setDefaultRewardAmount] = useState('');
  const [bookingWindowDays, setBookingWindowDays] = useState('');

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/referrals/config', 'GET');
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Failed to fetch referral configuration');
      }

      const data = payload?.data || {};
      setConfig(data);
      setDefaultRewardAmount(data.default_reward_amount !== undefined && data.default_reward_amount !== null ? data.default_reward_amount : '');
      setBookingWindowDays(data.booking_window_days !== undefined && data.booking_window_days !== null ? data.booking_window_days : '');
    } catch (error) {
      handleApiError(error, 'Unable to load referral configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      toast.error('Only admins can update referral configuration');
      return;
    }

    if (defaultRewardAmount === '' || isNaN(Number(defaultRewardAmount))) {
      toast.error('Please enter a valid default reward amount');
      return;
    }

    if (bookingWindowDays === '' || isNaN(Number(bookingWindowDays))) {
      toast.error('Please enter valid booking window days');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        default_reward_amount: Number(defaultRewardAmount),
        booking_window_days: Number(bookingWindowDays),
      };

      const response = await apiCall('/api/v1/admin/referrals/config', 'PATCH', payload);
      const resJson = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(resJson?.message || resJson?.detail || 'Failed to update referral configuration');
      }

      toast.success(resJson?.message || 'Referral configuration updated successfully');
      await fetchConfig();
    } catch (error) {
      handleApiError(error, 'Unable to update referral configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="px-1">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-content">
              Referral Configuration
            </h1>
            <p className="mt-1 text-sm text-content-subtle">
              Configure baseline reward amounts, booking conversion windows, and referral policies.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh configuration"
              onClick={fetchConfig}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-content-muted hover:bg-surface-muted transition"
              title="Refresh configuration"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-info' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <ReferralTabs activeTab="configuration" />

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Settings Form */}
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4 mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-soft text-info">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-content">
                  General Referral Rules
                </h2>
                <p className="text-xs text-content-subtle">
                  These parameters will be automatically applied to new referral conversions.
                </p>
              </div>
            </div>

            {loading && !config ? (
              <div className="py-16 text-center text-sm text-content-subtle">
                <RefreshCw className="mx-auto mb-2.5 h-6 w-6 animate-spin text-info" />
                Loading referral configuration...
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-content">
                    Default Reward Amount (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-content-subtle font-medium">
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      required
                      value={defaultRewardAmount}
                      onChange={(e) => setDefaultRewardAmount(sanitizeNumericInput(e.target.value))}
                      placeholder="e.g. 500"
                      className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface text-sm text-content outline-none transition focus:border-info focus:ring-2 focus:ring-info/15"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-content-subtle">
                    The default payout/reward amount in INR credited or approved per successful qualified referral.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-content">
                    Booking Window (Days)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-content-subtle font-medium">
                      <Calendar className="h-4 w-4" />
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      required
                      value={bookingWindowDays}
                      onChange={(e) => setBookingWindowDays(sanitizeNumericInput(e.target.value))}
                      placeholder="e.g. 30"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-surface text-sm text-content outline-none transition focus:border-info focus:ring-2 focus:ring-info/15"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-content-subtle">
                    The maximum number of days a referred customer has after registering/converting to complete their booking for the referrer to qualify for rewards.
                  </p>
                </div>

                {isAdmin && (
                  <div className="pt-2 flex items-center justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-info px-6 text-sm font-semibold text-inverse shadow-sm shadow-info/20 hover:bg-info-hover disabled:opacity-60 transition"
                    >
                      <Save className="h-4 w-4" />
                      <span>{saving ? 'Saving Changes…' : 'Save Configuration'}</span>
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Configuration Meta & Summary Sidebar */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-content-subtle mb-4">
              Audit & Update Info
            </h3>

            {config ? (
              <div className="space-y-4">
                {/* Last updated by */}
                <div>
                  <span className="text-xs text-content-subtle block mb-1.5">Last Updated By</span>
                  <div className="flex items-center gap-3">
                    {config.updated_by_profile_image ? (
                      <img
                        src={config.updated_by_profile_image}
                        alt=""
                        className="h-9 w-9 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-info-soft text-info flex items-center justify-center font-bold text-xs">
                        {config.updated_by_name ? config.updated_by_name[0].toUpperCase() : <User className="h-4 w-4" />}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-sm text-content">
                        {config.updated_by_name || 'Admin'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Last updated at */}
                <div className="pt-2 border-t border-border">
                  <span className="text-xs text-content-subtle block mb-1">Last Updated At</span>
                  <p className="text-xs font-medium text-content-muted flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-content-subtle" />
                    {formatDate(config.updated_at)}
                  </p>
                </div>

              </div>
            ) : (
              <p className="text-xs text-content-subtle">No configuration loaded yet.</p>
            )}
          </div>

          <div className="rounded-2xl border border-info bg-info-soft/50 p-5">
            <h4 className="text-sm font-bold text-info flex items-center gap-2 mb-2">
              <ShieldCheck className="h-4 w-4 text-info" />
              Policy Guidance
            </h4>
            <p className="text-xs text-info leading-relaxed">
              Modifying these values immediately affects all newly created referral transactions. Existing pending referrals retain their initial snapshot default values unless manually adjusted during status approval.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReferralsConfiguration;
