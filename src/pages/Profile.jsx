import React, { useState, useCallback, useEffect } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import {
  Shield,
  User,
  Mail,
  Phone,
  Hash,
  Calendar,
  Clock,
  Laptop,
  Smartphone,
  RefreshCw,
  LogOut,
  Trash2,
  CheckCircle2,
  Server,
  Edit3,
  Key,
  Activity,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiCall, handleApiError } from '../utils/apiCall';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import PhoneInput from '../component/common/PhoneInput';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../utils/config';
import Modal from '../component/common/Modal';
import DragDropUpload from '../component/common/DragDropUpload';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    return new Date(dateString).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch {
    return dateString;
  }
};

const parseUserAgent = (ua) => {
  if (!ua) return { browser: 'Unknown Client', os: 'Unknown OS', isMobile: false };
  const lower = ua.toLowerCase();
  const isMobile = lower.includes('mobile') || lower.includes('android') || lower.includes('iphone');

  let browser = 'Web Browser';
  if (lower.includes('edg/')) browser = 'Microsoft Edge';
  else if (lower.includes('chrome/')) browser = 'Google Chrome';
  else if (lower.includes('safari/') && !lower.includes('chrome')) browser = 'Safari';
  else if (lower.includes('firefox/')) browser = 'Mozilla Firefox';

  let os = 'Unknown OS';
  if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('macintosh') || lower.includes('mac os')) os = 'macOS';
  else if (lower.includes('linux')) os = 'Linux';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('iphone') || lower.includes('ipad')) os = 'iOS';

  return { browser, os, isMobile };
};

// ─── Profile Info Field ───────────────────────────────────────────────────────
const ProfileField = ({ icon: Icon, label, value, mono }) => (
  <div className="flex items-start gap-4 p-4 rounded-xl bg-surface-muted border border-border hover:border-info/60 transition-colors group">
    <div className="p-2 rounded-2xl bg-info-soft text-info shrink-0 mt-0.5 group-hover:bg-info-hover/40 transition-colors">
      <Icon className="w-4 h-4" />
    </div>
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-content-subtle mb-0.5">{label}</p>
      <p className={`text-sm font-semibold text-content truncate ${mono ? 'font-mono text-primary text-xs' : ''}`}>
        {value || 'N/A'}
      </p>
    </div>
  </div>
);

