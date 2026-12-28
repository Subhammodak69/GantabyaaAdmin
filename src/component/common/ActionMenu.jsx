import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { MoreVertical } from 'lucide-react';

const MENU_WIDTH = 192;
const EDGE_PADDING = 8;

const ActionMenu = ({ actions = [], activeId, onToggle, menuId, trigger, anchorCoords }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: -9999, left: -9999 });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const isMenuOpen = activeId !== undefined ? activeId === menuId : isOpen;

  const closeMenu = useCallback(() => {
    if (onToggle) { onToggle(null, null); } else { setIsOpen(false); }
  }, [onToggle]);

  const calcPosition = useCallback(() => {
    const measuredH = menuRef.current?.offsetHeight || 200;
    let anchorTop, anchorBottom, left;

    if (anchorCoords) {
      anchorTop = anchorCoords.y;
      anchorBottom = anchorCoords.y;
      left = anchorCoords.x;
    } else if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      anchorTop = rect.top;
      anchorBottom = rect.bottom;
      left = rect.right - MENU_WIDTH;
    } else {
      return;
    }

    let top = anchorBottom + 4;
    if (left < EDGE_PADDING) left = EDGE_PADDING;
    if (left + MENU_WIDTH > window.innerWidth - EDGE_PADDING) left = window.innerWidth - MENU_WIDTH - EDGE_PADDING;
    if (top + measuredH > window.innerHeight - EDGE_PADDING) top = anchorTop - measuredH - 4;
    if (top < EDGE_PADDING) top = EDGE_PADDING;

    setMenuPos({ top, left });
  }, [anchorCoords]);

  const toggleMenu = (e) => {
    e.stopPropagation();
    if (onToggle) { onToggle(e, menuId); } else { setIsOpen((prev) => !prev); }
  };

  useLayoutEffect(() => {
    if (!isMenuOpen) return;
    calcPosition();
    const frame = requestAnimationFrame(calcPosition);
    return () => cancelAnimationFrame(frame);
  }, [isMenuOpen, calcPosition]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (e) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target) &&
        (!triggerRef.current || !triggerRef.current.contains(e.target))
      ) { closeMenu(); }
    };
    const handleScroll = () => {
      if (anchorCoords) { closeMenu(); return; }
      calcPosition();
    };
    const handleEscape = (e) => { if (e.key === 'Escape') closeMenu(); };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isMenuOpen, calcPosition, closeMenu, anchorCoords]);

  const menuPortal = isMenuOpen ? createPortal(
    <motion.div
      id={`action-menu-${String(menuId ?? 'default')}`}
      ref={menuRef}
      key={`action-menu-${String(menuId ?? 'default')}`}
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      style={{
        position: 'fixed',
        top: `${menuPos.top}px`,
        left: `${menuPos.left}px`,
        zIndex: 9999,
        width: `${MENU_WIDTH}px`,
      }}
      className="border overflow-hidden rounded-2xl border-border bg-surface p-1.5 shadow-xl shadow-canvas/60 backdrop-blur-xl ring-1 ring-border/10"
      role="menu"
      aria-label="Actions"
    >
      {actions.map((action, index) => (
        <button
          key={index}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!action.disabled) { action.onClick(); closeMenu(); }
          }}
          disabled={action.disabled}
          title={action.title || ''}
          role="menuitem"
          className={`
            flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold
            transition-colors duration-150 ease-out
            ${action.disabled
              ? 'cursor-not-allowed opacity-50 text-content-subtle'
              : `hover:bg-surface-muted hover:pl-4 ${action.className || 'text-content-muted hover:text-primary'}`
            }
          `}
        >
          {action.icon && <span className="flex-shrink-0 opacity-80">{action.icon}</span>}
          <span className="truncate">{action.label}</span>
        </button>
      ))}
    </motion.div>,
    document.body
  ) : null;

  if (anchorCoords) {
    return menuPortal;
  }

  return (
    <div className="relative inline-block text-left">
      <div ref={triggerRef} onClick={toggleMenu} className="cursor-pointer">
        {trigger || (
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface text-content-subtle transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-soft hover:text-primary hover:shadow-sm active:scale-95"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-controls={`action-menu-${String(menuId ?? 'default')}`}
            aria-label="Open actions"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        )}
      </div>
      {menuPortal}
    </div>
  );
};

export default ActionMenu;
