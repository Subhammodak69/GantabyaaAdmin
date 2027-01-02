import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Image as ImageIcon,
  Images,
  Sparkles,
  CalendarRange,
  Route as RouteIcon,
  ListChecks,
  CalendarDays,
  Save,
  Trash2,
  Plus,
  Pencil,
  RotateCcw,
  X,
  ChevronDown,
  ChevronRight,
  Video,
  FileText,
  CircleHelp,
  CheckCircle2,
  ExternalLink,
  Download,
} from 'lucide-react';
import DragDropUpload from '../component/common/DragDropUpload';
import MediaPreviewModal from '../component/common/MediaPreviewModal';
import Modal from '../component/common/Modal';
import NumericInput from '../component/common/NumericInput';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import CustomDatePicker from '../component/common/CustomDatePicker';
import SelectField from '../component/common/SelectField';
import { apiCall, handleApiError } from '../utils/apiCall';
import { sanitizeNumericInput } from '../utils/inputValidation';

const createEmptyDraft = () => ({
  banner: { items: [], cover_image: '', image: '', video: '', image_alt: '', video_alt: '' },
  gallery: [],
  highlights: [],
  inclusions: [],
  exclusions: [],
  departure_dates: [],
  itinerary: [],
  route: [],
  brochure_url: '',
  faqs: [],
  travel_memories: [],
});

const normalizeMediaUrl = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    return (
      value.url ||
      value.image ||
      value.image_url ||
      value.imageUrl ||
      value.src ||
      value.path ||
      value.video ||
      value.video_url ||
      value.videoUrl ||
      ''
    );
  }
  return String(value).trim();
};

const getMediaTypeFromUrl = (url, fallbackType = 'image') => {
  if (!url) return fallbackType;
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes('.mp4') || lowerUrl.includes('.mov') || lowerUrl.includes('.webm') || lowerUrl.includes('.ogg') || lowerUrl.includes('video/upload')) {
    return 'video';
  }
  return fallbackType;
};

const normalizeHighlightPhotos = (item) => {
  const rawPhotos = Array.isArray(item?.photos)
    ? item.photos
    : Array.isArray(item?.images)
      ? item.images
      : Array.isArray(item?.pictures)
        ? item.pictures
        : [];
  return rawPhotos
    .slice(0, 3)
    .map((photo) => normalizeMediaUrl(photo))
    .filter(Boolean);
};

const normalizeBannerItem = (item, fallbackIndex = 0) => {
  const url = normalizeMediaUrl(
    item?.url ??
    item?.image ??
    item?.media_url ??
    item?.image_url ??
    item?.imageUrl ??
    item?.src ??
    item?.video ??
    item?.video_url ??
    item?.videoUrl ??
    item?.path ??
    ''
  );

  const type = (item?.type || item?.media_type || item?.kind || getMediaTypeFromUrl(url, 'image')).toLowerCase();

  return {
    ...(item?.id ? { id: item.id } : {}),
    url,
    type: type === 'video' ? 'video' : 'image',
    alt: item?.alt || '',
    cover_image: Boolean(item?.cover_image),
    display_order: item?.display_order ?? fallbackIndex + 1,
  };
};

const normalizeDetailData = (detailData = {}) => {
  const bannerSource = detailData.banner || {};
  const bannerItems = Array.isArray(bannerSource)
    ? bannerSource.map((item, index) => normalizeBannerItem(item, index))
    : Array.isArray(bannerSource.items)
      ? bannerSource.items.map((item, index) => normalizeBannerItem(item, index))
      : [
          bannerSource.image,
          bannerSource.video,
          bannerSource.cover_image,
          bannerSource.url,
          bannerSource.media_url,
          bannerSource.image_url,
          bannerSource.video_url,
          bannerSource.imageUrl,
          bannerSource.videoUrl,
        ]
          .filter(Boolean)
          .map((entry, index) => {
            const isVideo = getMediaTypeFromUrl(String(entry), 'image') === 'video';
            return normalizeBannerItem({
              type: isVideo ? 'video' : 'image',
              url: entry,
              alt: isVideo
                ? bannerSource.video_alt || bannerSource.videoAlt || ''
                : bannerSource.image_alt || bannerSource.imageAlt || '',
              cover_image: entry === bannerSource.cover_image,
            }, index);
          });

  const normalizedBanner = {
    items: bannerItems.length ? bannerItems : [
      normalizeBannerItem({
        type: getMediaTypeFromUrl(normalizeMediaUrl(bannerSource.video || bannerSource.url || bannerSource.image || ''), 'image'),
        url: normalizeMediaUrl(bannerSource.video || bannerSource.url || bannerSource.image || ''),
        cover_image: Boolean(bannerSource.cover_image),
      }, 0),
    ].filter((item) => item.url),
    cover_image: normalizeMediaUrl(
      bannerSource.cover_image ??
      bannerSource.image ??
      bannerSource.url ??
      detailData.cover_image ??
      detailData.banner_image ??
      ''
    ),
    image: normalizeMediaUrl(
      bannerSource.image ??
      bannerSource.url ??
      bannerSource.image_url ??
      bannerSource.imageUrl ??
      bannerSource.src ??
      detailData.banner_image ??
      detailData.bannerUrl ??
      detailData.image_url ??
      ''
    ),
    video: normalizeMediaUrl(
      bannerSource.video ??
      bannerSource.video_url ??
      bannerSource.videoUrl ??
      detailData.video_url ??
      detailData.videoUrl ??
      ''
    ),
    image_alt: bannerSource.image_alt || bannerSource.imageAlt || '',
    video_alt: bannerSource.video_alt || bannerSource.videoAlt || '',
  };

  const normalizedGallery = (detailData.gallery || []).map((item, index) => ({
    ...item,
    alt: item.alt || '',
    url: normalizeMediaUrl(item.url ?? item.image ?? item.image_url ?? item.imageUrl ?? item.src ?? ''),
    type: (item.type || item.media_type || getMediaTypeFromUrl(normalizeMediaUrl(item.url ?? item.image ?? item.image_url ?? item.imageUrl ?? item.src ?? ''), 'image')).toLowerCase(),
    display_order: item.display_order ?? index + 1,
  }));

  const normalizedDepartureDates = (detailData.departure_dates || []).map((item) => ({
    ...(item.id ? { id: item.id } : {}),
    departure_date: item.departure_date || item.date || '',
    return_date: item.return_date || '',
    total_seats: Number(item.total_seats) || 0,
    available_seats: Number(item.available_seats) || 0,
  }));
  const normalizedMemories = (detailData.travel_memories || []).map((item, index) => ({
    ...item,
    url: normalizeMediaUrl(item.url ?? item.image ?? item.src ?? ''),
    caption: item.caption || '',
    alt: item.alt || '',
    display_order: item.display_order ?? index + 1,
  }));

  return {
    banner: normalizedBanner,
    gallery: normalizedGallery,
    highlights: (detailData.highlights || []).map((item, index) => ({
      id: item?.id || String(index),
      title: item?.title || item?.text || (typeof item === 'string' ? item : ''),
      description: item?.description || item?.subtitle || '',
      image: normalizeMediaUrl(item?.image ?? item?.photos?.[0] ?? ''),
    })),
    inclusions: detailData.inclusions || [],
    exclusions: detailData.exclusions || [],
    departure_dates: normalizedDepartureDates,
    itinerary: detailData.itinerary || [],
    route: detailData.route || [],
    brochure_url: detailData.brochure_url || '',
    faqs: (detailData.faqs || []).map((item) => ({
      ...item,
      question: item.question || '',
      answer: item.answer || '',
    })),
    travel_memories: normalizedMemories,
  };
};

const sections = [
  { key: 'banner', label: 'Banner', icon: ImageIcon },
  { key: 'gallery', label: 'Gallery', icon: Images },
  { key: 'highlights', label: 'Highlights', icon: Sparkles },
  { key: 'itinerary', label: 'Itinerary', icon: CalendarRange },
  { key: 'route', label: 'Route', icon: RouteIcon },
  { key: 'departures', label: 'Departures', icon: CalendarDays },
  { key: 'extras', label: 'Inclusions & Exclusions', icon: ListChecks },
  { key: 'brochure', label: 'Brochure', icon: FileText },
  { key: 'faqs', label: 'FAQs', icon: CircleHelp },
  { key: 'memories', label: 'Travel Memories', icon: Images },
];