// ─── Component ────────────────────────────────────────────────────────────────
const Profile = () => {
  const { user, tokenInfo, fetchUserProfile, logout } = useAuth();

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    mobile: '',
    profile_pic: '',
  });
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [refreshingProfile, setRefreshingProfile] = useState(false);
  const [deleteSessionTarget, setDeleteSessionTarget] = useState(null);
  const [isSessionDeleteModalOpen, setIsSessionDeleteModalOpen] = useState(false);
  const [isRevokeAllModalOpen, setIsRevokeAllModalOpen] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await apiCall('/api/v1/sessions/', 'GET');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : (data?.sessions || []));
        setSessions(list);
      } else {
        console.warn('Failed to fetch sessions:', res.status);
      }
    } catch (err) {
      console.error('Error fetching sessions:', err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  const handleRefreshProfile = async () => {
    setRefreshingProfile(true);
    try {
      await fetchUserProfile();
      toast.success('Profile refreshed successfully');
    } catch {
      toast.error('Could not refresh profile');
    } finally {
      setRefreshingProfile(false);
    }
  };

  const openEditProfile = () => {
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
      mobile: user?.mobile || '',
      profile_pic: user?.profile_pic || '',
    });
    setIsEditProfileOpen(true);
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    if (!user?.id) {
      toast.error('Unable to identify the current admin account');
      return;
    }
    setProfileSaving(true);
    try {
      const response = await apiCall(`/api/v1/admin/account/${user.id}`, 'PATCH', {
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        mobile: profileForm.mobile.trim() || null,
        role: user.role || 'ADMIN',
        profile_pic: profileForm.profile_pic || '',
        is_active: user.is_active !== false,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to update profile');
      }
      await fetchUserProfile();
      setIsEditProfileOpen(false);
      toast.success(payload?.message || 'Profile updated successfully');
    } catch (error) {
      handleApiError(error, 'Unable to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRevokeSession = (sessionId) => {
    setDeleteSessionTarget(sessionId);
    setIsSessionDeleteModalOpen(true);
  };

  const confirmRevokeSession = async () => {
    if (!deleteSessionTarget) return;
    setRevokingId(deleteSessionTarget);
    try {
      const res = await apiCall(`/api/v1/sessions/${deleteSessionTarget}`, 'DELETE');
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(d?.message || 'Session terminated');
        setIsSessionDeleteModalOpen(false);
        setDeleteSessionTarget(null);
        loadSessions();
      } else {
        toast.error(d?.detail || d?.message || 'Failed to revoke session');
      }
    } catch (err) {
      handleApiError(err, 'Failed to revoke session');
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllSessions = () => {
    setIsRevokeAllModalOpen(true);
  };

  const confirmRevokeAllSessions = async () => {
    setRevokingAll(true);
    try {
      const res = await apiCall('/api/v1/sessions/logout-all', 'POST');
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(d?.message || 'All other sessions logged out');
        setIsRevokeAllModalOpen(false);
        loadSessions();
      } else {
        toast.error(d?.detail || d?.message || 'Failed to terminate all sessions');
      }
    } catch (err) {
      handleApiError(err, 'Failed to terminate all sessions');
    } finally {
      setRevokingAll(false);
    }
  };

  const profileFields = [
    { icon: User,     label: 'Full Name',         value: user?.name },
    { icon: Mail,     label: 'Email Address',      value: user?.email },
    { icon: Phone,    label: 'Mobile Contact',     value: user?.mobile },
    { icon: Hash,     label: 'Admin Code',          value: user?.user_code, mono: true },
    { icon: Calendar, label: 'Last Login',         value: formatDate(user?.last_login) },
    { icon: Clock,    label: 'Account Created',    value: formatDate(user?.created_at) },
  ];

  return (
    <div className="space-y-3 pb-6">
      <ConfirmDeleteModal
        isOpen={isSessionDeleteModalOpen}
        onClose={() => {
          if (!revokingId) {
            setIsSessionDeleteModalOpen(false);
            setDeleteSessionTarget(null);
          }
        }}
        onConfirm={confirmRevokeSession}
        title="Terminate session"
        itemLabel="this session"
        message="This will log out the selected device session immediately."
        confirming={Boolean(revokingId)}
      />

      <ConfirmDeleteModal
        isOpen={isRevokeAllModalOpen}
        onClose={() => {
          if (!revokingAll) {
            setIsRevokeAllModalOpen(false);
          }
        }}
        onConfirm={confirmRevokeAllSessions}
        title="Terminate all other sessions"
        itemLabel="all other sessions"
        message="This will log out every other active device session except the current one."
        confirming={revokingAll}
      />

      {/* ── Profile Header ── */}
      <div className="px-2 text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-content-subtle">
              Profile
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl text-content">
              {user?.name || 'Administrator'}
            </h1>
            <p className="mt-1 text-sm text-content-subtle flex flex-wrap items-center gap-2">
              <span>{user?.email || 'admin@coochbehartravels.com'}</span>
              {user?.mobile && <span>· {user.mobile}</span>}
              {user?.user_code && <span className="font-mono text-xs">({user.user_code})</span>}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {user?.role && (
              <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
                {user.role}
              </span>
            )}
            {user?.is_active !== false && (
              <span className="rounded-full border border-success bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                Active
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border p-4 shadow-sm bg-surface-muted">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {user?.profile_pic ? (
                <img
                  src={user.profile_pic}
                  alt={user.name}
                  className="w-20 h-20 rounded-2xl object-cover ring-4 ring-border shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-surface text-content-muted flex items-center justify-center text-3xl font-extrabold shadow-sm">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <span
                className="border absolute -bottom-1.5 -right-1.5 w-5 h-5 bg-success border-[3px] border-inverse rounded-full shadow"
                title="Online"
              />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-content">{user?.name || 'Administrator'}</h2>
              <p className="text-sm text-content-subtle">Admin profile overview</p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap self-start md:self-auto">
            <button
              aria-label="Refresh profile"
              title="Refresh profile"
              onClick={handleRefreshProfile}
              disabled={refreshingProfile}
              className="p-3 sm:px-4 sm:py-2 bg-surface/15 hover:bg-surface/25 active:bg-surface/30 text-inverse rounded-xl text-sm font-medium transition-colors backdrop-blur-sm flex items-center gap-2 disabled:opacity-50 border border-inverse/20"
            >
              <RefreshCw className={`w-4 h-4 ${refreshingProfile ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              aria-label="Log out"
              title="Log out"
              onClick={logout}
              className="p-3 sm:px-4 sm:py-2 bg-danger/80 hover:bg-danger active:bg-danger text-inverse rounded-xl text-sm font-medium transition-colors shadow-md shadow-danger/30 flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Quick Metrics ── */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Sessions', value: sessions.length || 1, icon: Laptop,       color: 'bg-info-soft text-info',    sub: 'Live devices' },
          { label: 'Account Status',  value: user?.is_active !== false ? 'Active' : 'Disabled', icon: CheckCircle2, color: 'bg-success-soft text-success', sub: `Role: ${user?.role || 'ADMIN'}` },
          { label: 'Token Lifetime',  value: tokenInfo?.expires_in_sec ? `${Math.round(tokenInfo.expires_in_sec / 60)} min` : '15 min', icon: Key, color: 'bg-primary-soft text-primary', sub: tokenInfo?.token_type || 'Bearer' },
          { label: 'API Connection',  value: 'Online', icon: Server, color: 'bg-warning-soft text-warning', sub: API_BASE.replace('https://', '') },
        ].map(item => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="bg-surface border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-content-subtle">
                  {item.label}
                </span>
                <div className={`p-2 rounded-xl ${item.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-xl font-bold text-content flex items-center gap-2">
                  {item.value}
                  {item.label === 'API Connection' && (
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                  )}
                </span>
                <p className="text-xs text-content-subtle mt-1 truncate" title={item.sub}>{item.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Identity Profile Card ── */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-border mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-primary-soft text-primary">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-content">Admin Identity Profile</h2>
              <p className="text-xs text-content-subtle">
                Authenticated via <code className="bg-surface-muted px-1 rounded text-[11px]">/api/v1/admin/auth/me</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openEditProfile}
            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/40 rounded-xl transition-colors border border-primary"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Profile
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profileFields.map(f => (
            <ProfileField key={f.label} icon={f.icon} label={f.label} value={f.value} mono={f.mono} />
          ))}
        </div>
      </div>

      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => !profileSaving && setIsEditProfileOpen(false)}
        title="Edit admin profile"
        icon={Edit3}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsEditProfileOpen(false)}
              disabled={profileSaving}
              className="rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-profile-form"
              disabled={profileSaving}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:opacity-60"
            >
              {profileSaving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        )}
      >
        <form id="admin-profile-form" onSubmit={handleProfileSubmit} className="space-y-4 p-1">
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-content-muted">Full name</label>
            <input
              id="profile-name"
              value={profileForm.name}
              onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))}
              required
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-content-muted">Email</label>
            <input
              id="profile-email"
              type="email"
              value={profileForm.email}
              onChange={(event) => setProfileForm((current) => ({ ...current, email: event.target.value }))}
              required
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="profile-mobile" className="mb-1.5 block text-sm font-medium text-content-muted">Mobile</label>
            <PhoneInput
              id="profile-mobile"
              label="Mobile"
              value={profileForm.mobile}
              onChange={(value) => setProfileForm((current) => ({ ...current, mobile: value }))}
            />
          </div>
          <DragDropUpload
            label="Profile picture"
            value={profileForm.profile_pic}
            onChange={(url) => setProfileForm((current) => ({ ...current, profile_pic: url }))}
            accept="image/*"
            helperText="Recommended: square image, JPG or PNG"
          />
        </form>
      </Modal>

      {/* ── Session Management ── */}
      <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-info-soft text-info">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-content">Active Login Sessions</h2>
              <p className="text-xs text-content-subtle">Manage devices and terminate unauthorized access</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadSessions}
              disabled={loadingSessions}
              className="px-3.5 py-2 bg-surface-muted hover:bg-surface-muted text-content-muted rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              onClick={handleRevokeAllSessions}
              disabled={revokingAll || sessions.length <= 1 || !sessions.some(s => !s.is_current)}
              className="px-3.5 py-2 bg-danger-soft hover:bg-danger-hover/60 text-danger border border-danger rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {revokingAll ? 'Revoking…' : 'Logout All Other Devices'}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <ManagementTable><table className="w-full text-left text-sm text-content-muted">
            <thead className="bg-surface-muted/75 text-xs font-semibold uppercase tracking-wider text-content-subtle border-b border-border/60">
              <tr>
                <th className="px-6 py-4">Device &amp; Browser</th>
                <th className="px-6 py-4">IP Address</th>
                <th className="px-6 py-4">Created At</th>
                <th className="px-6 py-4">Last Activity</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loadingSessions && sessions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-content-subtle">
                    <div className="flex justify-center items-center gap-2">
                      <RefreshCw className="w-5 h-5 animate-spin text-info" />
                      <span>Loading active sessions…</span>
                    </div>
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-content-subtle">
                    <div className="max-w-xs mx-auto space-y-2">
                      <Laptop className="w-8 h-8 text-content-subtle mx-auto" />
                      <p className="font-medium text-content-muted">No external sessions detected</p>
                      <p className="text-xs text-content-subtle">Current session is active</p>
                    </div>
                  </td>
                </tr>
              ) : (
                sessions.map((session) => {
                  const uaInfo = parseUserAgent(session.user_agent);
                  const isCurrent = session.is_current;
                  return (
                    <tr
                      key={session.id}
                      className={`hover:bg-surface-muted/60 transition-colors ${isCurrent ? 'bg-info/20' : ''}`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-2xl ${uaInfo.isMobile ? 'bg-primary-soft text-primary' : 'bg-info-soft text-info'}`}>
                            {uaInfo.isMobile ? <Smartphone className="w-4 h-4" /> : <Laptop className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="font-semibold text-content flex items-center gap-2">
                              <span>{uaInfo.browser} ({uaInfo.os})</span>
                              {session.actor_type && (
                                <span className="bg-surface-muted text-content-muted text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border border-border">
                                  {session.actor_type}
                                </span>
                              )}
                              {isCurrent && (
                                <span className="bg-success-soft text-inverse text-[10px] font-bold px-2 py-0.5 rounded-full border border-success">
                                  Current
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-content-subtle font-mono truncate max-w-[220px] block" title={session.user_agent}>
                              {session.user_agent || 'Unknown UA'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-content-muted">{session.ip_address || '127.0.0.1'}</td>
                      <td className="px-6 py-4 text-xs text-content-subtle">{formatDate(session.created_at)}</td>
                      <td className="px-6 py-4 text-xs text-content-subtle">
                        <div>{formatDate(session.last_used_at)}</div>
                        {session.expires_at && (
                          <div className="text-[10px] text-content-subtle mt-0.5">
                            Expires: {formatDate(session.expires_at)}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                            <span className="w-2 h-2 rounded-full bg-success animate-pulse" /> Active Now
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-content-subtle">
                            <span className="w-2 h-2 rounded-full bg-surface-muted" /> Connected
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {isCurrent ? (
                          <span className="text-xs text-content-subtle italic">This Device</span>
                        ) : (
                          <button
                            onClick={() => handleRevokeSession(session.id)}
                            disabled={revokingId === session.id}
                            className="text-xs font-semibold text-danger hover:text-danger hover:bg-danger-soft px-3 py-1.5 rounded-2xl transition-colors border border-transparent hover:border-danger disabled:opacity-50"
                          >
                            {revokingId === session.id ? 'Revoking…' : 'Revoke'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table></ManagementTable>
        </div>
      </div>

    </div>
  );
};

export default Profile;
