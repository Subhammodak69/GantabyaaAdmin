import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { 
  ShieldCheck, 
  Mail, 
  KeyRound, 
  ArrowRight, 
  RotateCw,
  CheckCircle2, 
  AlertCircle,
  Compass,
  MapPin,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiCall, handleApiError } from '../utils/apiCall';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const navigate = useNavigate();
  const { login, user } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('REQUEST_OTP'); // 'REQUEST_OTP' | 'VERIFY_OTP'
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [otpMeta, setOtpMeta] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, []);

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer;
    if (resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendTimer]);

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setErrorMsg('Please enter your admin email or phone number');
      return;
    }

    setLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/auth/otp/request', 'POST', {
        identifier: trimmedIdentifier,
        purpose: 'LOGIN',
      });

      const data = await response.json();

      if (response.ok) {
        const identifierType = data?.data?.identifier_type;
        const destination = typeof identifierType === 'string'
          ? identifierType.toLowerCase()
          : trimmedIdentifier.includes('@') ? 'email' : 'phone number';
        toast.success(`OTP sent successfully to your ${destination}.`);
        if (data?.data) {
          setOtpMeta(data.data);
          if (data.data.identifier) {
            setIdentifier(data.data.identifier);
          }
        }
        setStep('VERIFY_OTP');
        setResendTimer(60);
      } else {
        const errorText = data?.detail || data?.message || 'Failed to send OTP. Please check the identifier.';
        setErrorMsg(typeof errorText === 'string' ? errorText : JSON.stringify(errorText));
        toast.error(typeof errorText === 'string' ? errorText : 'Failed to send OTP');
      }
    } catch (err) {
      console.error('OTP Request Error:', err);
      handleApiError(err, 'Could not reach server. Please verify connection.');
      setErrorMsg('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    const trimmedOtp = otp.trim();
    if (!trimmedOtp) {
      setErrorMsg('Please enter the OTP received');
      return;
    }

    setLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/auth/otp/verify', 'POST', {
        identifier: identifier.trim(),
        otp: trimmedOtp,
        purpose: 'LOGIN',
      });

      const data = await response.json();
      const authPayload = data?.data && typeof data.data === 'object' ? data.data : data;

      if (response.ok && authPayload?.access_token) {
        toast.success(data?.message || 'Authentication successful! Welcome back.');
        await login(authPayload);
        navigate('/dashboard', { replace: true });
      } else {
        const errorText = data?.detail || data?.message || 'Invalid or expired OTP. Please try again.';
        setErrorMsg(typeof errorText === 'string' ? errorText : JSON.stringify(errorText));
        toast.error(typeof errorText === 'string' ? errorText : 'OTP verification failed');
      }
    } catch (err) {
      console.error('OTP Verify Error:', err);
      handleApiError(err, 'Failed to verify OTP.');
      setErrorMsg('Verification error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setErrorMsg('');
    if (!credentialResponse?.credential) {
      toast.error('Google token not received.');
      return;
    }

    setGoogleLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/auth/google', 'POST', {
        id_token: credentialResponse.credential,
      });

      const data = await response.json();
      const authPayload = data?.data && typeof data.data === 'object' ? data.data : data;

      if (response.ok && authPayload?.access_token) {
        toast.success('Signed in with Google successfully!');
        await login(authPayload);
        navigate('/dashboard', { replace: true });
      } else {
        const errorText = data?.detail || data?.message || 'Google authentication failed for admin.';
        setErrorMsg(typeof errorText === 'string' ? errorText : JSON.stringify(errorText));
        toast.error(typeof errorText === 'string' ? errorText : 'Google login error');
      }
    } catch (err) {
      console.error('Google Auth Error:', err);
      handleApiError(err, 'Google authentication service unreachable.');
      setErrorMsg('Google login failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleError = () => {
    setGoogleLoading(false);
    toast.error('Google authentication dialog was cancelled or encountered an issue.');
  };

  return (
    <main className="admin-login-page relative flex h-[100dvh] w-full overflow-hidden bg-surface selection:bg-primary selection:text-primary">
      <section className="admin-login-showcase relative hidden h-full w-[54%] flex flex-col justify-between overflow-hidden bg-login-deep px-12 py-10 text-inverse lg:flex xl:px-16 xl:py-12">
        <div className="admin-showcase-glow admin-showcase-glow-one" />
        <div className="admin-showcase-glow admin-showcase-glow-two" />
        <div className="admin-showcase-grid" />

        <div className="relative z-10 flex items-center gap-3 admin-enter">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-surface ring-1 ring-inverse/15 backdrop-blur">
              <img src="/gantabyaa-transparent.png" alt="" className="h-10 w-10 object-contain" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight">Gantabyaa</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-login-mint">Travel operations</p>
            </div>
          </div>
          <div className="ml-auto hidden items-center gap-2 xl:flex">
            <span className="admin-enter admin-enter-delay-one inline-flex items-center gap-1.5 rounded-full border border-login-mint/25 bg-login-deep/45 px-3 py-2 text-[10px] font-semibold text-login-mint backdrop-blur-sm">
              <ShieldCheck size={13} />
              Secure access
            </span>
            <span className="admin-enter admin-enter-delay-two inline-flex items-center gap-1.5 rounded-full border border-login-amber/25 bg-login-deep/45 px-3 py-2 text-[10px] font-semibold text-login-mint backdrop-blur-sm">
              <MapPin size={13} />
              Since 1994
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-login-mint/25 bg-login-deep/45 px-3.5 py-2 text-xs font-semibold text-login-mint backdrop-blur-sm admin-enter admin-enter-delay-one">
            <Sparkles size={14} className="text-warning" />
            Your command center for every journey
          </div>
          <h1 className="max-w-xl font-display text-5xl font-extrabold leading-[1.08] tracking-tight xl:text-6xl admin-enter admin-enter-delay-two">
            Make every
            <span className="block bg-gradient-to-r from-login-mint via-login-mint-soft to-login-amber bg-clip-text text-transparent">journey count.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-login-mint/90 xl:text-base xl:leading-7 admin-enter admin-enter-delay-three">
            A calmer way to oversee bookings, travelers and the details that make a great trip.
          </p>

          <div className="admin-journey-scene mt-8 max-w-lg xl:mt-10" aria-hidden="true">
            <div className="admin-journey-map">
              <div className="admin-journey-map-header">
                <span>JOURNEY OVERVIEW</span>
                <span className="admin-journey-live"><span /> LIVE ROUTE</span>
              </div>
              <svg className="admin-journey-svg" viewBox="0 0 520 190" fill="none">
                <path className="admin-journey-contour" d="M-24 58C34 17 62 31 101 55s68 14 97-8 63-23 91-4 51 47 92 34 83-42 154-4" />
                <path className="admin-journey-contour" d="M-18 82C28 49 63 50 96 72s67 20 99-2 61-20 92 0 52 46 91 35 91-44 160-8" />
                <path className="admin-journey-contour" d="M-14 108C31 77 64 75 98 96s66 22 99 1 60-17 91 3 53 43 90 34 92-42 157-10" />
                <path className="admin-journey-route" d="M72 133C119 130 126 75 185 75s67 59 122 59 66-52 111-52" />
                <circle className="admin-journey-route-node" cx="72" cy="133" r="5" />
                <circle className="admin-journey-route-node admin-journey-route-node-destination" cx="418" cy="82" r="5" />
              </svg>
              <div className="admin-journey-location admin-journey-location-start">
                <span />
                <span>COOCH BEHAR</span>
              </div>
              <div className="admin-journey-location admin-journey-location-end">
                <span />
                <span>DARJEELING</span>
              </div>
              <div className="admin-journey-map-footer">
                <span><span className="admin-journey-footer-dot" /> Thoughtfully planned journeys</span>
                <span>Explore with confidence</span>
              </div>
            </div>
            <div className="admin-journey-floating-card">
              <span className="admin-journey-compass"><Compass size={18} strokeWidth={1.7} /></span>
              <span><small>TRAVEL, WELL ORGANIZED</small><strong>Every detail in view</strong></span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-inverse/20 pt-5 text-[11px] text-inverse/70">
          <span>Gantabyaa operations portal</span>
          <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-success shadow-[0_0_10px_rgb(var(--color-success)/0.8)]" />Secure workspace</span>
        </div>
      </section>

      <section className="relative flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden bg-canvas px-5 py-5 sm:px-10 lg:px-12">
        <div className="admin-form-glow admin-form-glow-one" />
        <div className="admin-form-glow admin-form-glow-two" />
        <div className="relative z-10 w-full max-w-[410px] admin-form-enter">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-surface shadow-sm ring-1 ring-border">
              <img src="/gantabyaa-transparent.png" alt="" className="h-10 w-10 object-contain" />
            </div>
            <div><p className="font-extrabold text-content">Gantabyaa</p><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Admin workspace</p></div>
          </div>

          <div className="mb-7">
            <div className="mb-5 hidden h-1 w-12 rounded-full bg-gradient-to-r from-primary to-warning lg:block" />
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Welcome back</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-content sm:text-[2.1rem]">
              {step === 'REQUEST_OTP' ? 'Sign in to continue' : 'Check your inbox'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-content-subtle">
              {step === 'REQUEST_OTP'
                ? 'Access your workspace with a secure one-time passcode.'
                : 'Enter the verification code sent to your account.'}
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-danger bg-danger-soft px-4 py-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <div className="leading-snug">{errorMsg}</div>
            </div>
          )}

          {step === 'REQUEST_OTP' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="admin-identifier" className="mb-2 block text-xs font-bold text-content-muted">Admin email or phone</label>
                <div className="admin-input-wrap">
                  <Mail className="h-[18px] w-[18px] shrink-0 text-content-subtle" />
                  <input
                    id="admin-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@company.com or mobile"
                    disabled={loading || googleLoading}
                    autoComplete="username"
                    spellCheck={false}
                    className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-content shadow-none outline-none ring-0 placeholder:text-content-subtle focus-visible:outline-none focus-visible:ring-0 disabled:opacity-50"
                  />
                </div>
                <p className="mt-2 text-[11px] text-content-subtle">We’ll send a one-time passcode to verify it’s you.</p>
              </div>

              <button type="submit" disabled={loading || googleLoading} className="admin-submit-button group">
                {loading ? <><RotateCw className="h-4 w-4 animate-spin" /><span>Sending passcode…</span></> : <><span>Continue securely</span><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></>}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-xs text-content-muted">
                <div className="flex min-w-0 items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                  <span className="truncate">{identifier}</span>
                  {otpMeta?.identifier_type && <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">{otpMeta.identifier_type}</span>}
                </div>
                <button type="button" onClick={() => { setStep('REQUEST_OTP'); setOtp(''); setErrorMsg(''); setOtpMeta(null); }} disabled={googleLoading} className="shrink-0 font-semibold text-primary hover:text-primary disabled:opacity-50">Change</button>
              </div>
              <div>
                <label htmlFor="admin-otp" className="mb-2 block text-xs font-bold text-content-muted">One-time passcode</label>
                <div className="admin-input-wrap">
                  <KeyRound className="h-[18px] w-[18px] shrink-0 text-content-subtle" />
                  <input
                    id="admin-otp"
                    type="text"
                    required
                    maxLength={10}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter your passcode"
                    disabled={loading || googleLoading}
                    autoFocus
                    autoComplete="one-time-code"
                    spellCheck={false}
                    className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-sm tracking-[0.2em] text-content shadow-none outline-none ring-0 placeholder:font-sans placeholder:tracking-normal placeholder:text-content-subtle focus-visible:outline-none focus-visible:ring-0 disabled:opacity-50"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-content-subtle">Didn’t receive it?</span>
                {resendTimer > 0
                  ? <span className="font-mono text-content-subtle">Resend in {resendTimer}s</span>
                  : <button type="button" onClick={handleRequestOtp} disabled={loading || googleLoading} className="font-semibold text-primary hover:text-primary disabled:opacity-50">Resend passcode</button>}
              </div>
              <button type="submit" disabled={loading || googleLoading} className="admin-submit-button admin-submit-button-verify group">
                {loading ? (
                  <><RotateCw className="h-4 w-4 animate-spin" /><span>Verifying…</span></>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Verify and sign in</span>
                    </span>
                    <ArrowRight className="absolute right-4 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-content-subtle">Or sign in with</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="flex min-h-11 w-full justify-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="outline"
              shape="pill"
              text="continue_with"
              width="100%"
              disabled={loading || googleLoading}
            />
          </div>

          {googleLoading && <div className="mt-2 flex items-center justify-center gap-2 text-xs text-content-subtle"><RotateCw className="h-3.5 w-3.5 animate-spin text-primary" /><span>Waiting for Google…</span></div>}

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-border/80 pt-4 text-[11px] text-content-subtle">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>Authorized Gantabyaa personnel only</span>
          </div>
          <p className="mt-4 text-center text-[10px] text-content-subtle">
            Protected by secure token verification · © {new Date().getFullYear()} Gantabyaa
          </p>
          <div className="mt-4 hidden items-center justify-center gap-1.5 text-[10px] font-medium text-content-subtle sm:flex">
            <MapPin className="h-3 w-3 text-primary" />Thoughtfully managing journeys since 1994
          </div>
        </div>
      </section>
    </main>
  );
};

export default Login;
