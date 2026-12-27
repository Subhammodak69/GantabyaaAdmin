import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import Modal from './Modal';

const ConfirmDeleteModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Delete item',
  message = 'This action cannot be undone.',
  confirmText = 'Confirm Delete',
  confirming = false,
  itemLabel = '',
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={Trash2}
      size="md"
      footer={(
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={confirming}
            className="border rounded-2xl border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-content-muted hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="rounded-2xl bg-danger px-4 py-2.5 text-sm font-semibold text-inverse shadow-md shadow-danger transition-colors duration-150 ease-out hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60"
            aria-busy={confirming}
          >
            {confirming ? 'Deleting...' : confirmText}
          </button>
        </div>
      )}
    >
      <div className="space-y-4 p-1">
        <div className="border rounded-xl border-danger bg-danger-soft p-3.5 text-xs text-danger">
          <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-danger">
            <AlertTriangle className="h-4 w-4 text-danger" />
            Permanently delete {itemLabel || 'this item'}?
          </p>
          <p>{message}</p>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDeleteModal;
