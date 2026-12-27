import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import ModalScrollLock from './ModalScrollLock';

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 18 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 14,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

const Modal = ({ isOpen, onClose, title, icon: Icon, children, onConfirm, confirmText = 'Confirm', footer, size = '2xl', className = '', contentClassName = 'p-4', closeText = 'Close', hideCloseButton = false }) => {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    const focusableSelector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable = dialog ? Array.from(dialog.querySelectorAll(focusableSelector)) : [];
    focusable[0]?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const currentFocusable = Array.from(dialog.querySelectorAll(focusableSelector));
      if (!currentFocusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  const sizeClasses = {
    sm: 'max-w-lg max-h-[70vh]',
    md: 'max-w-xl max-h-[75vh]',
    lg: 'max-w-2xl max-h-[80vh]',
    xl: 'max-w-3xl max-h-[85vh]',
    '2xl': 'max-w-5xl max-h-[92vh]',
    '3xl': 'max-w-6xl max-h-[94vh]',
    full: 'max-w-[calc(100vw-2rem)] max-h-[96vh]',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <ModalScrollLock />
          <motion.div
            className="admin-modal-backdrop fixed inset-0"
            variants={backdropVariants}
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            variants={modalVariants}
            className={`admin-modal-panel relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-strong/70 bg-surface sm:rounded-3xl w-[calc(100vw-1.5rem)] mx-3 sm:mx-4 z-10 ${sizeClasses[size] || sizeClasses.md} ${className}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
          >
            {/* Fixed Header */}
            <div className="shrink-0 overflow-hidden">
              <div className="h-1 bg-gradient-to-r from-success via-primary to-primary" />
              <div className="flex justify-between items-center px-4 sm:px-5 py-4 bg-surface-muted border-b border-border">
                <h3 id={titleId} className="text-lg font-semibold flex items-center gap-3 text-content">
                  {Icon && (
                    <span className="flex items-center justify-center h-8 w-8 rounded-2xl bg-success-soft">
                      <Icon size={18} className="text-success" />
                    </span>
                  )}
                  {title}
                </h3>
                <button
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-content-subtle hover:text-content-muted hover:bg-surface-muted transition-colors duration-150 ease-out"
                  aria-label={closeText}
                  type="button"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className={`overflow-y-auto flex-1 custom-scrollbar ${contentClassName}`}>
              {children}
            </div>

            {/* Fixed Footer - Always shows Close on right unless hidden */}
            <div className="flex items-center justify-end gap-3 px-4 sm:px-5 py-4 border-t border-border shrink-0 bg-surface-muted">
              <div className="flex flex-wrap items-center gap-3 w-full justify-end">
                {footer || (
                  <>
                    {onConfirm && (
                      <button type="button" onClick={onConfirm} className="px-5 py-2.5 rounded-2xl bg-success text-inverse text-sm font-semibold hover:bg-success-hover transition-colors duration-150 ease-out">
                        {confirmText}
                      </button>
                    )}
                    {!hideCloseButton && (
                      <button
                        onClick={onClose}
                        className="border px-5 py-2.5 rounded-2xl border-border-strong bg-surface text-sm font-semibold text-content-muted hover:bg-surface-muted transition-colors duration-150 ease-out shrink-0"
                      >
                        {closeText}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>

        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Modal;
