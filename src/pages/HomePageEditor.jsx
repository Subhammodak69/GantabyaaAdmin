import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronDown, Clock3, Eye, FileText, GripVertical, ImagePlus, Layers3, Maximize2, Minimize2, Monitor, Palette, Plus, RefreshCw, RotateCcw, Save, Search, Smartphone, Trash2, Upload, X,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiCall, uploadFile } from "../utils/apiCall";
import { useAuth } from "../context/AuthContext";
import SelectField from "../component/common/SelectField";
import Modal from "../component/common/Modal";

const API_ROOT = "/api/v1/admin/home-page";
const LOCAL_CLIENT_PREVIEW_BASE = "http://localhost:3001";
const LOCAL_DEVELOPMENT_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const DEFAULT_HOME_PAGE_LOGO = "https://gantabyaa.com/gantabyaa-transparent-192.png";
const DEFAULT_HOME_PAGE_FAVICON = "https://gantabyaa.com/favicon.ico";
const JOURNEY_MEDIA_SECTION_TYPE = {
  type: "image_text",
  label: "Image and story",
  defaultProps: {
    eyebrow: "About Our Journey",
    title: "Travel should change the way you feel.",
    highlight: "feel.",
    body: "We create thoughtful journeys that bring you closer to the places, people, and moments that matter.",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=2000&q=90",
    imageAlt: "A scenic Gantabyaa travel journey",
    video: "",
    imageLabel: "Curated travel experiences",
    badges: [],
    actions: [],
  },
  widgets: { image: "image", video: "video" },
  schema: {
    type: "object",
    properties: {
      props: {
        type: "object",
        properties: {
          eyebrow: { type: "string" },
          title: { type: "string" },
          highlight: { type: "string" },
          body: { type: "string" },
          image: { type: "string" },
          imageAlt: { type: "string" },
          video: { type: "string" },
          imageLabel: { type: "string" },
          badges: { type: "array", items: { type: "string" } },
          actions: { type: "array", items: { type: "object" } },
        },
      },
    },
  },
};
const INTERNAL_LINKS = [
  "/tours",
  "/tours?is_featured=true",
  "/tours?type=DOMESTIC",
  "/tours?type=INTERNATIONAL",
  "/tours?badge=SPECIAL_OFFER",
  "/destinations",
  "/custom-tour-enquiry",
];
const THEME_FIELDS = [
  { name: "primary", label: "Primary color", type: "color" },
  { name: "secondary", label: "Secondary color", type: "color" },
  { name: "accent", label: "Accent color", type: "color" },
  { name: "fontFamily", label: "Font family", type: "select", options: ["Poppins", "Inter", "system-ui"] },
  { name: "borderRadius", label: "Corner radius", type: "number", min: 0, max: 40 },
  { name: "buttonStyle", label: "Button style", type: "select", options: ["rounded", "pill", "square"] },
  { name: "defaultMode", label: "Default color mode", type: "select", options: ["light", "dark"] },
  { name: "logo", label: "Logo", type: "image" },
  { name: "favicon", label: "Favicon", type: "image" },
];
const SEO_FIELDS = [
  { name: "title", label: "Page title", type: "text", maxLength: 120 },
  { name: "description", label: "Description", type: "textarea", maxLength: 320 },
  { name: "ogImage", label: "Social sharing image", type: "image" },
];
const HERO_IMAGE_FIELDS = [
  { name: "tours", label: "Tours page" },
  { name: "destinations", label: "Destinations page" },
  { name: "contact", label: "Contact Us page" },
  { name: "wishlist", label: "Wishlist page" },
  { name: "referrals", label: "Referrals page" },
  { name: "invite", label: "Invite page" },
  { name: "leaderboard", label: "Leaderboard page" },
];

function ensureJourneyMediaSection(types) {
  const existing = types.find((item) => item.type === "image_text");
  if (existing) {
    return types.map((item) => item.type === "image_text"
      ? {
        ...item,
        label: item.label || JOURNEY_MEDIA_SECTION_TYPE.label,
        widgets: {
          ...item.widgets,
          image: "image",
          video: "video",
        },
      }
      : item);
  }
  return [...types, JOURNEY_MEDIA_SECTION_TYPE];
}

function resolveSchema(schema, rootSchema) {
  let resolved = schema || {};
  while (resolved.$ref && resolved.$ref.startsWith("#/$defs/")) {
    const definition = resolved.$ref.slice("#/$defs/".length);
    resolved = rootSchema?.$defs?.[definition] || {};
  }
  if (resolved.allOf?.length === 1) return resolveSchema(resolved.allOf[0], rootSchema);
  return resolved;
}

function optionsFor(schema, fieldName) {
  if (Array.isArray(schema.enum)) return schema.enum;
  if (Object.prototype.hasOwnProperty.call(schema, "const")) return [schema.const];
  if (fieldName === "link" || fieldName === "viewAllLink") return INTERNAL_LINKS;
  return [];
}

function defaultFor(schema, fieldName) {
  if (Object.prototype.hasOwnProperty.call(schema, "default")) return schema.default;
  if (Object.prototype.hasOwnProperty.call(schema, "const")) return schema.const;
  const options = optionsFor(schema, fieldName);
  if (options.length) return options[0];
  if (schema.type === "boolean") return false;
  if (schema.type === "integer" || schema.type === "number") return schema.minimum || 0;
  if (schema.type === "array") return [];
  if (schema.type === "object") return {};
  if (fieldName === "link" || fieldName === "viewAllLink") return INTERNAL_LINKS[0];
  return "";
}

function labelFor(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase());
}

function widgetFor(name, schema, explicitWidget) {
  if (name === "video") return "video";
  if (explicitWidget) return explicitWidget;
  if (schema.type === "boolean") return "switch";
  if (schema.type === "integer" || schema.type === "number") return "number";
  if (optionsFor(schema, name).length) return "select";
  if (["html"].includes(name)) return "rich-text";
  if (["image", "avatar", "logo", "favicon"].includes(name)) return "image";
  if (["body", "description", "subtitle", "quote"].includes(name)) return "textarea";
  if (["link"].includes(name)) return "link";
  return "text";
}

function updateAtPath(value, path, nextValue) {
  if (!path.length) return nextValue;
  const [key, ...remaining] = path;
  if (Array.isArray(value)) {
    const copy = [...value];
    copy[key] = updateAtPath(copy[key], remaining, nextValue);
    return copy;
  }
  return {
    ...(value || {}),
    [key]: updateAtPath(value?.[key], remaining, nextValue),
  };
}

