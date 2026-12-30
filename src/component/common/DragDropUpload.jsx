import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CloudUpload, Loader2, X } from 'lucide-react';
import { uploadFile } from '../../utils/apiCall';
import MediaPreviewModal from './MediaPreviewModal';

const isVideoUrl = (url = '') => {
  if (!url) return false;
  const lowerUrl = String(url).toLowerCase();
  return (
    lowerUrl.includes('.mp4') ||
    lowerUrl.includes('.mov') ||
    lowerUrl.includes('.webm') ||
    lowerUrl.includes('.ogg') ||
    lowerUrl.includes('video/upload') ||
    lowerUrl.includes('video')
  );
};

const isPdf = (url = '', accept = '') => (
  String(accept).toLowerCase().includes('.pdf')
  || String(url).toLowerCase().split('?')[0].endsWith('.pdf')
);

const fileMatchesAccept = (file, accept) => {
  const acceptedTypes = accept
    .split(',')
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean);

  if (!acceptedTypes.length) return true;

  const fileName = String(file?.name || '').toLowerCase();
  const fileType = String(file?.type || '').toLowerCase();

  return acceptedTypes.some((acceptedType) => {
    if (acceptedType.startsWith('.')) return fileName.endsWith(acceptedType);
    if (acceptedType.endsWith('/*')) return fileType.startsWith(acceptedType.slice(0, -1));
    return fileType === acceptedType;
  });
};

const validationMessageFor = (accept) => {
  const acceptedTypes = accept.toLowerCase();
  if (acceptedTypes === 'image/*') return 'Please select an image file.';
  if (acceptedTypes === 'video/*') return 'Please select a video file.';
  return 'Please select a supported file type.';
};

const DragDropUpload = ({
  label = 'Upload file',
  value = '',
  alt = '',
  onChange,
  accept = 'image/*',
  helperText = 'PNG, JPG, WEBP, PDF up to 10MB',
  disabled = false,
  uploadButtonClassName = '',
  showPreview = true,
}) => {
  const inputRef = useRef(null);
  const inputId = useId();
  const [preview, setPreview] = useState(value || '');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPreview(value || '');
  }, [value]);

  const handleUpload = useCallback(async (file) => {
    if (!file || !onChange) return;

    setLoading(true);
    setError('');

    try {
      const uploadResult = await uploadFile(file);
      const uploadUrl = uploadResult?.url || uploadResult?.data?.url || '';

      if (!uploadUrl) {
        throw new Error('Upload response did not include a file URL.');
      }

      setPreview(uploadUrl);
      onChange(uploadUrl, uploadResult, file);
    } catch (uploadError) {
      setError(uploadError?.message || 'Image upload failed.');
    } finally {
      setLoading(false);
    }
  }, [onChange]);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!fileMatchesAccept(file, accept)) {
      setError(validationMessageFor(accept));
      return;
    }
    handleUpload(file);
  };

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  const clearPreview = () => {
    setPreview('');
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onChange?.('', null, null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-content-muted">{label}</label>
        {preview && !disabled && (
          <button
            type="button"
            onClick={clearPreview}
            className="border inline-flex items-center gap-1 rounded-xl border-danger bg-danger-soft px-2 py-1 text-[11px] font-medium text-danger hover:bg-danger-soft"
          >
            <X className="h-3 w-3" />
            Remove
          </button>
        )}
      </div>

      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
        disabled={disabled || loading}
        aria-busy={loading}
      />

      <button
        type="button"
        onClick={openPicker}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        disabled={disabled || loading}
        aria-busy={loading}
        className={[
          'inline-flex w-full max-w-[22rem] items-center justify-between gap-2 rounded-xl border-dashed px-3 py-2 text-left transition-colors duration-150 ease-out',
          isDragging ? 'border border-primary bg-primary-soft' : 'border border-border-strong bg-surface-muted',
          disabled || loading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-primary hover:bg-primary-soft',
          uploadButtonClassName,
        ].join(' ')}
      >
        <span className="flex items-center gap-2 text-sm text-content-muted">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
          </span>
          <span className="font-medium">{loading ? 'Uploading...' : 'Choose file'}</span>
        </span>
        <span className="text-[10px] text-content-subtle">{helperText}</span>
      </button>

      {preview && showPreview && (
        isPdf(preview, accept) ? (
          <a
            href={preview}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-content-muted hover:bg-surface-muted"
          >
            Open uploaded PDF
          </a>
        ) : (
          <div className="border w-fit max-w-[12rem] rounded-xl border-border bg-surface p-1.5">
            <MediaPreviewModal
              src={preview}
              alt={alt || label}
              type={isVideoUrl(preview) ? 'video' : 'image'}
              thumbnailClassName="h-20 w-32 rounded-md object-cover"
              className="block"
            />
          </div>
        )
      )}

      {error && (
        <p className="text-xs font-medium text-danger" role="alert">{error}</p>
      )}
    </div>
  );
};

export default DragDropUpload;