const inputClass = 'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-warning focus:ring-2 focus:ring-warning/15';
const addBtnClass = 'inline-flex items-center gap-1.5 rounded-2xl border border-dashed border-border-strong px-3 py-2 text-sm font-medium text-content-muted hover:border-warning hover:text-warning';
const removeBtnClass = 'inline-flex items-center gap-1 rounded-xl border border-danger px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft';
const editBtnClass = 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border transition hover:border-warning hover:bg-warning-soft hover:text-warning text-content-muted';

const EmptyState = ({ text }) => (
  <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-muted/30 px-5 py-7 text-center">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-soft text-warning"><ImageIcon className="h-5 w-5" /></span>
    <p className="mt-3 text-sm font-semibold text-content">Nothing added yet</p>
    <p className="mt-1 max-w-md text-xs leading-5 text-content-subtle">{text}</p>
  </div>
);

const TourDetails = () => {
  // The route is /tour-packages/:packageId/variants/:variantId/details.
  // The API detail resource is keyed by the selected variant id, not the package id.
  const { packageId, variantId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const packageInfo = location.state?.package || null;
  const variantInfo = location.state?.variant || null;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [details, setDetails] = useState(null);
  const [draft, setDraft] = useState(createEmptyDraft());
  const [savedDraft, setSavedDraft] = useState(null);

  const hasChanges = useMemo(() => {
    if (loading || !savedDraft) return false;
    return JSON.stringify(draft) !== JSON.stringify(savedDraft);
  }, [loading, draft, savedDraft]);
  const [activeSection, setActiveSection] = useState('banner');
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaModalContext, setMediaModalContext] = useState('banner');
  const [mediaForm, setMediaForm] = useState({ type: 'image', url: '', alt: '', cover_image: false, caption: '' });
  const [highlightModalOpen, setHighlightModalOpen] = useState(false);
  const [highlightForm, setHighlightForm] = useState({ title: '', description: '', image: '' });
  const [itineraryModalOpen, setItineraryModalOpen] = useState(false);
  const [itineraryForm, setItineraryForm] = useState({ day: 1, title: '', description: '' });
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeForm, setRouteForm] = useState({ city: '', nights: 1 });
  const [extrasModalOpen, setExtrasModalOpen] = useState(false);
  const [extrasModalType, setExtrasModalType] = useState('inclusion');
  const [extrasForm, setExtrasForm] = useState({
    value: '',
    departure_date: '',
    return_date: '',
    total_seats: 20,
    available_seats: 20,
  });
  const [extrasCollapsed, setExtrasCollapsed] = useState({ inclusion: true, exclusion: true });
  const [editingItem, setEditingItem] = useState(null);
  const [editItemForm, setEditItemForm] = useState({});
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [faqEditingIndex, setFaqEditingIndex] = useState(null);
  const [faqForm, setFaqForm] = useState({ question: '', answer: '' });

  useEffect(() => {
    if (variantId) {
      loadDetails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variantId]);

  const applyDetailToDraft = (detailData) => {
    const normalized = normalizeDetailData(detailData || {});
    const initial = {
      banner: normalized.banner,
      gallery: normalized.gallery,
      highlights: normalized.highlights,
      inclusions: normalized.inclusions,
      exclusions: normalized.exclusions,
      departure_dates: normalized.departure_dates,
      itinerary: normalized.itinerary,
      route: normalized.route,
      brochure_url: normalized.brochure_url,
      faqs: normalized.faqs,
      travel_memories: normalized.travel_memories,
    };
    setDraft(initial);
    setSavedDraft(JSON.parse(JSON.stringify(initial)));
  };

  const loadDetails = async () => {
    setLoading(true);
    try {
      let response;
      if (packageId && variantId) {
        response = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(packageId)}/variants/${encodeURIComponent(variantId)}`, 'GET');
        if (!response.ok && response.status !== 404) {
          // Fallback to tour-details endpoint
          response = await apiCall(`/api/v1/admin/tour-details/${variantId}`, 'GET');
        }
      } else {
        response = await apiCall(`/api/v1/admin/tour-details/${variantId}`, 'GET');
      }

      if (response.status === 404) {
        // No details created for this variant yet — that's a normal state,
        // not an error. Show an empty form ready for creation.
        setDetails(null);
        setNotFound(true);
        const empty = createEmptyDraft();
        setDraft(empty);
        setSavedDraft(JSON.parse(JSON.stringify(empty)));
        return;
      }

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to load tour details');
      }

      const detailData = payload?.data || null;
      setDetails(detailData);
      setNotFound(!detailData);
      applyDetailToDraft(detailData || {});
    } catch (error) {
      handleApiError(error, 'Unable to load tour details');
      setNotFound(true);
      const empty = createEmptyDraft();
      setDraft(empty);
      setSavedDraft(JSON.parse(JSON.stringify(empty)));
    } finally {
      setLoading(false);
    }
  };

  const buildPayload = () => {
    const bannerItems = (draft.banner?.items || []).map((item, index) => ({
      ...(item.id ? { id: item.id } : {}),
      url: item.url || '',
      type: item.type || 'image',
      alt: item.alt || '',
      cover_image: Boolean(item.cover_image),
      display_order: item.display_order ?? index + 1,
    }));
    const bannerImage = bannerItems.find((item) => item.type === 'image')?.url || '';
    const bannerVideo = bannerItems.find((item) => item.type === 'video')?.url || '';
    const bannerCoverImage = bannerItems.find((item) => item.cover_image)?.url || '';
    return {
      banner: {
        image: bannerImage,
        video: bannerVideo,
        image_alt: draft.banner?.image_alt || bannerItems.find((item) => item.type === 'image')?.alt || '',
        video_alt: draft.banner?.video_alt || bannerItems.find((item) => item.type === 'video')?.alt || '',
        cover_image: bannerCoverImage,
        items: bannerItems,
      },
      gallery: (draft.gallery || []).map((item, index) => ({
        ...(item.id ? { id: item.id } : {}),
        alt: item.alt || '',
        url: item.url || '',
        type: item.type || '',
        display_order: item.display_order ?? index + 1,
      })),
      highlights: (draft.highlights || []).map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        title: item.title || '',
        description: item.description || '',
        image: item.image || '',
        photos: (item.photos || []).slice(0, 3).filter(Boolean),
      })),
      inclusions: draft.inclusions || [],
      exclusions: draft.exclusions || [],
      departure_dates: (draft.departure_dates || []).map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        departure_date: item.departure_date || item.date || '',
        return_date: item.return_date || '',
        total_seats: Number(item.total_seats) || 0,
        available_seats: Number(item.available_seats) || 0,
      })),
      itinerary: (draft.itinerary || []).map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        day: Number(item.day ?? item.day_number) || 1,
        title: item.title || '',
        description: item.description || '',
      })),
      route: (draft.route || []).map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        city: item.city || '',
        nights: Number(item.nights) || 1,
      })),
      brochure_url: draft.brochure_url || null,
      faqs: (draft.faqs || []).map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        question: item.question || '',
        answer: item.answer || '',
      })),
      travel_memories: (draft.travel_memories || []).map((item, index) => ({
        ...(item.id ? { id: item.id } : {}),
        url: item.url || '',
        caption: item.caption || '',
        alt: item.alt || '',
        display_order: item.display_order ?? index + 1,
      })),
    };
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...buildPayload(), variant_id: variantId };
      const response = await apiCall('/api/v1/admin/tour-details', 'PUT', payload);

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save tour details');
      }

      toast.success(result?.message || 'Tour details saved successfully');
      await loadDetails();
    } catch (error) {
      handleApiError(error, 'Unable to save tour details');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteDetails = async () => {
    setDeleting(true);
    try {
      const detailId = details?.id || variantId;
      const response = await apiCall(`/api/v1/admin/tour-details/${detailId}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to delete tour details');
      }
      toast.success(result?.message || 'Tour details deleted successfully');
      setIsDeleteModalOpen(false);
      setDetails(null);
      setNotFound(true);
      const empty = createEmptyDraft();
      setDraft(empty);
      setSavedDraft(JSON.parse(JSON.stringify(empty)));
    } catch (error) {
      handleApiError(error, 'Unable to delete tour details');
    } finally {
      setDeleting(false);
    }
  };

  const addArrayItem = (key, item = {}) => {
    setDraft((current) => ({
      ...current,
      [key]: [...(current[key] || []), item],
    }));
  };

  const removeArrayItem = (key, index) => {
    setDraft((current) => ({
      ...current,
      [key]: (current[key] || []).filter((_, idx) => idx !== index),
    }));
  };

  const openHighlightModal = () => {
    setHighlightForm({ title: '', description: '', image: '' });
    setHighlightModalOpen(true);
  };

  const submitHighlightModal = () => {
    const title = highlightForm.title.trim();
    const description = highlightForm.description.trim();
    const image = highlightForm.image.trim();
    if (!title || !description || !image) {
      toast.error('Please enter a title and description and choose an image.');
      return;
    }
    addArrayItem('highlights', { title, description, image });
    setHighlightModalOpen(false);
    setHighlightForm({ title: '', description: '', image: '' });
  };

  const openItineraryModal = () => {
    setItineraryForm({
      day: (draft.itinerary || []).length + 1,
      title: '',
      description: '',
    });
    setItineraryModalOpen(true);
  };

  const setBannerItems = (items) => {
    setDraft((current) => ({
      ...current,
      banner: {
        ...current.banner,
        items,
        image: items.find((item) => item.type === 'image')?.url || '',
        video: items.find((item) => item.type === 'video')?.url || '',
        image_alt: items.find((item) => item.type === 'image')?.alt || '',
        video_alt: items.find((item) => item.type === 'video')?.alt || '',
        cover_image: items.find((item) => item.cover_image)?.url || '',
      },
    }));
  };

  const openItemEditor = (section, index, item) => {
    setEditingItem({ section, index });
    if (section === 'banner' || section === 'gallery' || section === 'travel_memories') {
      setEditItemForm({
        type: item.type || 'image',
        url: item.url || '',
        alt: item.alt || '',
        cover_image: Boolean(item.cover_image),
        caption: item.caption || '',
      });
    } else if (section === 'highlights') {
      setEditItemForm({
        title: item.title || item.text || '',
        description: item.description || item.subtitle || '',
        image: normalizeMediaUrl(item.image ?? item.photos?.[0] ?? ''),
      });
    } else if (section === 'itinerary') {
      setEditItemForm({ day: item.day || item.day_number || index + 1, title: item.title || '', description: item.description || '' });
    } else if (section === 'route') {
      setEditItemForm({ city: item.city || '', nights: item.nights ?? 1 });
    } else if (section === 'departure_dates') {
      setEditItemForm({
        departure_date: item.departure_date || item.date || '',
        return_date: item.return_date || '',
        total_seats: item.total_seats ?? 0,
        available_seats: item.available_seats ?? 0,
      });
    } else {
      setEditItemForm({ value: item || '' });
    }
  };

  const saveEditedItem = () => {
    if (!editingItem) return;
    const { section, index } = editingItem;
    if ((section === 'banner' || section === 'gallery' || section === 'travel_memories') && !editItemForm.url?.trim()) {
      toast.error('Please choose a media file first.');
      return;
    }
    if (section === 'travel_memories' && !editItemForm.alt?.trim()) {
      toast.error('Please add descriptive alt text for this travel memory.');
      return;
    }
    if (section === 'highlights' && !editItemForm.title?.trim()) {
      toast.error('Please enter a highlight title.');
      return;
    }
    if (section === 'highlights' && !editItemForm.description?.trim()) {
      toast.error('Please enter a highlight description.');
      return;
    }
    if (section === 'highlights' && !editItemForm.image?.trim()) {
      toast.error('Please choose a highlight image.');
      return;
    }
    if (section === 'itinerary' && !editItemForm.title?.trim()) {
      toast.error('Please enter an itinerary title.');
      return;
    }
    if (section === 'route' && !editItemForm.city?.trim()) {
      toast.error('Please enter a city name.');
      return;
    }
    if (section === 'departure_dates' && !editItemForm.departure_date) {
      toast.error('Please select a departure date.');
      return;
    }
    if ((section === 'inclusions' || section === 'exclusions') && !editItemForm.value?.trim()) {
      toast.error('Please enter a value.');
      return;
    }
    if (section === 'highlights' && !editItemForm.text?.trim()) {
      toast.error('Please enter a highlight.');
      return;
    }

    if (section === 'banner' || section === 'gallery') {
      const items = [...(section === 'banner' ? draft.banner?.items || [] : draft.gallery || [])];
      items[index] = { ...items[index], ...editItemForm };
      if (section === 'banner') setBannerItems(items);
      else setDraft((current) => ({ ...current, gallery: items }));
    } else if (section === 'travel_memories') {
      setDraft((current) => ({
        ...current,
        travel_memories: (current.travel_memories || []).map((item, itemIndex) => itemIndex === index
          ? { ...item, ...editItemForm, type: 'image' }
          : item),
      }));
    } else if (section === 'inclusions' || section === 'exclusions') {
      setDraft((current) => ({
        ...current,
        [section]: (current[section] || []).map((item, itemIndex) => itemIndex === index ? editItemForm.value.trim() : item),
      }));
    } else {
      const item = section === 'highlights'
        ? {
            ...draft.highlights[index],
            title: editItemForm.title.trim(),
            description: editItemForm.description.trim(),
            image: editItemForm.image.trim(),
          }
        : section === 'itinerary'
          ? { ...draft.itinerary[index], day: Number(editItemForm.day) || index + 1, title: editItemForm.title.trim(), description: editItemForm.description || '' }
          : section === 'route'
            ? { ...draft.route[index], city: editItemForm.city.trim(), nights: Number(editItemForm.nights) || 1 }
            : {
                ...draft.departure_dates[index],
                departure_date: editItemForm.departure_date,
                return_date: editItemForm.return_date || '',
                total_seats: Number(editItemForm.total_seats) || 0,
                available_seats: Number(editItemForm.available_seats) || 0,
              };
      setDraft((current) => ({
        ...current,
        [section]: (current[section] || []).map((currentItem, itemIndex) => itemIndex === index ? item : currentItem),
      }));
    }
    setEditingItem(null);
  };

  const openMediaModal = (context) => {
    setMediaModalContext(context);
    setMediaForm({ type: 'image', url: '', alt: '', cover_image: false, caption: '' });
    setMediaModalOpen(true);
  };

  const submitMediaModal = () => {
    if (!mediaForm.url) {
      toast.error('Please choose a media file first.');
      return;
    }
    if (mediaModalContext === 'memory' && !mediaForm.alt.trim()) {
      toast.error('Please add descriptive alt text for this travel memory.');
      return;
    }

    const payloadItem = {
      url: mediaForm.url,
      type: mediaModalContext === 'memory' ? 'image' : mediaForm.type,
      alt: mediaForm.alt || '',
      ...(mediaModalContext === 'memory' ? { caption: mediaForm.caption.trim() } : {}),
      cover_image: Boolean(mediaForm.cover_image),
      display_order: ((mediaModalContext === 'banner'
        ? draft.banner?.items
        : mediaModalContext === 'memory' ? draft.travel_memories : draft.gallery) || []).length + 1,
    };

    if (mediaModalContext === 'banner') {
      setDraft((current) => ({
        ...current,
        banner: {
          ...current.banner,
          image: mediaForm.type === 'image' ? mediaForm.url : current.banner?.image || '',
          video: mediaForm.type === 'video' ? mediaForm.url : current.banner?.video || '',
          image_alt: mediaForm.type === 'image' ? mediaForm.alt : current.banner?.image_alt || '',
          video_alt: mediaForm.type === 'video' ? mediaForm.alt : current.banner?.video_alt || '',
          items: [...(current.banner?.items || []), payloadItem],
        },
      }));
    } else if (mediaModalContext === 'memory') {
      setDraft((current) => ({
        ...current,
        travel_memories: [...(current.travel_memories || []), {
          ...payloadItem,
          display_order: (current.travel_memories || []).length + 1,
        }],
      }));
    } else {
      setDraft((current) => ({
        ...current,
        gallery: [...(current.gallery || []), { ...payloadItem, display_order: (current.gallery || []).length + 1 }],
      }));
    }

    setMediaModalOpen(false);
    setMediaForm({ type: 'image', url: '', alt: '', cover_image: false, caption: '' });
  };

  const openFaqEditor = (index = null) => {
    const faq = index === null ? null : draft.faqs?.[index];
    setFaqEditingIndex(index);
    setFaqForm({ question: faq?.question || '', answer: faq?.answer || '' });
    setFaqModalOpen(true);
  };

  const submitFaq = () => {
    const question = faqForm.question.trim();
    const answer = faqForm.answer.trim();
    if (!question || !answer) {
      toast.error('Add both a question and an answer.');
      return;
    }
    setDraft((current) => {
      const nextFaqs = [...(current.faqs || [])];
      const item = {
        ...(faqEditingIndex === null ? {} : nextFaqs[faqEditingIndex]),
        question,
        answer,
      };
      if (faqEditingIndex === null) nextFaqs.push(item);
      else nextFaqs[faqEditingIndex] = item;
      return { ...current, faqs: nextFaqs };
    });
    setFaqModalOpen(false);
    setFaqEditingIndex(null);
  };

  const submitItineraryModal = () => {
    if (!itineraryForm.title.trim()) {
      toast.error('Please enter an itinerary title.');
      return;
    }

    const newItem = {
      day: Number(itineraryForm.day) || 1,
      title: itineraryForm.title.trim(),
      description: itineraryForm.description.trim(),
    };

    setDraft((current) => ({
      ...current,
      itinerary: [...(current.itinerary || []), newItem],
    }));

    setItineraryModalOpen(false);
    setItineraryForm({ day: (draft.itinerary || []).length + 1, title: '', description: '' });
  };

  const submitRouteModal = () => {
    if (!routeForm.city.trim()) {
      toast.error('Please enter a city name.');
      return;
    }

    const newItem = {
      city: routeForm.city.trim(),
      nights: Number(routeForm.nights) || 1,
    };

    setDraft((current) => ({
      ...current,
      route: [...(current.route || []), newItem],
    }));

    setRouteModalOpen(false);
    setRouteForm({ city: '', nights: 1 });
  };

  const openExtrasModal = (type) => {
    setExtrasModalType(type);
    setExtrasForm({
      value: '',
      departure_date: '',
      return_date: '',
      total_seats: 20,
      available_seats: 20,
    });
    setExtrasModalOpen(true);
  };

  const submitExtrasModal = () => {
    if (extrasModalType === 'departure_date') {
      if (!extrasForm.departure_date) {
        toast.error('Please select a departure date.');
        return;
      }

      const newDateItem = {
        departure_date: extrasForm.departure_date,
        return_date: extrasForm.return_date || '',
        total_seats: Number(extrasForm.total_seats) || 0,
        available_seats: Number(extrasForm.available_seats) || 0,
      };

      setDraft((current) => ({
        ...current,
        departure_dates: [...(current.departure_dates || []), newDateItem],
      }));
    } else if (!extrasForm.value.trim()) {
      toast.error(extrasModalType === 'inclusion' ? 'Please enter an inclusion.' : 'Please enter an exclusion.');
      return;
    } else if (extrasModalType === 'inclusion') {
      setDraft((current) => ({
        ...current,
        inclusions: [...(current.inclusions || []), extrasForm.value.trim()],
      }));
      setExtrasCollapsed((current) => ({ ...current, inclusion: false }));
    } else {
      setDraft((current) => ({
        ...current,
        exclusions: [...(current.exclusions || []), extrasForm.value.trim()],
      }));
      setExtrasCollapsed((current) => ({ ...current, exclusion: false }));
    }

    setExtrasModalOpen(false);
    setExtrasForm({
      value: '',
      departure_date: '',
      return_date: '',
      total_seats: 20,
      available_seats: 20,
    });
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'banner': {
        const bannerItems = draft.banner?.items || [];
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">Media list</p>
              <button type="button" onClick={() => openMediaModal('banner')} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add media
              </button>
            </div>

            {bannerItems.length === 0 && <EmptyState text="No banner media yet." />}

            {bannerItems.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[56px_minmax(0,1fr)_72px] gap-2 border-b border-border bg-surface-muted px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-content-subtle sm:grid-cols-[110px_minmax(0,1fr)_88px] sm:gap-3 sm:px-3 sm:text-[11px] sm:tracking-[0.12em]">
                  <span>Type</span>
                  <span>Media</span>
                  <span className="text-right">Action</span>
                </div>

                {bannerItems.map((item, index) => (
                  <div key={item.id || index} className="grid grid-cols-[56px_minmax(0,1fr)_72px] items-center gap-2 border-b border-border px-2 py-3 last:border-b-0 sm:grid-cols-[110px_minmax(0,1fr)_88px] sm:gap-3 sm:px-3">
                    <span className="text-xs font-medium capitalize text-content-muted sm:text-sm">{item.type || 'image'}</span>
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <MediaPreviewModal
                        src={item.url}
                        alt={item.alt || ''}
                        type={item.type || 'image'}
                        thumbnailClassName="h-10 w-14 rounded-lg object-cover sm:h-12 sm:w-20"
                        className="block shrink-0"
                      />
                      <span className="hidden min-w-0 truncate text-[10px] text-content-subtle min-[400px]:inline sm:text-xs">{item.url}</span>
                    </div>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('banner', index, item)} className={editBtnClass} title="Edit banner media" aria-label="Edit banner media">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBannerItems(bannerItems.filter((_, idx) => idx !== index))}
                        className={removeBtnClass}
                        title="Remove banner media"
                        aria-label="Remove banner media"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'gallery': {
        const galleryItems = draft.gallery || [];
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">Media list</p>
              <button type="button" onClick={() => openMediaModal('gallery')} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add media
              </button>
            </div>

            {galleryItems.length === 0 && <EmptyState text="No gallery media yet." />}

            {galleryItems.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[56px_minmax(0,1fr)_72px] gap-2 border-b border-border bg-surface-muted px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-content-subtle sm:grid-cols-[110px_minmax(0,1fr)_88px] sm:gap-3 sm:px-3 sm:text-[11px] sm:tracking-[0.12em]">
                  <span>Type</span>
                  <span>Media</span>
                  <span className="text-right">Action</span>
                </div>

                {galleryItems.map((item, index) => (
                  <div key={item.id || index} className="grid grid-cols-[56px_minmax(0,1fr)_72px] items-center gap-2 border-b border-border px-2 py-3 last:border-b-0 sm:grid-cols-[110px_minmax(0,1fr)_88px] sm:gap-3 sm:px-3">
                    <span className="text-xs font-medium capitalize text-content-muted sm:text-sm">{item.type || 'image'}</span>
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <MediaPreviewModal
                        src={item.url}
                        alt={item.alt || ''}
                        type={item.type || 'image'}
                        thumbnailClassName="h-10 w-14 rounded-lg object-cover sm:h-12 sm:w-20"
                        className="block shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-content-muted">{item.alt || 'Untitled'}</p>
                        <p className="hidden truncate text-[11px] text-content-subtle min-[400px]:block">{item.url}</p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('gallery', index, item)} className={editBtnClass} title="Edit gallery media" aria-label="Edit gallery media">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('gallery', index)} className={removeBtnClass}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'highlights':
        return (
          <div className="space-y-3">
            {(draft.highlights || []).length === 0 && <EmptyState text="No highlights yet." />}
            {(draft.highlights || []).map((item, index) => (
              <div key={item.id || index} className="flex items-center gap-3 rounded-xl border border-border px-3 py-3">
                {item.image && <img src={item.image} alt="" className="h-14 w-16 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-content-muted">{item.title || item.text || 'Untitled highlight'}</p>
                  {item.description && <p className="mt-1 line-clamp-2 text-xs text-content-muted">{item.description}</p>}
                </div>
                <button type="button" onClick={() => openItemEditor('highlights', index, item)} className={editBtnClass} title="Edit highlight" aria-label="Edit highlight">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => removeArrayItem('highlights', index)} className={removeBtnClass} title="Remove highlight" aria-label="Remove highlight">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button type="button" onClick={openHighlightModal} className={addBtnClass}>
              <Plus className="h-4 w-4" /> Add highlight
            </button>
          </div>
        );

      case 'itinerary': {
        const itineraryItems = draft.itinerary || [];
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">Itinerary list</p>
              <button type="button" onClick={openItineraryModal} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add itinerary day
              </button>
            </div>

            {itineraryItems.length === 0 && <EmptyState text="No itinerary days yet." />}

            {itineraryItems.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[56px_minmax(0,1fr)_72px] min-[400px]:grid-cols-[90px_minmax(0,1.1fr)_minmax(0,1.5fr)_88px] gap-2 min-[400px]:gap-3 border-b border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-content-subtle">
                  <span>Day</span>
                  <span>Title</span>
                  <span className="hidden min-[400px]:block">Description</span>
                  <span className="text-right">Action</span>
                </div>

                {itineraryItems.map((item, index) => (
                  <div key={item.id || index} className="grid grid-cols-[56px_minmax(0,1fr)_72px] min-[400px]:grid-cols-[90px_minmax(0,1.1fr)_minmax(0,1.5fr)_88px] items-start gap-2 min-[400px]:gap-3 border-b border-border px-3 py-3 last:border-b-0">
                    <span className="text-sm font-medium text-content-muted">Day {item.day || index + 1}</span>
                    <span className="min-w-0 break-words text-sm font-medium text-content-muted">{item.title || 'Untitled'}</span>
                    <p className="hidden min-[400px]:block text-sm text-content-muted">{item.description || 'No description provided.'}</p>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('itinerary', index, item)} className={editBtnClass} title="Edit itinerary day" aria-label="Edit itinerary day">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('itinerary', index)} className={removeBtnClass}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'route':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">Route segments</p>
              <button type="button" onClick={() => setRouteModalOpen(true)} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add route segment
              </button>
            </div>

            {(draft.route || []).length === 0 && <EmptyState text="No route segments yet." />}

            {(draft.route || []).length > 0 && (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[minmax(0,1.2fr)_110px_88px] gap-3 border-b border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-content-subtle">
                  <span>City</span>
                  <span>Nights</span>
                  <span className="text-right">Action</span>
                </div>

                {(draft.route || []).map((item, index) => (
                  <div key={item.id || index} className="grid grid-cols-[minmax(0,1.2fr)_110px_88px] items-center gap-3 border-b border-border px-3 py-3 last:border-b-0">
                    <span className="text-sm font-medium text-content-muted">{item.city || 'Untitled city'}</span>
                    <span className="text-sm text-content-muted">{item.nights || 0} nights</span>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('route', index, item)} className={editBtnClass} title="Edit route segment" aria-label="Edit route segment">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('route', index)} className={removeBtnClass}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'departures':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">Departure & Return Schedule</p>
                <p className="text-xs text-content-subtle mt-0.5">Manage batch departure dates, return dates, and seat availability.</p>
              </div>
              <button type="button" onClick={() => openExtrasModal('departure_date')} className={`${addBtnClass} whitespace-nowrap`} aria-label="Add departure date">
                <Plus className="h-4 w-4" /> <span className="sm:hidden">Add</span><span className="hidden sm:inline">Add departure date</span>
              </button>
            </div>

            {(draft.departure_dates || []).length === 0 && <EmptyState text="No departure dates added yet." />}

            {(draft.departure_dates || []).length > 0 && (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[minmax(0,1fr)_64px_72px] min-[400px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_100px_110px_88px] gap-2 min-[400px]:gap-3 border-b border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-content-subtle">
                  <span>Departure Date</span>
                  <span className="hidden min-[400px]:block">Return Date</span>
                  <span className="hidden min-[400px]:block">Total Seats</span>
                  <span>Available</span>
                  <span className="text-right">Action</span>
                </div>

                {(draft.departure_dates || []).map((item, index) => (
                  <div key={item.id || index} className="grid grid-cols-[minmax(0,1fr)_64px_72px] min-[400px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_100px_110px_88px] items-center gap-2 min-[400px]:gap-3 border-b border-border px-3 py-3 last:border-b-0 text-sm">
                    <span className="whitespace-nowrap text-xs font-medium text-content min-[400px]:text-sm">{item.departure_date || item.date || 'N/A'}</span>
                    <span className="hidden min-[400px]:block text-content-muted">{item.return_date || '—'}</span>
                    <span className="hidden min-[400px]:block text-content-muted">{item.total_seats ?? 0}</span>
                    <span className="inline-flex w-fit rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                      {item.available_seats ?? 0}
                    </span>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('departure_dates', index, item)} className={editBtnClass} title="Edit departure date" aria-label="Edit departure date">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('departure_dates', index)} className={removeBtnClass}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'extras':
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted px-3 py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExtrasCollapsed((current) => ({ ...current, inclusion: !current.inclusion }))}
                    className="inline-flex items-center justify-center rounded-lg p-1 transition hover:text-content-muted text-content-muted"
                    aria-label={extrasCollapsed.inclusion ? 'Expand inclusions' : 'Collapse inclusions'}
                  >
                    {extrasCollapsed.inclusion ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                    Inclusions <span className="ml-1 text-content-subtle">({(draft.inclusions || []).length})</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => openExtrasModal('inclusion')} className={addBtnClass}>
                    <Plus className="h-4 w-4" /> Add inclusion
                  </button>
                </div>
              </div>

              {!extrasCollapsed.inclusion && (
                <>
                  {(draft.inclusions || []).length === 0 && <EmptyState text="No inclusions yet." />}

                  {(draft.inclusions || []).length > 0 && (
                    <div className="overflow-hidden rounded-xl border border-border">
                      <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-3 border-b border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-content-subtle">
                        <span>Item</span>
                        <span className="text-right">Action</span>
                      </div>

                      {(draft.inclusions || []).map((item, index) => (
                        <div key={`${item}-${index}`} className="grid grid-cols-[minmax(0,1fr)_88px] items-center gap-3 border-b border-border px-3 py-3 last:border-b-0">
                          <span className="text-sm text-content-muted">{item}</span>
                          <div className="flex justify-end gap-1">
                            <button type="button" onClick={() => openItemEditor('inclusions', index, item)} className={editBtnClass} title="Edit inclusion" aria-label="Edit inclusion">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeArrayItem('inclusions', index)} className={removeBtnClass} title="Remove inclusion" aria-label="Remove inclusion">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted px-3 py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExtrasCollapsed((current) => ({ ...current, exclusion: !current.exclusion }))}
                    className="inline-flex items-center justify-center rounded-lg p-1 transition hover:text-content-muted text-content-muted"
                    aria-label={extrasCollapsed.exclusion ? 'Expand exclusions' : 'Collapse exclusions'}
                  >
                    {extrasCollapsed.exclusion ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                    Exclusions <span className="ml-1 text-content-subtle">({(draft.exclusions || []).length})</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => openExtrasModal('exclusion')} className={addBtnClass}>
                    <Plus className="h-4 w-4" /> Add exclusion
                  </button>
                </div>
              </div>

              {!extrasCollapsed.exclusion && (
                <>
                  {(draft.exclusions || []).length === 0 && <EmptyState text="No exclusions yet." />}

                  {(draft.exclusions || []).length > 0 && (
                    <div className="overflow-hidden rounded-xl border border-border">
                      <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-3 border-b border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-content-subtle">
                        <span>Item</span>
                        <span className="text-right">Action</span>
                      </div>

                      {(draft.exclusions || []).map((item, index) => (
                        <div key={`${item}-${index}`} className="grid grid-cols-[minmax(0,1fr)_88px] items-center gap-3 border-b border-border px-3 py-3 last:border-b-0">
                          <span className="text-sm text-content-muted">{item}</span>
                          <div className="flex justify-end gap-1">
                            <button type="button" onClick={() => openItemEditor('exclusions', index, item)} className={editBtnClass} title="Edit exclusion" aria-label="Edit exclusion">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeArrayItem('exclusions', index)} className={removeBtnClass} title="Remove exclusion" aria-label="Remove exclusion">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );

      case 'brochure':
        return (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.35fr)]">
            <section className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="flex items-start gap-3 border-b border-border px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
                  <FileText className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-content">Package brochure</h3>
                  <p className="mt-1 max-w-xl text-xs leading-5 text-content-subtle">
                    Upload or replace the PDF shown on the public package page. For the clearest experience, use a print-ready PDF with selectable text.
                  </p>
                </div>
              </div>
              <div className="p-5 sm:p-6">
                <DragDropUpload
                  label="Brochure file"
                  value={draft.brochure_url}
                  accept="application/pdf,.pdf"
                  helperText="PDF only"
                  uploadButtonClassName="max-w-none min-h-36 items-center justify-center border-2 border-dashed !border-warning/30 !bg-warning-soft/30 px-5 py-6 hover:!border-warning hover:!bg-warning-soft/50"
                  showPreview={false}
                  onChange={(url) => setDraft((current) => ({ ...current, brochure_url: url }))}
                />
              </div>
            </section>

            <aside className="rounded-2xl border border-border bg-surface-muted/40 p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-content-subtle">Publication status</p>
                {draft.brochure_url ? (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-success-soft text-success">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="h-2 w-2 rounded-full bg-border-strong" />
                )}
              </div>

              {draft.brochure_url ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-sm font-bold text-content">Brochure is attached</p>
                    <p className="mt-1 text-xs leading-5 text-content-subtle">Visitors can open this PDF from the package details.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={draft.brochure_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-bold text-content transition hover:border-warning hover:text-warning"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open
                    </a>
                    <a
                      href={draft.brochure_url}
                      download
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-bold text-content transition hover:border-warning hover:text-warning"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-sm font-bold text-content">No brochure attached</p>
                  <p className="mt-1 text-xs leading-5 text-content-subtle">Adding a brochure gives travellers an easy, downloadable itinerary reference.</p>
                </div>
              )}
            </aside>
          </div>
        );

      case 'faqs':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-content">Package-specific FAQs</h3>
                <p className="mt-1 text-xs leading-5 text-content-subtle">Answer common questions about accommodation, meals, transport, pricing, GST, departures and booking.</p>
              </div>
              <button type="button" onClick={() => openFaqEditor()} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add FAQ
              </button>
            </div>
            {(draft.faqs || []).length === 0 && <EmptyState text="Add package questions and accurate answers for travelers." />}
            <div className="space-y-3">
              {(draft.faqs || []).map((faq, index) => (
                <article key={faq.id || index} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-content">{faq.question}</h4>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-content-muted">{faq.answer}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => openFaqEditor(index)} className={editBtnClass} aria-label="Edit FAQ">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('faqs', index)} className={removeBtnClass} aria-label="Remove FAQ">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        );

      case 'memories':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-content">Guest travel memories</h3>
                <p className="mt-1 text-xs leading-5 text-content-subtle">Share authentic group photographs with captions and meaningful image alt text.</p>
              </div>
              <button type="button" onClick={() => openMediaModal('memory')} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add guest photo
              </button>
            </div>
            {(draft.travel_memories || []).length === 0 && <EmptyState text="No guest memories added for this variant yet." />}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(draft.travel_memories || []).map((memory, index) => (
                <article key={memory.id || index} className="overflow-hidden rounded-xl border border-border bg-surface">
                  <img src={memory.url} alt={memory.alt || ''} className="h-44 w-full object-cover" loading="lazy" />
                  <div className="space-y-2 p-3">
                    <p className="text-sm font-semibold text-content">{memory.caption || 'Guest travel memory'}</p>
                    <p className="text-xs text-content-subtle">Alt: {memory.alt || 'Not provided'}</p>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openItemEditor('travel_memories', index, memory)} className={editBtnClass} aria-label="Edit travel memory">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeArrayItem('travel_memories', index)} className={removeBtnClass} aria-label="Remove travel memory">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!variantId) {
    return (
      <div className="rounded-2xl border border-dashed border-border-strong p-12 text-center text-sm text-content-subtle">
        No tour variant selected. Go back to the package variants page and click a row to open its details.
      </div>
    );
  }

  const headerTitle = variantInfo?.name || packageInfo?.title || 'Tour details';
  const headerSubtitle = [packageInfo?.tour_code, packageInfo?.destination, variantInfo?.season_name].filter(Boolean).join(' · ') || variantId;
  const activeSectionConfig = sections.find((section) => section.key === activeSection) || sections[0];
  const ActiveSectionIcon = activeSectionConfig.icon;
  const handleSectionKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % sections.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + sections.length) % sections.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = sections.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    setActiveSection(sections[nextIndex].key);
    document.getElementById(`tour-section-tab-${sections[nextIndex].key}`)?.focus();
  };

  return (
    <div className="space-y-3 pb-6">
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!deleting) setIsDeleteModalOpen(false);
        }}
        onConfirm={confirmDeleteDetails}
        confirming={deleting}
        itemLabel="these tour details"
        title="Delete tour details"
        message="This will permanently remove the selected variant details."
      />

      <Modal
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={`Edit ${editingItem?.section === 'banner' ? 'banner media' : editingItem?.section === 'gallery' ? 'gallery media' : editingItem?.section === 'travel_memories' ? 'guest travel memory' : editingItem?.section === 'highlights' ? 'highlight' : editingItem?.section === 'itinerary' ? 'itinerary day' : editingItem?.section === 'route' ? 'route segment' : editingItem?.section === 'departure_dates' ? 'departure date' : editingItem?.section === 'inclusions' ? 'inclusion' : 'exclusion'}`}
        icon={Pencil}
        size="lg"
        confirmText="Save item"
        onConfirm={saveEditedItem}
      >
        <div className="space-y-4 p-4">
          {(editingItem?.section === 'banner' || editingItem?.section === 'gallery' || editingItem?.section === 'travel_memories') && (
            <>
              {editingItem?.section !== 'travel_memories' && (
                <SelectField
                  options={[{ value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }]}
                  value={{ value: editItemForm.type || 'image', label: editItemForm.type === 'video' ? 'Video' : 'Image' }}
                  onChange={(selected) => setEditItemForm((current) => {
                    const type = selected?.value || 'image';
                    return { ...current, type, url: current.type === type ? current.url : '' };
                  })}
                  isSearchable={false}
                  menuPlacement="bottom"
                />
              )}
              <label className="block space-y-1.5 text-sm font-medium text-content-muted">
                {editItemForm.type === 'video' ? 'Accessible video label' : 'Image alt text'}
                <input
                  value={editItemForm.alt || ''}
                  onChange={(event) => setEditItemForm((current) => ({ ...current, alt: event.target.value }))}
                  maxLength={500}
                  className={inputClass}
                />
              </label>
              {editingItem?.section === 'travel_memories' && (
                <label className="block space-y-1.5 text-sm font-medium text-content-muted">
                  Caption
                  <input
                    value={editItemForm.caption || ''}
                    onChange={(event) => setEditItemForm((current) => ({ ...current, caption: event.target.value }))}
                    maxLength={300}
                    className={inputClass}
                  />
                </label>
              )}
              <DragDropUpload
                label="Media file"
                value={editItemForm.url || ''}
                accept={editingItem?.section !== 'travel_memories' && editItemForm.type === 'video' ? 'video/*' : 'image/*'}
                onChange={(url) => setEditItemForm((current) => ({ ...current, url }))}
                helperText={editingItem?.section !== 'travel_memories' && editItemForm.type === 'video' ? 'Upload video file' : 'Upload image file'}
              />
            </>
          )}
          {editingItem?.section === 'highlights' && (
            <>
              <label className="block space-y-1.5 text-sm font-medium text-content-muted">
                Title
                <input
                  value={editItemForm.title || ''}
                  onChange={(event) => setEditItemForm((current) => ({ ...current, title: event.target.value }))}
                  maxLength={200}
                  placeholder="Highlight title"
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-content-muted">
                Description
                <textarea
                  value={editItemForm.description || ''}
                  onChange={(event) => setEditItemForm((current) => ({ ...current, description: event.target.value }))}
                  rows={3}
                  maxLength={1000}
                  placeholder="Describe this highlight"
                  className={inputClass}
                />
              </label>
              <DragDropUpload
                label="Highlight image"
                value={editItemForm.image || ''}
                accept="image/*"
                onChange={(image) => setEditItemForm((current) => ({ ...current, image }))}
                helperText="Upload a highlight image"
              />
            </>
          )}
          {editingItem?.section === 'itinerary' && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <NumericInput min="1" value={editItemForm.day || ''} onValueChange={(value) => setEditItemForm((current) => ({ ...current, day: value }))} placeholder="Day" className={inputClass} />
                <input value={editItemForm.title || ''} onChange={(event) => setEditItemForm((current) => ({ ...current, title: event.target.value }))} placeholder="Title" className={inputClass} />
              </div>
              <textarea value={editItemForm.description || ''} onChange={(event) => setEditItemForm((current) => ({ ...current, description: event.target.value }))} rows={4} placeholder="Description" className={inputClass} />
            </>
          )}
          {editingItem?.section === 'route' && (
            <div className="grid gap-4 md:grid-cols-2">
              <input value={editItemForm.city || ''} onChange={(event) => setEditItemForm((current) => ({ ...current, city: event.target.value }))} placeholder="City name" className={inputClass} />
              <NumericInput min="1" value={editItemForm.nights ?? 1} onValueChange={(value) => setEditItemForm((current) => ({ ...current, nights: value }))} placeholder="Nights" className={inputClass} />
            </div>
          )}
          {editingItem?.section === 'departure_dates' && (
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1 text-xs font-medium text-content-muted">Departure date<CustomDatePicker value={editItemForm.departure_date || ''} onChange={(value) => setEditItemForm((current) => ({ ...current, departure_date: value }))} includeTime={false} placeholder="Choose departure date" /></label>
              <label className="space-y-1 text-xs font-medium text-content-muted">Return date<CustomDatePicker value={editItemForm.return_date || ''} onChange={(value) => setEditItemForm((current) => ({ ...current, return_date: value }))} includeTime={false} placeholder="Choose return date" /></label>
              <label className="space-y-1 text-xs font-medium text-content-muted">Total seats<NumericInput min="0" value={editItemForm.total_seats ?? 0} onValueChange={(value) => setEditItemForm((current) => ({ ...current, total_seats: value }))} className={inputClass} /></label>
              <label className="space-y-1 text-xs font-medium text-content-muted">Available seats<NumericInput min="0" value={editItemForm.available_seats ?? 0} onValueChange={(value) => setEditItemForm((current) => ({ ...current, available_seats: value }))} className={inputClass} /></label>
            </div>
          )}
          {(editingItem?.section === 'inclusions' || editingItem?.section === 'exclusions') && (
            <input value={editItemForm.value || ''} onChange={(event) => setEditItemForm((current) => ({ ...current, value: event.target.value }))} placeholder="Item text" className={inputClass} />
          )}
        </div>
      </Modal>

      <Modal
        isOpen={highlightModalOpen}
        onClose={() => setHighlightModalOpen(false)}
        title="Add highlight"
        icon={Sparkles}
        size="lg"
        confirmText="Add highlight"
        onConfirm={submitHighlightModal}
      >
        <div className="space-y-4 p-4">
          <label htmlFor="new-highlight-title" className="block space-y-1.5 text-sm font-medium text-content-muted">
            Title
            <input
              id="new-highlight-title"
              autoFocus
              value={highlightForm.title}
              onChange={(event) => setHighlightForm((current) => ({ ...current, title: event.target.value }))}
              maxLength={200}
              placeholder="Enter a highlight title"
              className={inputClass}
            />
          </label>
          <label htmlFor="new-highlight-description" className="block space-y-1.5 text-sm font-medium text-content-muted">
            Description
            <textarea
              id="new-highlight-description"
              value={highlightForm.description}
              onChange={(event) => setHighlightForm((current) => ({ ...current, description: event.target.value }))}
              rows={3}
              maxLength={1000}
              placeholder="Describe this highlight"
              className={inputClass}
            />
          </label>
          <DragDropUpload
            label="Highlight image"
            value={highlightForm.image}
            accept="image/*"
            onChange={(image) => setHighlightForm((current) => ({ ...current, image }))}
            helperText="Upload a highlight image"
          />
          <div className="space-y-3 pt-2">
            <p className="text-sm font-medium text-content-muted">Photos <span className="font-normal text-content-subtle">(maximum 3)</span></p>
            {(highlightForm.photos || []).map((photo, photoIndex) => (
              <DragDropUpload
                key={photoIndex}
                label={`Highlight photo ${photoIndex + 1}`}
                value={photo}
                accept="image/*"
                helperText="PNG, JPG, WEBP"
                onChange={(url) => setHighlightForm((current) => ({
                  ...current,
                  photos: (() => {
                    const photos = [...(current.photos || [])];
                    photos[photoIndex] = url;
                    return photos.filter(Boolean).slice(0, 3);
                  })(),
                }))}
              />
            ))}
            {(highlightForm.photos || []).length < 3 && (
              <button type="button" onClick={() => setHighlightForm((current) => ({ ...current, photos: [...(current.photos || []), ''] }))} className={addBtnClass}>
                <Plus className="h-4 w-4" /> Add photo
              </button>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={faqModalOpen}
        onClose={() => {
          setFaqModalOpen(false);
          setFaqEditingIndex(null);
        }}
        title={faqEditingIndex === null ? 'Add package FAQ' : 'Edit package FAQ'}
        icon={CircleHelp}
        size="lg"
        confirmText={faqEditingIndex === null ? 'Add FAQ' : 'Save FAQ'}
        onConfirm={submitFaq}
      >
        <div className="space-y-4 p-4">
          <label className="block space-y-1.5 text-sm font-medium text-content-muted">
            Question
            <input
              autoFocus
              value={faqForm.question}
              onChange={(event) => setFaqForm((current) => ({ ...current, question: event.target.value }))}
              maxLength={300}
              className={inputClass}
              placeholder="For example, what does the package price include?"
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-content-muted">
            Answer
            <textarea
              value={faqForm.answer}
              onChange={(event) => setFaqForm((current) => ({ ...current, answer: event.target.value }))}
              rows={5}
              maxLength={2000}
              className={inputClass}
              placeholder="Provide a clear, package-specific answer."
            />
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        title={mediaModalContext === 'banner' ? 'Add banner media' : mediaModalContext === 'memory' ? 'Add guest travel memory' : 'Add gallery media'}
        size="xl"
        contentClassName="p-0"
        confirmText={mediaModalContext === 'memory' ? 'Add guest photo' : 'Add item'}
        onConfirm={submitMediaModal}
      >
        <div className="space-y-6 p-5 sm:p-6">
          <div>
            <p className="text-sm font-medium text-content">Choose your media</p>
            <p className="mt-1 text-sm leading-5 text-content-subtle">
              {mediaModalContext === 'memory'
                ? 'Choose a guest group photograph, then provide an accurate caption and image alt text.'
                : 'Select an image or video, then add a short description for accessible browsing.'}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-[0.8fr_1.2fr]">
            {mediaModalContext !== 'memory' && <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-content-muted">Media type</legend>
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-surface-muted p-1.5">
                {[
                  { value: 'image', label: 'Image', Icon: ImageIcon },
                  { value: 'video', label: 'Video', Icon: Video },
                ].map(({ value, label, Icon }) => {
                  const isSelected = mediaForm.type === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setMediaForm((current) => ({
                        ...current,
                        type: value,
                        url: current.type === value ? current.url : '',
                      }))}
                      className={[
                        'flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors',
                        isSelected
                          ? 'bg-surface text-primary shadow-sm ring-1 ring-border'
                          : 'text-content-subtle hover:bg-surface/70 hover:text-content',
                      ].join(' ')}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>}

            <label className={`block space-y-2 ${mediaModalContext === 'memory' ? 'md:col-span-2' : ''}`}>
              <span className="text-sm font-semibold text-content-muted">
                {mediaForm.type === 'video' ? 'Accessible video label' : 'Image alt text'}
              </span>
              <input
                value={mediaForm.alt}
                onChange={(event) => setMediaForm((current) => ({ ...current, alt: event.target.value }))}
                aria-label={mediaForm.type === 'video' ? 'Accessible video label' : 'Image alt text'}
                aria-describedby="media-alt-help"
                placeholder={mediaForm.type === 'video' ? 'Describe the video' : 'Describe what the image shows'}
                maxLength={500}
                className={`${inputClass} min-h-12 rounded-xl`}
              />
              <span id="media-alt-help" className="block text-xs leading-5 text-content-subtle">
                Keep it concise and describe the meaningful content, not the file name.
              </span>
            </label>
          </div>

          {mediaModalContext === 'memory' && (
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-content-muted">Caption</span>
              <input
                value={mediaForm.caption}
                onChange={(event) => setMediaForm((current) => ({ ...current, caption: event.target.value }))}
                maxLength={300}
                className={inputClass}
                placeholder="Add a short caption for this group photograph"
              />
            </label>
          )}

          <div className="rounded-2xl border border-border bg-gradient-to-br from-surface-muted/80 to-surface p-4 sm:p-5">
            <DragDropUpload
              label={mediaModalContext === 'memory' ? 'Choose a guest photo' : mediaForm.type === 'video' ? 'Choose a video file' : 'Choose an image file'}
              value={mediaForm.url}
              alt={mediaForm.alt}
              accept={mediaModalContext !== 'memory' && mediaForm.type === 'video' ? 'video/*' : 'image/*'}
              onChange={(url) => setMediaForm((current) => ({ ...current, url }))}
              helperText="Drag and drop, or browse"
              uploadButtonClassName="!max-w-none min-h-[4.5rem] rounded-2xl border-2 px-4 py-4"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={itineraryModalOpen}
        onClose={() => setItineraryModalOpen(false)}
        title="Add itinerary day"
        size="lg"
        confirmText="Add day"
        onConfirm={submitItineraryModal}
      >
        <div className="space-y-4 p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <input
              type="text"
              inputMode="numeric"
              min={1}
              value={itineraryForm.day}
              onChange={(event) => setItineraryForm((current) => ({ ...current, day: sanitizeNumericInput(event.target.value) }))}
              placeholder="Day"
              className={inputClass}
            />
            <input
              value={itineraryForm.title}
              onChange={(event) => setItineraryForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Title"
              className={inputClass}
            />
          </div>
          <textarea
            value={itineraryForm.description}
            onChange={(event) => setItineraryForm((current) => ({ ...current, description: event.target.value }))}
            rows={5}
            placeholder="Description"
            className={inputClass}
          />
        </div>
      </Modal>

      <Modal
        isOpen={routeModalOpen}
        onClose={() => setRouteModalOpen(false)}
        title="Add route segment"
        size="md"
        confirmText="Add segment"
        onConfirm={submitRouteModal}
      >
        <div className="space-y-4 p-4">
          <input
            value={routeForm.city}
            onChange={(event) => setRouteForm((current) => ({ ...current, city: event.target.value }))}
            placeholder="City name"
            className={inputClass}
          />
          <input
            type="text"
            inputMode="numeric"
            min={0}
            value={routeForm.nights}
            onChange={(event) => setRouteForm((current) => ({ ...current, nights: sanitizeNumericInput(event.target.value) }))}
            placeholder="Nights"
            className={inputClass}
          />
        </div>
      </Modal>

      <Modal
        isOpen={extrasModalOpen}
        onClose={() => setExtrasModalOpen(false)}
        title={extrasModalType === 'inclusion' ? 'Add inclusion' : extrasModalType === 'exclusion' ? 'Add exclusion' : 'Add departure date'}
        size="md"
        confirmText={extrasModalType === 'departure_date' ? 'Add date' : 'Add item'}
        onConfirm={submitExtrasModal}
      >
        <div className="space-y-4 p-4">
          {extrasModalType === 'departure_date' ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-content-muted">Departure date *</label>
                  <CustomDatePicker
                    value={extrasForm.departure_date}
                    includeTime={false}
                    onChange={(value) => setExtrasForm((current) => ({ ...current, departure_date: value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-content-muted">Return date (optional)</label>
                  <CustomDatePicker
                    value={extrasForm.return_date}
                    includeTime={false}
                    onChange={(value) => setExtrasForm((current) => ({ ...current, return_date: value }))}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-content-muted">Total seats *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={extrasForm.total_seats}
                    onChange={(event) => setExtrasForm((current) => ({ ...current, total_seats: sanitizeNumericInput(event.target.value) }))}
                    className={inputClass}
                    placeholder="e.g. 20"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-content-muted">Available seats *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={extrasForm.available_seats}
                    onChange={(event) => setExtrasForm((current) => ({ ...current, available_seats: sanitizeNumericInput(event.target.value) }))}
                    className={inputClass}
                    placeholder="e.g. 20"
                    required
                  />
                </div>
              </div>
            </div>
          ) : (
            <input
              value={extrasForm.value}
              onChange={(event) => setExtrasForm((current) => ({ ...current, value: event.target.value }))}
              placeholder={extrasModalType === 'inclusion' ? 'Enter inclusion' : 'Enter exclusion'}
              className={inputClass}
            />
          )}
        </div>
      </Modal>

      <header className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(packageId ? `/tour-packages/${encodeURIComponent(packageId)}/variants` : '/tour-packages', { state: packageInfo ? { package: packageInfo } : undefined })}
              className="shrink-0 rounded-xl border border-border p-2 text-content-muted transition hover:bg-surface-muted"
              aria-label="Back to tour packages"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warning-soft text-warning"><ImageIcon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><p className="text-[10px] font-bold uppercase tracking-wider text-warning">{packageInfo?.tour_code || 'Tour variant'}</p><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${notFound ? 'bg-surface-muted text-content-muted' : 'bg-success-soft text-success'}`}>{notFound ? 'Not created yet' : 'Details saved'}</span></div>
              <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-content sm:text-2xl">{headerTitle}</h1>
              <p className="mt-1 truncate text-xs text-content-subtle">{headerSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 pl-11 lg:pl-0">
            <span className="rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold text-content-muted">{notFound ? "Create this variant's details" : hasChanges ? 'Unsaved changes' : 'All changes saved'}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-3">
          {[
            { label: 'Tour package', value: packageInfo?.title || headerTitle },
            { label: 'Destination', value: packageInfo?.destination || 'Not specified' },
            { label: 'Season', value: variantInfo?.season_name || 'Not specified' },
          ].map(({ label, value }) => <div key={label} className="min-w-0 bg-surface-muted/40 px-4 py-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-content-subtle">{label}</p><p className="mt-1 truncate text-xs font-semibold text-content">{value}</p></div>)}
        </div>
      </header>

      <div className="space-y-4">
        <nav aria-label="Tour detail sections">
          <div role="tablist" aria-label="Tour details sections" className="overflow-x-auto border-b border-border">
            <div className="flex min-w-max items-center gap-1">
            {sections.map(({ key, label }, index) => (
              <button
                key={key}
                id={`tour-section-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={activeSection === key}
                aria-controls="tour-section-panel"
                tabIndex={activeSection === key ? 0 : -1}
                onClick={() => setActiveSection(key)}
                onKeyDown={(event) => handleSectionKeyDown(event, index)}
                aria-label={label}
                title={label}
                className={`relative flex min-h-11 items-center whitespace-nowrap px-4 text-xs font-medium transition ${activeSection === key ? 'text-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary' : 'text-content-subtle hover:text-content-muted'}`}
              >
                {label}
              </button>
            ))}
            </div>
          </div>
        </nav>

        <div id="tour-section-panel" role="tabpanel" aria-labelledby={`tour-section-tab-${activeSection}`} tabIndex={0} className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning-soft text-warning"><ActiveSectionIcon className="h-4 w-4" /></span>
              <div><h2 className="text-base font-bold text-content">{activeSectionConfig.label}</h2><p className="mt-0.5 text-xs text-content-subtle">Manage this part of the tour variant</p></div>
            </div>
            <div className="flex items-center gap-2">
              {!notFound && (
                <button
                  type="button"
                  onClick={() => details && applyDetailToDraft(details)}
                  disabled={!hasChanges || saving}
                  aria-label="Reset changes"
                  title="Reset changes"
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-3 py-2 text-sm font-medium text-content-muted transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface-muted dark:disabled:hover:bg-surface sm:px-3"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
              {!notFound && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting || saving}
                  aria-label="Delete details"
                  title="Delete details"
                  className="inline-flex items-center gap-2 rounded-xl border border-danger bg-danger-soft px-3 py-2 text-sm font-medium text-danger transition hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">{deleting ? 'Deleting...' : 'Delete'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !hasChanges}
                aria-label={notFound ? 'Create details' : 'Save changes'}
                title={notFound ? 'Create details' : 'Save changes'}
                className="inline-flex items-center gap-2 rounded-xl bg-warning px-4 py-3 text-sm font-semibold text-inverse transition hover:bg-warning-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-warning"
              >
                <Save className="h-4 w-4" /> <span className="hidden sm:inline">{saving ? 'Saving...' : notFound ? 'Create details' : 'Save changes'}</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4" aria-label="Loading tour details"><div className="h-12 animate-pulse rounded-xl bg-surface-muted" /><div className="grid gap-3 sm:grid-cols-2"><div className="h-24 animate-pulse rounded-xl bg-surface-muted" /><div className="h-24 animate-pulse rounded-xl bg-surface-muted" /></div></div>
          ) : (
            <>
              {notFound && (
                <div className="mb-5 rounded-xl border border-dashed border-warning bg-warning-soft px-4 py-3 text-sm text-warning">
                  No details exist for this package yet. Fill in the sections below and click "Create details" to publish them.
                </div>
              )}
              {renderSection()}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TourDetails;