import React, { Suspense, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import { ThemeProvider } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { createAdminRealtimeSocket, createNotificationSocket } from '../../realtime/socket';
import PageSkeleton from '../common/PageSkeleton';
import {
  ADMIN_API_REQUEST_FINISHED,
  ADMIN_API_REQUEST_STARTED,
} from '../../utils/apiCall';

const MainLayout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(() => {
    try {
      const stored = localStorage.getItem('sidebarCollapsed');
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });
  const sidebarRef = useRef(null);
  const mainRef = useRef(null);
  const { pathname } = useLocation();
  const { tokenInfo } = useAuth();
  const [realtimeStatus, setRealtimeStatus] = useState('disconnected');
  const [routeLoading, setRouteLoading] = useState(true);

  useLayoutEffect(() => {
    let sawRequest = false;
    let routeLoadResolved = false;
    const activeRequests = new Set();
    let noRequestTimer;
    let settleTimer;

    const finishRouteLoad = () => {
      routeLoadResolved = true;
      setRouteLoading(false);
    };
    const onRequestStarted = (event) => {
      if (event.detail?.pathname !== pathname) return;
      if (routeLoadResolved && sawRequest) return;
      sawRequest = true;
      routeLoadResolved = false;
      activeRequests.add(event.detail.requestId);
      setRouteLoading(true);
      window.clearTimeout(noRequestTimer);
      window.clearTimeout(settleTimer);
    };
    const onRequestFinished = (event) => {
      if (event.detail?.pathname !== pathname) return;
      activeRequests.delete(event.detail.requestId);
      if (sawRequest && activeRequests.size === 0) {
        settleTimer = window.setTimeout(finishRouteLoad, 200);
      }
    };

    setRouteLoading(true);
    window.addEventListener(ADMIN_API_REQUEST_STARTED, onRequestStarted);
    window.addEventListener(ADMIN_API_REQUEST_FINISHED, onRequestFinished);
    noRequestTimer = window.setTimeout(() => {
      if (!sawRequest && activeRequests.size === 0) finishRouteLoad();
    }, 300);

    return () => {
      window.clearTimeout(noRequestTimer);
      window.clearTimeout(settleTimer);
      window.removeEventListener(ADMIN_API_REQUEST_STARTED, onRequestStarted);
      window.removeEventListener(ADMIN_API_REQUEST_FINISHED, onRequestFinished);
    };
  }, [pathname]);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (!isMobile || !sidebarOpen) return undefined;

    const { overflow, overscrollBehavior } = document.body.style;
    const rootOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = overflow;
      document.body.style.overscrollBehavior = overscrollBehavior;
      document.documentElement.style.overflow = rootOverflow;
    };
  }, [isMobile, sidebarOpen]);

  useEffect(() => {
    const sidebarOffset = isMobile ? '0px' : (desktopSidebarCollapsed ? '64px' : '256px');
    document.documentElement.style.setProperty('--sidebar-offset', sidebarOffset);
    window.dispatchEvent(new Event('sidebar-offset-change'));
  }, [isMobile, desktopSidebarCollapsed]);

  useEffect(() => {
    const token = tokenInfo?.access_token || localStorage.getItem('access_token');
    if (!token) {
      setRealtimeStatus('disconnected');
      return undefined;
    }

    const socket = createAdminRealtimeSocket({
      token,
      onStatus: (status, error) => {
        setRealtimeStatus(status);
        if (status === 'error') {
          window.dispatchEvent(new CustomEvent('cobtravels:realtime', {
            detail: { status, error: error?.message || 'Realtime connection failed' },
          }));
        }
      },
      onEvent: (event, payload) => {
        window.dispatchEvent(new CustomEvent('cobtravels:realtime:event', {
          detail: { event, payload },
        }));
        if (event === 'notification.created') {
          window.dispatchEvent(new CustomEvent('cobtravels:notification', {
            detail: { event, data: payload },
          }));
        }
      },
    });
    const notificationSocket = createNotificationSocket(token, (message) => {
      window.dispatchEvent(new CustomEvent('cobtravels:notification', { detail: message }));
    });

    return () => {
      socket?.disconnect();
      notificationSocket?.close();
      setRealtimeStatus('disconnected');
    };
  }, [tokenInfo?.access_token]);

  const toggleSidebar = () => {
    if (isMobile) {
      setSidebarOpen(!sidebarOpen);
    } else {
      const nextCollapsed = !desktopSidebarCollapsed;
      setDesktopSidebarCollapsed(nextCollapsed);
      setSidebarHovered(false);
      try { localStorage.setItem('sidebarCollapsed', String(nextCollapsed)); } catch {}
    }
  };

  const handleOverlayClick = () => {
    if (isMobile) setSidebarOpen(false);
  };

  const handleSidebarHover = (hovered) => {
    if (!isMobile) setSidebarHovered(hovered);
  };

  const isSidebarExpanded = () => {
    if (isMobile) return false;
    if (sidebarHovered) return true;
    return !desktopSidebarCollapsed;
  };

  const getContentMargin = () => {
    if (isMobile) return 'ml-0';
    return desktopSidebarCollapsed ? 'ml-16' : 'ml-64';
  };

  return (
    <ThemeProvider>
      <div className="h-[100dvh] flex flex-col bg-gradient-to-br from-canvas to-surface transition-colors duration-220 ease-out overflow-hidden">
        <Navbar
          toggleSidebar={toggleSidebar}
          isMobile={isMobile}
          sidebarOpen={sidebarOpen}
          isDesktopSidebarExpanded={!desktopSidebarCollapsed}
          realtimeStatus={realtimeStatus}
        />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <div ref={sidebarRef} className="z-30">
            <Sidebar
              isMobile={isMobile}
              sidebarOpen={sidebarOpen}
              toggleSidebar={toggleSidebar}
              onHover={handleSidebarHover}
              isExpanded={isSidebarExpanded()}
            />
          </div>

          {isMobile && sidebarOpen && (
            <div
              className="fixed inset-0 bg-canvas/50 backdrop-blur-sm z-20 transition-opacity duration-220 ease-out"
              onClick={handleOverlayClick}
              style={{ top: '64px' }}
            />
          )}

          <main
            ref={mainRef}
            className={`
              min-h-0 min-w-0 flex-1 transition-[margin-left] duration-300 ease-out
              ${getContentMargin()}
              overflow-y-auto overflow-x-hidden
            `}
            style={{
              maxWidth: isMobile ? '100%' : `calc(100vw - ${desktopSidebarCollapsed ? '64px' : '256px'})`,
            }}
          >
            <div className="mx-auto w-full max-w-[1600px] px-3 py-3 sm:px-4 sm:py-4 xl:px-6 xl:py-6">
              <div className="relative min-h-[calc(100dvh-7rem)]">
                <Suspense fallback={<PageSkeleton pathname={pathname} />}>
                  {children || <Outlet />}
                </Suspense>
                {routeLoading && (
                  <div className="absolute inset-0 z-10 min-h-full bg-canvas">
                    <PageSkeleton pathname={pathname} />
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </ThemeProvider>
  );
};

export default MainLayout;
