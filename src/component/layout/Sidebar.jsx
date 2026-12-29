import React, { useState, useEffect } from "react";
import {
  House,
  Package,
  FileText,
  ScrollText,
  ShieldCheck,
  Users,
  MapPin,
  Building2,
  HelpCircle,
  BadgePercent,
  Gift,
  Car,
  Receipt,
  CalendarCheck,
  Wallet,
  BarChart3,
  Coins,
  Archive,
  PanelsTopLeft,
  Settings,
} from "lucide-react";
import { useLocation, Link } from "react-router-dom";

const Sidebar = ({
  isMobile,
  sidebarOpen,
  toggleSidebar,
  onHover,
  isExpanded,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const location = useLocation();
  const currentPath = location.pathname;

  const menuSections = [
    {
      label: "Overview",
      items: [
        { icon: House, label: "Dashboard", path: "/" },
        { icon: BarChart3, label: "Analytics", path: "/analytics" },
      ],
    },
    {
      label: "People & Sales",
      items: [
        { icon: ShieldCheck, label: "Staff Management", path: "/staff-management" },
        { icon: Users, label: "Customers", path: "/customers" },
        { icon: Gift, label: "Referrals", path: "/referrals" },
        { icon: Users, label: "Promotional Contacts", path: "/promotional-contacts" },
        { icon: Coins, label: "Points & Loyalty", path: "/points" },
        { icon: HelpCircle, label: "Enquiries", path: "/enquiries" },
        { icon: Receipt, label: "Quotations", path: "/quotations" },
      ],
    },
    {
      label: "Operations",
      items: [
        { icon: CalendarCheck, label: "Bookings", path: "/bookings" },
        { icon: Wallet, label: "Financial Management", path: "/financial" },
        { icon: Archive, label: "Backups", path: "/backups" },
        { icon: FileText, label: "Document Management", path: "/document-management" },
      ],
    },
    {
      label: "Travel Inventory",
      items: [
        { icon: Package, label: "Tour Packages", path: "/tour-packages" },
        { icon: BadgePercent, label: "Tour Offers", path: "/tour-offers" },
        { icon: MapPin, label: "Destinations", path: "/destinations" },
        { icon: ScrollText, label: "Rules & Regulations", path: "/rules-regulations" },
        { icon: Building2, label: "Hotels", path: "/hotels" },
        { icon: BadgePercent, label: "Vendors", path: "/vendors" },
        { icon: Car, label: "Vehicles", path: "/vehicles" },
      ],
    },
    {
      label: "Site Management",
      items: [
        { icon: PanelsTopLeft, label: "Home Page Editor", path: "/home-page" },
      ],
    },
    {
      label: "Configuration",
      items: [
        { icon: Settings, label: "Referrals Configuration", path: "/referrals/configuration" },
      ],
    },
  ];

  const activeItem = menuSections
    .flatMap((section) => section.items.map((item) => ({ section: section.label, path: item.path })))
    .filter(({ path }) => (
      currentPath === path
      || (path === "/" && currentPath === "/dashboard")
      || (path !== "/" && currentPath.startsWith(path + "/"))
    ))
    .sort((a, b) => b.path.length - a.path.length)[0] || null;

  const isActiveRoute = (itemPath) => {
    return activeItem?.path === itemPath;
  };

  useEffect(() => {
    if (onHover && !isMobile) {
      onHover(isHovered);
    }
  }, [isHovered, onHover, isMobile]);

  if (isMobile) {
    return (
      <>
        <div
          className={`
          fixed left-0 top-16 z-30 w-[min(18rem,calc(100vw-1rem))] h-[calc(100dvh-4rem)]
          bg-surface transform transition-transform duration-260 ease-out
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          overflow-y-auto overflow-x-hidden overscroll-contain shadow-2xl
        `}
        >
          <div className="p-3 sm:p-4">
            <nav className="space-y-2" aria-label="Admin navigation">
              {menuSections.map((section) => (
                <section key={section.label}>
                  <h2 className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-content-subtle">{section.label}</h2>
                  <div className="space-y-0">
                    {section.items.map((item) => {
                const isActive = isActiveRoute(item.path);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.path}
                    onClick={() => toggleSidebar()}
                    className={`
                      flex items-center px-3 py-1.5 rounded-xl transition-colors duration-150 ease-out
                      ${isActive
                        ? "bg-gradient-to-r from-info-soft to-primary-soft text-primary"
                        : "text-content-muted hover:bg-surface-muted hover:text-primary"
                      }
                    `}
                  >
                    <div
                      className={`
                      p-1 rounded-xl mr-2
                      ${isActive
                          ? "bg-primary-soft text-primary"
                          : "bg-surface-muted text-content-muted"
                        }
                    `}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium">{item.label}</span>
                  </Link>
                );
                    })}
                  </div>
                </section>
              ))}
            </nav>
          </div>
        </div>
      </>
    );
  }

  const isSidebarExpanded = isExpanded;

  const renderMenuItem = (item, isExpandedState) => {
    const isActive = isActiveRoute(item.path);
    const Icon = item.icon;

    return (
      <Link
        key={item.label}
        to={item.path}
        className={`
          flex items-center rounded-xl transition-colors duration-150 ease-out group
          ${isExpandedState ? "px-3 py-1.5 gap-2" : "px-0 py-1.5 justify-center"}
          ${isActive
            ? "bg-primary-soft text-primary"
            : "text-content-muted hover:bg-surface-muted hover:text-primary"
          }
        `}
        title={!isExpandedState ? item.label : ""}
      >
        <div
          className={`
          p-1 rounded-xl transition-colors duration-200
          ${isExpandedState ? "" : "mx-auto"}
          ${isActive
              ? "bg-primary-soft text-primary"
              : "bg-surface-muted text-content-muted group-hover:bg-primary-soft group-hover:text-primary"
            }
        `}
        >
          <Icon className="w-4 h-4" />
        </div>
        {isExpandedState && (
          <>
            <span
              className={`flex-1 text-sm font-medium ${isActive ? "font-semibold" : ""}`}
            >
              {item.label}
            </span>
            {isActive && (
              <span className="w-1.5 h-6 bg-primary rounded-full"></span>
            )}
          </>
        )}
        {!isExpandedState && isActive && (
          <span className="absolute left-0 w-1 h-8 bg-primary rounded-r-full"></span>
        )}
      </Link>
    );
  };

  const handleMouseEnter = () => {
    if (!isSidebarExpanded) {
      setIsHovered(true);
      if (onHover) onHover(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    if (onHover) onHover(false);
  };

  return (
    <div
      className={`
        fixed left-0 top-16 z-20 bg-surface
        transition-[width] duration-260 ease-out
        ${isSidebarExpanded ? "w-64" : "w-16"}
        h-[calc(100dvh-4rem)]
        shadow-lg shadow-canvas/30 border-r border-border
        overflow-y-auto overflow-x-hidden
      `}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex flex-col h-full">
        <nav className="flex-1 space-y-2 px-2 py-3">
          {menuSections.map((section, sectionIndex) => (
            <section key={section.label} className={sectionIndex > 0 ? "border-t border-border pt-3" : ""}>
              {isSidebarExpanded && (
                <h2 className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-content-subtle">{section.label}</h2>
              )}
              <div className="space-y-0">
                {section.items.map((item) => renderMenuItem(item, isSidebarExpanded))}
              </div>
            </section>
          ))}
        </nav>
      </div>
    </div>
  );
};

export default Sidebar;
