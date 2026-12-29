import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Menu,
  ChevronDown,
  LogOut,
  Moon,
  Sun,
  UserCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from '../../context/ThemeContext';

const Navbar = ({
  toggleSidebar,
  isMobile,
  sidebarOpen,
  isDesktopSidebarExpanded,
  realtimeStatus = 'disconnected',
}) => {
  const [openDropdown, setOpenDropdown] = useState(false);
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = async () => {
    const loggedOut = await logout();
    if (loggedOut) {
      navigate("/login");
    }
  };

  const isSidebarOpen = isMobile ? sidebarOpen : isDesktopSidebarExpanded;

  return (
    <>
      <nav className="sticky top-0 z-40 h-16 shrink-0 border-b border-border/80 bg-surface/90 shadow-sm backdrop-blur-xl transition-colors duration-220 ease-out">
        <div className="px-3 sm:px-4 h-full">
          <div className="flex items-center justify-between h-full">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={toggleSidebar}
                className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors duration-150 ease-out flex-shrink-0
                  ${isSidebarOpen ? "text-content-muted" : "text-content-subtle hover:text-content-muted hover:bg-surface-muted"}`}
                aria-label="Toggle menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-1 rounded-xl transition-opacity duration-150 ease-out hover:opacity-90"
              >
                <img src="/gantabyaa-transparent.png" alt="Gantabyaa" className="h-6 w-6 sm:h-9 sm:w-9 object-contain" />
                <div>
                  <span className="text-sm sm:text-xl font-bold text-content tracking-tight">
                    Admin
                    <span className="font-light text-content-muted">
                      Panel
                    </span>
                  </span>
                </div>
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <span
                className={`hidden items-center gap-1 text-[10px] font-semibold uppercase tracking-wide lg:flex ${realtimeStatus === 'connected' ? 'text-success' : 'text-content-subtle'}`}
                title={`Realtime: ${realtimeStatus}`}
              >
                <span className={`h-2 w-2 rounded-full ${realtimeStatus === 'connected' ? 'bg-success' : 'bg-border-strong'}`} />
                Live
              </span>
              <button type="button" onClick={toggleTheme} className="p-2.5 rounded-xl text-content-subtle hover:bg-surface-muted hover:text-primary transition-colors duration-150 ease-out" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <div className="relative">
                <button
                  onClick={() => setOpenDropdown(!openDropdown)}
                  className="flex items-center gap-2 p-1.5 sm:pr-3 rounded-xl hover:bg-surface-muted transition-colors duration-150 ease-out group"
                  aria-haspopup="menu"
                  aria-expanded={openDropdown}
                >
                  <div className="relative">
                    <div className="w-9 h-9 rounded-2xl overflow-hidden flex items-center justify-center shadow-md bg-gradient-to-br from-info to-primary">
                      {user?.profile_pic ? (
                        <img src={user.profile_pic} alt={user?.name || 'Admin'} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-inverse font-bold text-sm">
                          {user?.name?.[0]?.toUpperCase() || "A"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="hidden md:block text-left">
                    <p className="text-sm font-semibold text-content">
                      {user?.name || "Admin"}
                    </p>
                    <p className="text-xs text-content-subtle capitalize">
                      {user?.role || "Administrator"}
                    </p>
                  </div>

                  <ChevronDown className="w-4 h-4 text-content-subtle group-hover:text-content-muted transition-colors hidden md:block" />
                </button>

                {openDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setOpenDropdown(false)}
                    />
                    <div className="border absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-56 bg-surface rounded-2xl shadow-xl border-border overflow-hidden z-50" role="menu">
                      <div className="md:hidden p-4 border-b border-border bg-surface-muted flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl overflow-hidden bg-gradient-to-br from-info to-primary flex items-center justify-center">
                          {user?.profile_pic ? (
                            <img src={user.profile_pic} alt={user?.name || 'Admin'} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-inverse font-bold">
                              {user?.name?.[0]?.toUpperCase() || "A"}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-content">
                            {user?.name || "Admin"}
                          </p>
                          <p className="text-xs text-content-subtle capitalize">
                            Administrator
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => { navigate('/profile'); setOpenDropdown(false); }}
                        className="w-full text-left px-4 py-3 text-sm text-content-muted hover:bg-surface-muted transition-colors duration-150 ease-out flex items-center gap-3"
                        role="menuitem"
                      >
                        <UserCircle className="w-4 h-4" />
                        My Profile
                      </button>
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-3 text-sm text-danger hover:bg-danger-soft transition-colors duration-150 ease-out flex items-center gap-3 border-t border-border"
                        role="menuitem"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