export function resolveClientPreviewBase(configuredBase, hostname, nodeEnv) {
  if (nodeEnv !== "development" || !LOCAL_DEVELOPMENT_HOSTS.has(hostname)) {
    return configuredBase;
  }
  if (!configuredBase) return LOCAL_CLIENT_PREVIEW_BASE;

  const configuredHostname = new URL(configuredBase).hostname;
  return LOCAL_DEVELOPMENT_HOSTS.has(configuredHostname)
    ? configuredBase
    : LOCAL_CLIENT_PREVIEW_BASE;
}

async function requestData(path, method = "GET", body = null, options = {}) {
  const response = await apiCall(`${API_ROOT}${path}`, method, body, {}, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    const detail = payload?.detail;
    const details = payload?.error?.details || detail?.details || [];
    const message = payload?.message
      || (typeof detail === "string" ? detail : detail?.message)
      || payload?.error?.message
      || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.details = Array.isArray(details) ? details : [];
    throw error;
  }
  return payload?.data;
}

function FieldControl({
  name,
  label,
  schema,
  rootSchema,
  value,
  onChange,
  widget,
  onChooseImage,
}) {
  const resolved = resolveSchema(schema, rootSchema);
  const selectedWidget = widgetFor(name, resolved, widget);
  const currentValue = value === undefined ? defaultFor(resolved, name) : value;
  const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100";
  const imagePreview = currentValue
    || (name === "logo" ? DEFAULT_HOME_PAGE_LOGO : name === "favicon" ? DEFAULT_HOME_PAGE_FAVICON : "");

  if (selectedWidget === "object") {
    const properties = resolved.properties || {};
    return (
      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
        <legend className="px-1 text-xs font-semibold text-gray-600 dark:text-gray-300">{labelFor(name)}</legend>
        {Object.entries(properties).map(([childName, childSchema]) => (
          <FieldControl
            key={childName}
            name={childName}
            schema={childSchema}
            rootSchema={rootSchema}
            value={currentValue?.[childName]}
            onChange={(next) => onChange({ ...currentValue, [childName]: next })}
            onChooseImage={onChooseImage}
          />
        ))}
      </fieldset>
    );
  }

  if (selectedWidget === "list-of-items" || resolved.type === "array") {
    const items = Array.isArray(currentValue) ? currentValue : [];
    const itemSchema = resolveSchema(resolved.items, rootSchema);
    const isObjectItem = itemSchema.type === "object" || Object.keys(itemSchema.properties || {}).length > 0;
    const addItem = () => {
      if (isObjectItem) {
        const item = {};
        Object.entries(itemSchema.properties || {}).forEach(([key, childSchema]) => {
          item[key] = defaultFor(resolveSchema(childSchema, rootSchema), key);
        });
        onChange([...items, item]);
      } else {
        onChange([...items, defaultFor(itemSchema, name)]);
      }
    };
    return (
      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
        <legend className="px-1 text-xs font-semibold text-gray-600 dark:text-gray-300">{labelFor(name)}</legend>
        {items.map((item, index) => (
          <div key={`${name}-${index}`} className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900/60">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500">Item {index + 1}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                aria-label={`Remove ${labelFor(name)} item ${index + 1}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
            {isObjectItem ? (
              <div className="space-y-3">
                {Object.entries(itemSchema.properties || {}).map(([childName, childSchema]) => (
                  <FieldControl
                    key={childName}
                    name={childName}
                    schema={childSchema}
                    rootSchema={rootSchema}
                    value={item?.[childName]}
                    onChange={(next) => onChange(items.map((entry, itemIndex) => (
                      itemIndex === index ? { ...entry, [childName]: next } : entry
                    )))}
                    onChooseImage={onChooseImage}
                  />
                ))}
              </div>
            ) : (
              <input
                type="text"
                value={item ?? ""}
                onChange={(event) => onChange(items.map((entry, itemIndex) => itemIndex === index ? event.target.value : entry))}
                className={inputClass}
              />
            )}
          </div>
        ))}
        <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900 dark:text-blue-300">
          <Plus size={15} /> Add item
        </button>
      </fieldset>
    );
  }

  const options = optionsFor(resolved, name);
  const commonProps = {
    id: `field-${name}`,
    name,
    required: (rootSchema?.required || []).includes(name),
    "aria-label": labelFor(name),
  };
  const selectOptions = options.map((option) => ({ value: option, label: option }));
  const selectedOption = selectOptions.find((option) => option.value === currentValue) || null;

  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">{label || labelFor(name)}</span>
      {selectedWidget === "switch" ? (
        <span className="flex items-center gap-2">
          <input {...commonProps} type="checkbox" checked={Boolean(currentValue)} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
          <span className="text-sm text-gray-700 dark:text-gray-300">{currentValue ? "Enabled" : "Disabled"}</span>
        </span>
      ) : (selectedWidget === "select" || selectedWidget === "link") && options.length ? (
        <SelectField
          inputId={commonProps.id}
          name={commonProps.name}
          required={commonProps.required}
          aria-label={commonProps["aria-label"]}
          options={selectOptions}
          value={selectedOption}
          onChange={(option) => onChange(option?.value ?? "")}
          isSearchable={false}
        />
      ) : selectedWidget === "number" ? (
        <input {...commonProps} type="number" min={resolved.minimum} max={resolved.maximum} value={currentValue} onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))} className={inputClass} />
      ) : selectedWidget === "color" ? (
        <input {...commonProps} type="color" value={currentValue || "#000000"} onChange={(event) => onChange(event.target.value)} className="h-10 w-16 cursor-pointer rounded border border-gray-300 bg-white p-1 dark:border-gray-700 dark:bg-gray-800" />
      ) : selectedWidget === "image" || selectedWidget === "video" ? (
        <div className="space-y-2">
          {imagePreview && (selectedWidget === "video" ? (
            <video src={imagePreview} controls preload="metadata" className="max-h-36 max-w-full rounded-lg border border-gray-200 bg-black object-contain dark:border-gray-700" />
          ) : (
            <img src={imagePreview} alt={name === "logo" ? "Gantabyaa logo preview" : name === "favicon" ? "Gantabyaa favicon preview" : ""} className={name === "logo" || name === "favicon" ? "h-12 w-12 rounded-lg border border-gray-200 bg-white p-1 object-contain dark:border-gray-700" : "max-h-36 max-w-full rounded-lg border border-gray-200 object-contain dark:border-gray-700"} />
          ))}
          <div className="flex gap-2">
            <input {...commonProps} type="url" value={currentValue} placeholder={!currentValue && name === "logo" ? "Default site logo" : !currentValue && name === "favicon" ? "Default site favicon" : undefined} onChange={(event) => onChange(event.target.value)} className={inputClass} />
            <button type="button" onClick={() => onChooseImage(onChange, selectedWidget)} className="shrink-0 rounded-lg border border-gray-300 px-3 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800" aria-label={`Choose ${labelFor(name)}`}>
              <ImagePlus size={18} />
            </button>
          </div>
          {name === "logo" && !currentValue && (
            <button type="button" onClick={() => onChange(DEFAULT_HOME_PAGE_LOGO)} className="text-xs font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200">
              Use the site logo
            </button>
          )}
          {name === "favicon" && !currentValue && (
            <button type="button" onClick={() => onChange(DEFAULT_HOME_PAGE_FAVICON)} className="text-xs font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200">
              Use the site favicon
            </button>
          )}
        </div>
      ) : selectedWidget === "textarea" || selectedWidget === "rich-text" ? (
        <textarea {...commonProps} rows={selectedWidget === "rich-text" ? 9 : 4} maxLength={resolved.maxLength} value={currentValue} onChange={(event) => onChange(event.target.value)} className={inputClass} />
      ) : (
        <input
          {...commonProps}
          type={selectedWidget === "link" ? "url" : "text"}
          maxLength={resolved.maxLength}
          value={currentValue}
          onChange={(event) => onChange(event.target.value)}
          className={inputClass}
        />
      )}
    </label>
  );
}

function ErrorBanner({ message, details, onDismiss, onReload }) {
  if (!message) return null;
  return (
    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200" role="alert">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{message}</p>
          {details?.length > 0 && (
            <ul className="mt-2 list-inside list-disc text-xs">
              {details.map((item, index) => <li key={`${item.field}-${index}`}><code>{item.field}</code>: {item.message}</li>)}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onReload && <button type="button" onClick={onReload} className="rounded border border-red-300 px-2 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-950/50">Reload draft</button>}
          <button type="button" onClick={onDismiss} aria-label="Dismiss error"><X size={16} /></button>
        </div>
      </div>
    </div>
  );
}

export default function HomePageEditor() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const canEdit = isAdmin || user?.role === "STAFF";
  const [draft, setDraft] = useState(null);
  const [sectionTypes, setSectionTypes] = useState([]);
  const [versions, setVersions] = useState([]);
  const [activeTab, setActiveTab] = useState("sections");
  const [expandedSectionId, setExpandedSectionId] = useState("");
  const [selectedSectionType, setSelectedSectionType] = useState("");
  const [sectionSearch, setSectionSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resettingDefault, setResettingDefault] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [versionToRestore, setVersionToRestore] = useState(null);
  const [restoringVersion, setRestoringVersion] = useState(false);
  const [selectingVersions, setSelectingVersions] = useState(false);
  const [selectedVersionIds, setSelectedVersionIds] = useState([]);
  const [versionsToDelete, setVersionsToDelete] = useState([]);
  const [deleteVersionsConfirmOpen, setDeleteVersionsConfirmOpen] = useState(false);
  const [deletingVersions, setDeletingVersions] = useState(false);
  const [error, setError] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [focusedSectionId, setFocusedSectionId] = useState("");
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState(null);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mediaType, setMediaType] = useState("image");
  const [draggingSectionId, setDraggingSectionId] = useState("");
  const [dragOverSectionId, setDragOverSectionId] = useState("");
  const uploadRef = useRef(null);
  const previewFrameRef = useRef(null);
  const editorPanelRef = useRef(null);

  const sortedSections = useMemo(
    () => [...(draft?.config?.sections || [])].sort((left, right) => left.order - right.order),
    [draft?.config?.sections],
  );
  const visibleSections = useMemo(() => {
    const query = sectionSearch.trim().toLowerCase();
    return sortedSections
      .map((section, index) => ({ section, index }))
      .filter(({ section }) => {
        if (!query) return true;
        const label = sectionTypes.find((item) => item.type === section.type)?.label || "";
        return `${label} ${section.type}`.toLowerCase().includes(query);
      });
  }, [sectionSearch, sectionTypes, sortedSections]);
  const sectionTypeOptions = useMemo(
    () => sectionTypes.map(({ type, label }) => ({ value: type, label })),
    [sectionTypes],
  );
  const isDirty = Boolean(draft?.savedConfig && JSON.stringify(draft.config) !== draft.savedConfig);
  const archivedVersionIds = useMemo(
    () => versions.filter((version) => version.status === "archived").map((version) => version.id),
    [versions],
  );
  const allArchivedVersionsSelected = archivedVersionIds.length > 0
    && archivedVersionIds.every((versionId) => selectedVersionIds.includes(versionId));

  const createPreview = useCallback(async (rowVersion) => {
    if (rowVersion === undefined || rowVersion === null) {
      throw new Error("The draft must be loaded before creating a preview.");
    }
    const clientBase = resolveClientPreviewBase(
      process.env.REACT_APP_CLIENT_BASE,
      window.location.hostname,
      process.env.NODE_ENV,
    );
    if (!clientBase) throw new Error("Set REACT_APP_CLIENT_BASE in the admin app environment to enable previews.");
    const result = await requestData("/preview-token", "POST", { rowVersion });
    const base = clientBase.replace(/\/+$/, "");
    setPreviewReady(false);
    setPreviewUrl(`${base}/?preview=${encodeURIComponent(result.token)}`);
    setPreviewOpen(true);
    setPreviewError("");
  }, []);

  useEffect(() => {
    if (!previewOpen || !previewReady || !previewUrl || !draft?.config) return;
    const frame = previewFrameRef.current;
    if (!frame?.contentWindow) return;
    let targetOrigin = window.location.origin;
    try {
      targetOrigin = new URL(previewUrl).origin;
    } catch {
      targetOrigin = window.location.origin;
    }
    frame.contentWindow.postMessage({
      type: "GANTABYAA_HOME_PREVIEW_UPDATE",
      config: draft.config,
      focusSectionId: focusedSectionId || undefined,
    }, targetOrigin);
  }, [draft?.config, focusedSectionId, previewOpen, previewReady, previewUrl]);

  const loadVersions = useCallback(async () => {
    const result = await requestData("/versions?page=1&page_size=50");
    setVersions(result.items || []);
  }, []);

  const loadEditor = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextDraft, nextTypes, versionResult] = await Promise.all([
        requestData("/draft"),
        requestData("/section-types"),
        requestData("/versions?page=1&page_size=50"),
      ]);
      setDraft({
        ...nextDraft,
        savedConfig: JSON.stringify(nextDraft.config),
      });
      setSectionTypes(ensureJourneyMediaSection(nextTypes));
      setVersions(versionResult.items || []);
      setSelectedSectionType(nextTypes[0]?.type || "");
      try {
        await createPreview(nextDraft.rowVersion);
      } catch (previewRequestError) {
        setPreviewError(previewRequestError.message);
      }
    } catch (requestError) {
      setError({ message: requestError.message, details: requestError.details });
    } finally {
      setLoading(false);
    }
  }, [createPreview]);

  useEffect(() => {
    if (canEdit) loadEditor();
  }, [canEdit, loadEditor]);

  useEffect(() => {
    if (!previewFullscreen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setPreviewFullscreen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewFullscreen]);

  useEffect(() => {
    if (editorPanelRef.current) editorPanelRef.current.scrollTop = 0;
  }, [activeTab]);

  const updateConfig = useCallback((updater) => {
    setDraft((current) => {
      if (!current) return current;
      const config = typeof updater === "function" ? updater(current.config) : updater;
      return { ...current, config };
    });
  }, []);

  const updateSectionProps = useCallback((sectionId, path, value) => {
    setFocusedSectionId(sectionId);
    updateConfig((config) => ({
      ...config,
      sections: config.sections.map((section) => (
        section.id === sectionId
          ? { ...section, props: updateAtPath(section.props, path, value) }
          : section
      )),
    }));
  }, [updateConfig]);

  const updateSection = (sectionId, updater) => {
    setFocusedSectionId(sectionId);
    updateConfig((config) => ({
      ...config,
      sections: config.sections.map((section) => section.id === sectionId ? updater(section) : section),
    }));
  };

  const updateTheme = (name, value) => {
    updateConfig((config) => ({ ...config, theme: { ...config.theme, [name]: value } }));
  };

  const updateSeo = (name, value) => {
    updateConfig((config) => ({ ...config, seo: { ...config.seo, [name]: value } }));
  };

  const updateHeroImage = (name, value) => {
    updateConfig((config) => ({
      ...config,
      heroImages: { ...config.heroImages, [name]: value },
    }));
  };

  const openMediaPicker = (target, setValue) => {
    setMediaType(target.mediaType || "image");
    setMediaTarget({ target, setValue });
    setMediaOpen(true);
    setMediaError("");
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMediaUploading(true);
    setMediaError("");
    try {
      const uploadResult = await uploadFile(file);
      const uploadedUrl = uploadResult?.url || uploadResult?.data?.url || "";
      if (!uploadedUrl) throw new Error("Upload response did not include a file URL.");
      mediaTarget?.setValue(uploadedUrl);
      setMediaOpen(false);
    } catch (uploadError) {
      setMediaError(uploadError.message);
    } finally {
      setMediaUploading(false);
    }
  };

  const saveDraft = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setError(null);
    try {
      const updatedDraft = await requestData("/draft", "PUT", {
        config: draft.config,
        rowVersion: draft.rowVersion,
      });
      setDraft({ ...updatedDraft, savedConfig: JSON.stringify(updatedDraft.config) });
      toast.success("Draft saved");
      if (previewOpen) {
        try {
          await createPreview(updatedDraft.rowVersion);
        } catch (refreshError) {
          setPreviewError(`Draft saved, but preview could not be refreshed: ${refreshError.message}`);
        }
      }
    } catch (saveError) {
      const conflictMessage = saveError.status === 409
        ? `${saveError.message}. Reload the current draft before continuing.`
        : saveError.message;
      setError({ message: conflictMessage, details: saveError.details, conflict: saveError.status === 409 });
    } finally {
      setSaving(false);
    }
  };

  const resetDraftToDefault = async () => {
    if (!draft || resettingDefault) return;
    setResettingDefault(true);
    setError(null);
    try {
      const defaultConfig = await requestData("/default", "GET", null, { cache: "no-store" });
      setDraft((current) => current ? { ...current, config: defaultConfig } : current);
      setActiveTab("theme");
      setExpandedSectionId("");
      setPreviewOpen(false);
      setPreviewUrl("");
      setPreviewFullscreen(false);
      setPreviewError("");
      setResetConfirmOpen(false);
      toast.success("Default config loaded into the draft. Save and publish to apply it.");
    } catch (resetError) {
      setError({ message: resetError.message, details: resetError.details });
      setResetConfirmOpen(false);
    } finally {
      setResettingDefault(false);
    }
  };

  const publishDraft = async () => {
    if (!isAdmin || !draft) return;
    setError(null);
    try {
      await requestData("/publish", "POST", { rowVersion: draft.rowVersion });
    } catch (publishError) {
      setError({
        message: publishError.status === 409
          ? `${publishError.message}. Reload the current draft before publishing.`
          : publishError.message,
        details: publishError.details,
        conflict: publishError.status === 409,
      });
      return;
    }
    toast.success("Home page published");
    try {
      await loadVersions();
    } catch (refreshError) {
      setError({ message: `Home page published, but version history could not be refreshed: ${refreshError.message}` });
    }
  };

  const restoreVersion = (version) => {
    if (!isAdmin || !draft) return;
    if (isDirty) {
      setError({ message: "Save or reload the current draft before restoring a version." });
      return;
    }
    setVersionToRestore(version);
  };

  const confirmVersionRestore = async () => {
    if (!versionToRestore || !isAdmin || !draft || restoringVersion) return;
    if (isDirty) {
      setError({ message: "Save or reload the current draft before restoring a version." });
      setVersionToRestore(null);
      return;
    }

    const version = versionToRestore;
    setRestoringVersion(true);
    setError(null);
    try {
      const restoredDraft = await requestData(`/versions/${encodeURIComponent(version.id)}/restore`, "POST", {
        rowVersion: draft.rowVersion,
      });
      setDraft({ ...restoredDraft, savedConfig: JSON.stringify(restoredDraft.config) });
      setVersionToRestore(null);
      toast.success("Version restored to a new draft");
      try {
        await loadVersions();
      } catch (refreshError) {
        setError({ message: `Version restored, but history could not be refreshed: ${refreshError.message}` });
      }
    } catch (restoreError) {
      setError({
        message: restoreError.status === 409
          ? `${restoreError.message}. Reload the current draft before restoring.`
          : restoreError.message,
        details: restoreError.details,
        conflict: restoreError.status === 409,
      });
      setVersionToRestore(null);
    } finally {
      setRestoringVersion(false);
    }
  };

  const confirmDeleteSelectedVersions = () => {
    if (!isAdmin || !selectedVersionIds.length) return;
    setVersionsToDelete([...selectedVersionIds]);
    setDeleteVersionsConfirmOpen(true);
  };

  const deleteSelectedVersions = async () => {
    if (!isAdmin || !versionsToDelete.length || deletingVersions) return;
    setDeletingVersions(true);
    setError(null);
    try {
      const result = await requestData("/versions", "DELETE", { versionIds: versionsToDelete });
      setDeleteVersionsConfirmOpen(false);
      setVersionsToDelete([]);
      setSelectedVersionIds([]);
      setSelectingVersions(false);
      toast.success(`${result.deletedCount} archived version(s) deleted`);
      try {
        await loadVersions();
      } catch (refreshError) {
        setError({ message: `Selected versions deleted, but version history could not be refreshed: ${refreshError.message}` });
      }
    } catch (deleteError) {
      setError({ message: deleteError.message, details: deleteError.details });
      setDeleteVersionsConfirmOpen(false);
      setVersionsToDelete([]);
    } finally {
      setDeletingVersions(false);
    }
  };

  const addSection = () => {
    const definition = sectionTypes.find((item) => item.type === selectedSectionType);
    if (!definition || !draft) return;
    if (draft.config.sections.length >= 30) {
      setError({ message: "A page can contain at most 30 sections." });
      return;
    }
    const id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
        const random = Math.floor(Math.random() * 16);
        return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
      });
    const section = {
      id,
      enabled: true,
      order: draft.config.sections.length,
      schedule: null,
      devices: { desktop: true, mobile: true },
      type: definition.type,
      props: JSON.parse(JSON.stringify(definition.defaultProps)),
    };
    updateConfig((config) => ({ ...config, sections: [...config.sections, section] }));
    setFocusedSectionId(id);
    setExpandedSectionId(id);
  };

  const moveSection = (index, offset) => {
    const next = [...sortedSections];
    const target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setFocusedSectionId(next[index].id);
    updateConfig((config) => ({
      ...config,
      sections: next.map((section, order) => ({ ...section, order })),
    }));
  };

  const reorderSections = (sourceId, targetId) => {
    if (!sourceId || sourceId === targetId) return;
    const next = [...sortedSections];
    const sourceIndex = next.findIndex((section) => section.id === sourceId);
    const targetIndex = next.findIndex((section) => section.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [movedSection] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, movedSection);
    updateConfig((config) => ({
      ...config,
      sections: next.map((section, order) => ({ ...section, order })),
    }));
  };

  const handleSectionDragStart = (event, sectionId) => {
    setDraggingSectionId(sectionId);
    setDragOverSectionId("");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", sectionId);
  };

  const handleSectionDrop = (event, targetId) => {
    event.preventDefault();
    const sourceId = event.dataTransfer?.getData("text/plain") || draggingSectionId;
    reorderSections(sourceId, targetId);
    setDraggingSectionId("");
    setDragOverSectionId("");
  };

  const removeSection = (sectionId) => {
    updateConfig((config) => ({
      ...config,
      sections: config.sections
        .filter((section) => section.id !== sectionId)
        .map((section, order) => ({ ...section, order })),
    }));
    if (expandedSectionId === sectionId) setExpandedSectionId("");
  };

  const tabs = [
    ["sections", "Sections", Layers3],
    ["theme", "Theme", Palette],
    ["seo", "SEO", FileText],
    ["hero-images", "Hero backgrounds", ImagePlus],
    ["versions", "Versions", Clock3],
  ];

  if (!canEdit) {
    return <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">You need an ADMIN or STAFF account to edit the home page.</div>;
  }
  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-gray-500" role="status">Loading home page editor…</div>;
  }
  if (!draft) {
    return (
      <div className="mx-auto max-w-3xl py-10">
        <ErrorBanner message={error?.message || "The home page draft could not be loaded."} details={error?.details} onDismiss={() => setError(null)} />
        <button type="button" onClick={loadEditor} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Retry</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 pb-10">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 md:flex-row md:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">Site management</p>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${isDirty ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"}`} role="status">
              {isDirty ? <AlertCircle size={12} aria-hidden="true" /> : <CheckCircle2 size={12} aria-hidden="true" />}
              {isDirty ? "Unsaved changes" : "Draft saved"}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Home page editor</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Draft version {draft.rowVersion} · Changes stay private until an administrator publishes.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={() => setResetConfirmOpen(true)} disabled={resettingDefault || saving} title="Replace the draft content with the default configuration" className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">
            <RotateCcw size={16} /> {resettingDefault ? "Resetting…" : "Reset to default"}
          </button>
          <button type="button" onClick={saveDraft} disabled={!isDirty || saving} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            <Save size={16} /> {saving ? "Saving…" : "Save draft"}
          </button>
          {isAdmin && (
            <button type="button" onClick={publishDraft} disabled={isDirty} title={isDirty ? "Save the draft before publishing" : "Publish the saved draft to the live home page"} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
              Publish
            </button>
          )}
        </div>
      </div>

      <ErrorBanner
        message={error?.message}
        details={error?.details}
        onDismiss={() => setError(null)}
        onReload={error?.conflict ? loadEditor : undefined}
      />
      {isDirty && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200" role="status">Your changes are only in this editor. Save the draft before publishing or refreshing its preview.</p>}

      <div className="grid items-start gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="order-2 min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 xl:order-1 xl:h-[calc(100dvh-20rem)] xl:min-h-[480px]">
          <div className="flex h-full flex-col md:flex-row">
            <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-gray-200 bg-gray-50/80 p-2 dark:border-gray-800 dark:bg-gray-950/40 md:w-16 md:flex-col md:border-b-0 md:border-r" role="tablist" aria-label="Home page editor sections">
              {tabs.map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-label={label}
                  aria-selected={activeTab === tab}
                  title={label}
                  onClick={() => setActiveTab(tab)}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition ${activeTab === tab ? "bg-blue-600 text-white shadow-sm" : "text-gray-500 hover:bg-white hover:text-blue-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-blue-300"}`}
                >
                  <Icon size={19} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div ref={editorPanelRef} className="min-w-0 flex-1 overflow-y-auto">

          {activeTab === "sections" && (
            <div className="space-y-4 p-4">
              <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-4 dark:border-gray-700 dark:bg-gray-800/50">
                <div className="mb-3">
                  <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Build your home page</h2>
                  <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">Add a section, then select it to edit its content and visibility.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="min-w-0 flex-1">
                    <SelectField
                      options={sectionTypeOptions}
                      value={sectionTypeOptions.find((option) => option.value === selectedSectionType) || null}
                      onChange={(option) => setSelectedSectionType(option?.value || "")}
                      isSearchable={false}
                      aria-label="Section type"
                    />
                  </div>
                  <button type="button" onClick={addSection} disabled={!selectedSectionType || draft.config.sections.length >= 30} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-gray-900">
                    <Plus size={16} /> Add section
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-b border-gray-100 pb-3 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                    {sortedSections.length} / 30 sections
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {sortedSections.filter((section) => section.enabled).length} enabled
                  </span>
                </div>
                <label className="relative block w-full sm:max-w-64">
                  <span className="sr-only">Search sections</span>
                  <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={sectionSearch}
                    onChange={(event) => setSectionSearch(event.target.value)}
                    placeholder="Search sections"
                    aria-label="Search sections"
                    className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-9 text-sm text-gray-800 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:focus:ring-blue-900/40"
                  />
                  {sectionSearch && (
                    <button type="button" onClick={() => setSectionSearch("")} aria-label="Clear section search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-700 dark:hover:text-gray-200">
                      <X size={14} />
                    </button>
                  )}
                </label>
              </div>

              {visibleSections.length ? visibleSections.map(({ section, index }) => {
                const definition = sectionTypes.find((item) => item.type === section.type);
                const schema = resolveSchema(definition?.schema?.properties?.props, definition?.schema);
                const isExpanded = expandedSectionId === section.id;
                return (
                  <article
                    key={section.id}
                    data-section-id={section.id}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      setDragOverSectionId(section.id);
                    }}
                    onDrop={(event) => handleSectionDrop(event, section.id)}
                    className={`group overflow-hidden rounded-xl border bg-white transition hover:border-blue-300 hover:shadow-sm dark:bg-gray-900 dark:hover:border-blue-800 ${dragOverSectionId === section.id && draggingSectionId !== section.id ? "border-blue-500 ring-2 ring-blue-100 dark:border-blue-500 dark:ring-blue-950" : "border-gray-200 dark:border-gray-700"} ${draggingSectionId === section.id ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-center gap-1 bg-gray-50/80 p-2 dark:bg-gray-800/70">
                      <span
                        draggable
                        onDragStart={(event) => handleSectionDragStart(event, section.id)}
                        onDragEnd={() => {
                          setDraggingSectionId("");
                          setDragOverSectionId("");
                        }}
                        title="Drag to reorder"
                        aria-label={`Drag ${definition?.label || section.type} to reorder`}
                        className="cursor-grab rounded p-0.5 text-gray-400 transition hover:bg-gray-200 hover:text-gray-700 active:cursor-grabbing dark:hover:bg-gray-700 dark:hover:text-gray-200"
                      >
                        <GripVertical size={14} aria-hidden="true" />
                      </span>
                      <button type="button" onClick={() => {
                        setExpandedSectionId(isExpanded ? "" : section.id);
                        setFocusedSectionId(section.id);
                      }} aria-expanded={isExpanded} aria-controls={isExpanded ? `section-details-${section.id}` : undefined} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <ChevronDown size={14} aria-hidden="true" className={`shrink-0 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block whitespace-normal break-words text-xs font-semibold leading-4 text-gray-800 dark:text-white">{definition?.label || section.type}</span>
                          <span className="mt-0.5 block whitespace-normal break-words text-[11px] leading-4 text-gray-500 dark:text-gray-400">{section.enabled ? "Visible on the home page" : "Hidden from the home page"} · {section.type}</span>
                        </span>
                      </button>
                      <label className={`relative flex min-h-6 shrink-0 cursor-pointer items-center gap-1 rounded px-1 py-1 text-[11px] font-medium transition ${section.enabled ? "text-emerald-700 dark:text-emerald-300" : "text-gray-500 dark:text-gray-400"}`}>
                        <input
                          type="checkbox"
                          checked={section.enabled}
                          onChange={(event) => updateSection(section.id, (current) => ({ ...current, enabled: event.target.checked }))}
                          aria-label={`Enable ${definition?.label || section.type}`}
                          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none grid h-4 w-4 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 ${section.enabled ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white text-transparent dark:border-gray-600 dark:bg-gray-800"}`}
                        >
                          {section.enabled && <Check size={10} strokeWidth={3} />}
                        </span>
                        {section.enabled ? "On" : "Off"}
                      </label>
                      <div className="flex shrink-0 items-center gap-0.5 border-l border-gray-200 pl-1 dark:border-gray-700">
                        <button type="button" onClick={() => moveSection(index, -1)} disabled={index === 0} title="Move section up" className="rounded p-1 text-gray-500 transition hover:bg-gray-200 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-30 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white" aria-label="Move section up"><ArrowUp size={13} /></button>
                        <button type="button" onClick={() => moveSection(index, 1)} disabled={index === sortedSections.length - 1} title="Move section down" className="rounded p-1 text-gray-500 transition hover:bg-gray-200 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-30 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white" aria-label="Move section down"><ArrowDown size={13} /></button>
                        <button type="button" onClick={() => removeSection(section.id)} title="Remove section" className="rounded p-1 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30" aria-label="Remove section"><Trash2 size={13} /></button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div id={`section-details-${section.id}`} className="space-y-4 border-t border-gray-100 p-4 dark:border-gray-800">
                        {!definition ? (
                          <p className="text-sm text-amber-700">This section type is not registered by the server and will be skipped by the client.</p>
                        ) : (
                          <>
                            <div className="flex flex-wrap gap-4 border-b border-gray-100 pb-3 dark:border-gray-800">
                              {["desktop", "mobile"].map((device) => (
                                <label key={device} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                                  <input type="checkbox" checked={section.devices?.[device] !== false} onChange={(event) => updateSection(section.id, (current) => ({ ...current, devices: { ...current.devices, [device]: event.target.checked } }))} />
                                  Show on {device}
                                </label>
                              ))}
                            </div>
                            {Object.entries(schema?.properties || {}).map(([name, fieldSchema]) => (
                              <FieldControl
                                key={name}
                                name={name}
                                schema={fieldSchema}
                                rootSchema={definition.schema}
                                value={section.props?.[name]}
                                widget={definition.widgets?.[name]}
                                onChange={(value) => updateSectionProps(section.id, [name], value)}
                                onChooseImage={(setValue, mediaType) => openMediaPicker({ sectionId: section.id, mediaType }, setValue)}
                              />
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              }) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/70 px-4 py-10 text-center dark:border-gray-700 dark:bg-gray-800/30">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                    <Search size={19} aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-gray-800 dark:text-white">
                    {sortedSections.length ? "No sections match your search" : "Your page is ready for its first section"}
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {sortedSections.length ? "Try another name or clear the search." : "Choose a section type above to start building your home page."}
                  </p>
                  {sectionSearch && (
                    <button type="button" onClick={() => setSectionSearch("")} className="mt-3 text-xs font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200">
                      Clear search
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "theme" && (
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              {THEME_FIELDS.map((field) => (
                <FieldControl
                  key={field.name}
                  name={field.name}
                  schema={{
                    type: field.type === "number" ? "integer" : field.type === "select" ? "string" : "string",
                    enum: field.options,
                    minimum: field.min,
                    maximum: field.max,
                  }}
                  widget={field.type}
                  value={draft.config.theme?.[field.name]}
                  onChange={(value) => updateTheme(field.name, value)}
                  onChooseImage={(setValue, mediaType) => openMediaPicker({ themeKey: field.name, mediaType }, setValue)}
                />
              ))}
            </div>
          )}

          {activeTab === "seo" && (
            <div className="space-y-4 p-4">
              {SEO_FIELDS.map((field) => (
                <FieldControl
                  key={field.name}
                  name={field.name}
                  schema={{ type: "string", maxLength: field.maxLength }}
                  widget={field.type}
                  value={draft.config.seo?.[field.name]}
                  onChange={(value) => updateSeo(field.name, value)}
                  onChooseImage={(setValue, mediaType) => openMediaPicker({ themeKey: field.name, seo: true, mediaType }, setValue)}
                />
              ))}
            </div>
          )}

          {activeTab === "hero-images" && (
            <div className="space-y-4 p-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Choose the background image shown in each public page hero.
              </p>
              {HERO_IMAGE_FIELDS.map((field) => (
                <FieldControl
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  schema={{ type: "string", maxLength: 1000 }}
                  widget="image"
                  value={draft.config.heroImages?.[field.name]}
                  onChange={(value) => updateHeroImage(field.name, value)}
                  onChooseImage={(setValue, mediaType) => openMediaPicker({ heroImageKey: field.name, mediaType }, setValue)}
                />
              ))}
            </div>
          )}

          {activeTab === "versions" && (
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-gray-800 dark:text-white">Version history</h2>
                <div className="flex items-center gap-1">
                  {isAdmin && !selectingVersions && archivedVersionIds.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectingVersions(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                    >
                      Select versions
                    </button>
                  ) : null}
                  <button type="button" onClick={() => loadVersions().catch((loadError) => setError({ message: loadError.message, details: loadError.details }))} className="rounded p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Refresh version history"><RefreshCw size={16} /></button>
                </div>
              </div>
              {isAdmin && selectingVersions && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedVersionIds(
                      allArchivedVersionsSelected ? [] : archivedVersionIds,
                    )}
                    disabled={!archivedVersionIds.length}
                    className="inline-flex w-full items-center justify-center whitespace-nowrap rounded-lg border border-gray-300 px-2 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                  >
                    {allArchivedVersionsSelected ? "Deselect all" : "Select all"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectingVersions(false);
                      setSelectedVersionIds([]);
                    }}
                    className="w-full whitespace-nowrap rounded-lg border border-gray-300 px-2 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                  >
                    Cancel selection
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteSelectedVersions}
                    disabled={!selectedVersionIds.length}
                    aria-label={`Delete ${selectedVersionIds.length} selected version${selectedVersionIds.length === 1 ? "" : "s"}`}
                    className="col-span-2 inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    <span>Delete selected</span>
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5">{selectedVersionIds.length}</span>
                  </button>
                </div>
              )}
              {versions.filter((version) => version.status !== "draft").map((version) => (
                <div key={version.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <div className="flex min-w-0 items-start gap-2">
                    {isAdmin && selectingVersions && version.status === "archived" && (
                      <label className="relative mt-0.5 grid h-6 w-6 shrink-0 cursor-pointer place-items-center">
                        <input
                          type="checkbox"
                          checked={selectedVersionIds.includes(version.id)}
                          onChange={(event) => setSelectedVersionIds((current) => (
                            event.target.checked
                              ? [...current, version.id]
                              : current.filter((versionId) => versionId !== version.id)
                          ))}
                          aria-label={`Select archived version ${version.id}`}
                          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none grid h-5 w-5 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 ${selectedVersionIds.includes(version.id) ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white text-transparent dark:border-gray-600 dark:bg-gray-800"}`}
                        >
                          {selectedVersionIds.includes(version.id) && <Check size={12} strokeWidth={3} />}
                        </span>
                      </label>
                    )}
                    <div>
                      <p className="text-sm font-semibold capitalize text-gray-800 dark:text-white">{version.status} version</p>
                      <p className="text-xs text-gray-500">{new Date(version.publishedAt || version.createdAt).toLocaleString()}</p>
                      {version.note && <p className="mt-1 text-xs text-gray-500">{version.note}</p>}
                    </div>
                  </div>
                  {isAdmin && <button type="button" onClick={() => restoreVersion(version)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">Restore to draft</button>}
                </div>
              ))}
              {!versions.some((version) => version.status !== "draft") && <p className="text-sm text-gray-500">No published versions yet.</p>}
            </div>
          )}
            </div>
          </div>
        </section>

        <section
          className={previewFullscreen
            ? "fixed inset-0 z-[120] flex min-h-0 flex-col bg-white dark:bg-gray-950"
            : "order-1 flex min-w-0 flex-col self-start overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 xl:order-2 xl:h-[calc(100dvh-20rem)] xl:min-h-[480px]"}
          role={previewFullscreen ? "dialog" : undefined}
          aria-modal={previewFullscreen ? "true" : undefined}
          aria-labelledby="homepage-preview-title"
        >
          <div className="flex shrink-0 flex-col gap-3 border-b border-gray-200 p-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 id="homepage-preview-title" className="font-semibold text-gray-800 dark:text-white">Preview</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Signed, read-only preview expires after five minutes.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {previewOpen && (
                <>
                  <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-800" role="group" aria-label="Preview device size">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("desktop")}
                      aria-pressed={previewDevice === "desktop"}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${previewDevice === "desktop" ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-blue-300" : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"}`}
                      title="Desktop preview"
                    >
                      <Monitor size={15} /> Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("mobile")}
                      aria-pressed={previewDevice === "mobile"}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${previewDevice === "mobile" ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-blue-300" : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"}`}
                      title="Mobile preview"
                    >
                      <Smartphone size={15} /> Mobile
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => createPreview(draft.rowVersion).catch((previewRequestError) => setPreviewError(previewRequestError.message))}
                    disabled={isDirty}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                    title="Get a fresh preview token"
                  >
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFullscreen((fullscreen) => !fullscreen)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                    aria-label={previewFullscreen ? "Exit fullscreen preview" : "Open fullscreen preview"}
                    title={previewFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  >
                    {previewFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                    <span className="hidden md:inline">{previewFullscreen ? "Exit fullscreen" : "Fullscreen"}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  if (previewOpen) {
                    setPreviewOpen(false);
                    setPreviewFullscreen(false);
                    return;
                  }
                  createPreview(draft.rowVersion).catch((previewRequestError) => setPreviewError(previewRequestError.message));
                }}
                disabled={isDirty && !previewOpen}
                className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                {previewOpen ? "Close" : "Open preview"}
              </button>
            </div>
          </div>
          {previewError && <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">{previewError}</p>}
          <div className="flex min-h-0 flex-1 overflow-auto bg-slate-100 p-3 dark:bg-slate-950/60 sm:p-5">
            {previewOpen && previewUrl ? (
              <div className={`m-auto overflow-hidden bg-white ${previewDevice === "mobile"
                ? `${previewFullscreen ? "h-full max-h-full" : "h-[min(78vh,780px)] min-h-[360px] xl:h-full xl:min-h-0"} w-[min(100%,390px)] rounded-[2rem] border-[8px] border-slate-900 shadow-2xl`
                : `${previewFullscreen ? "h-full max-h-full" : "h-[min(66vh,700px)] min-h-[360px] xl:h-full xl:min-h-0"} w-full rounded-xl border border-slate-300 shadow-lg dark:border-slate-700`}`}
              >
                <iframe
                  ref={previewFrameRef}
                  key={previewUrl}
                  title={`Home page draft preview (${previewDevice})`}
                  src={previewUrl}
                  onLoad={() => setPreviewReady(true)}
                  className="h-full w-full bg-white"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                />
              </div>
            ) : (
              <div className="m-auto grid min-h-[360px] w-full place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center dark:border-slate-700 dark:bg-slate-900/60">
                <div className="max-w-xs space-y-3">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                    <Eye size={21} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800 dark:text-white">
                      {isDirty ? "Save your changes to preview" : "Your preview will appear here"}
                    </p>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {isDirty ? "Save the draft before opening its preview." : "Open a signed preview to check the page before publishing."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => createPreview(draft.rowVersion).catch((previewRequestError) => setPreviewError(previewRequestError.message))}
                    disabled={isDirty}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Eye size={14} /> Open preview
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <Modal
        isOpen={Boolean(versionToRestore)}
        onClose={() => {
          if (!restoringVersion) setVersionToRestore(null);
        }}
        title="Restore version to draft?"
        icon={RotateCcw}
        size="md"
        contentClassName="p-5"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setVersionToRestore(null)}
              disabled={restoringVersion}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmVersionRestore}
              disabled={restoringVersion}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw size={15} />
              {restoringVersion ? "Restoring…" : "Restore version"}
            </button>
          </div>
        )}
      >
        {versionToRestore && (
          <div className="space-y-3">
            <p className="text-sm text-gray-700 dark:text-gray-200">
              Restore this {versionToRestore.status} version into a new draft?
            </p>
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
              <p className="font-semibold">Version {versionToRestore.id}</p>
              <p className="mt-1">This replaces the current draft only. It will not change the live home page.</p>
            </div>
            <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
              The current draft must be saved before restoring. Review the restored draft, then save and publish it when ready.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={deleteVersionsConfirmOpen}
        onClose={() => {
          if (!deletingVersions) {
            setDeleteVersionsConfirmOpen(false);
            setVersionsToDelete([]);
          }
        }}
        title="Delete selected versions?"
        icon={Trash2}
        size="md"
        contentClassName="p-5"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setDeleteVersionsConfirmOpen(false);
                setVersionsToDelete([]);
              }}
              disabled={deletingVersions}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={deleteSelectedVersions}
              disabled={deletingVersions}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={15} />
              {deletingVersions ? "Deleting…" : `Delete ${versionsToDelete.length} version(s)`}
            </button>
          </div>
        )}
      >
        <div className="space-y-3">
          <p className="text-sm text-gray-700 dark:text-gray-200">
            Permanently delete the {versionsToDelete.length} selected archived version(s)?
          </p>
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            This cannot be undone. The current published version and draft will not be deleted.
          </p>
        </div>
      </Modal>

      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !resettingDefault) setResetConfirmOpen(false);
          }}
        >
          <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-900" role="dialog" aria-modal="true" aria-labelledby="reset-default-title" aria-describedby="reset-default-description">
            <h2 id="reset-default-title" className="text-lg font-bold text-gray-900 dark:text-white">Reset draft to default?</h2>
            <p id="reset-default-description" className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
              This replaces the current draft with the canonical default configuration. It will not change the live page until you save and publish.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                disabled={resettingDefault}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={resetDraftToDefault}
                disabled={resettingDefault}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={15} /> {resettingDefault ? "Resetting…" : "Reset draft"}
              </button>
            </div>
          </section>
        </div>
      )}

      {mediaOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMediaOpen(false); }}>
          <section className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-900" role="dialog" aria-modal="true" aria-labelledby="homepage-media-title">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="homepage-media-title" className="text-lg font-bold text-gray-900 dark:text-white">Home page media</h2>
              <button type="button" onClick={() => setMediaOpen(false)} aria-label="Close media picker"><X size={20} /></button>
            </div>
            <ErrorBanner message={mediaError} onDismiss={() => setMediaError("")} />
            <div className="mb-4 flex items-center gap-3">
              <input ref={uploadRef} type="file" accept={`${mediaType}/*`} className="hidden" onChange={handleUpload} />
              <button type="button" onClick={() => uploadRef.current?.click()} disabled={mediaUploading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                <Upload size={16} /> {mediaUploading ? "Uploading…" : `Upload ${mediaType}`}
              </button>
              <p className="text-xs text-gray-500">Uploads use the configured file upload API.</p>
            </div>
            <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center dark:border-gray-700">
              <Upload size={28} className="mx-auto text-gray-400" />
              <p className="mt-3 text-sm font-semibold text-gray-700 dark:text-gray-200">Choose a {mediaType} file to upload</p>
              <p className="mt-1 text-xs text-gray-500">The uploaded URL will be added to this field automatically.</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
