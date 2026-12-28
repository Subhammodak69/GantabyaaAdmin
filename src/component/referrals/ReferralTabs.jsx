import React, { NavLink } from 'react-router-dom';
import { Gift, Sliders } from 'lucide-react';

const ReferralTabs = ({ activeTab = 'referrals' }) => {
  return (
    <div className="flex items-center gap-2 border-b border-border pb-2">
      <NavLink
        to="/referrals"
        end
        aria-label="Referrals"
        title="Referrals"
        className={({ isActive }) =>
          `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 ease-out ${
            isActive || activeTab === 'referrals'
              ? 'bg-info text-inverse shadow-sm shadow-info'
              : 'text-content-subtle hover:bg-surface-muted hover:text-content'
          }`
        }
      >
        <Gift className="w-4 h-4" />
        <span className="hidden sm:inline">Referrals</span>
      </NavLink>

      <NavLink
        to="/referrals/configuration"
        aria-label="Referrals Configuration"
        title="Referrals Configuration"
        className={({ isActive }) =>
          `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 ease-out ${
            isActive || activeTab === 'configuration'
              ? 'bg-info text-inverse shadow-sm shadow-info'
              : 'text-content-subtle hover:bg-surface-muted hover:text-content'
          }`
        }
      >
        <Sliders className="w-4 h-4" />
        <span className="hidden sm:inline">Referrals Configuration</span>
      </NavLink>
    </div>
  );
};

export default ReferralTabs;
