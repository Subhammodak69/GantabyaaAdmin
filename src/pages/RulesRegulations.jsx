import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BookOpenText,
  Check,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import ActionMenu from '../component/common/ActionMenu';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import ManagementTable from '../component/common/ManagementTable';
import Modal from '../component/common/Modal';
import SelectField from '../component/common/SelectField';
import { apiCall, handleApiError } from '../utils/apiCall';

const ENDPOINT = '/api/v1/admin/rules-regulations';
const tourTypes = ['DOMESTIC', 'INTERNATIONAL'];
const tourTypeOptions = tourTypes.map((type) => ({ value: type, label: type }));
const inputClass = 'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-info focus:ring-2 focus:ring-info/15';
const defaultForm = { rule_title: '', regulations: 'null', type: 'DOMESTIC', is_active: true };

const prettyRegulations = (value) => JSON.stringify(value ?? null, null, 2);

const normalizeJsonStringLineBreaks = (input) => {
  let output = '';
  let inString = false;
  let escaped = false;

  for (const character of input) {
    if (inString && (character === '\n' || character === '\r' || character === '\t')) {
      output += '';
      escaped = false;
      continue;
    }

    output += character;
    if (!inString) {
      if (character === '"') inString = true;
    } else if (escaped) {
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '"') {
      inString = false;
    }
  }

  return output;
};

const RulesRegulations = () => {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const loadRules = async () => {
    setLoading(true);
    try {
      const response = await apiCall(ENDPOINT, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to fetch rules and regulations');
      if (!Array.isArray(payload?.data)) throw new Error('The rules and regulations response is invalid');
      setRules(payload.data);
    } catch (error) {
      handleApiError(error, 'Unable to load rules and regulations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRules(); }, []);

  const filteredRules = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return rules.filter((rule) => {
      const matchesType = typeFilter === 'ALL' || rule.type === typeFilter;
      const matchesSearch = !term || (rule.rule_title || '').toLowerCase().includes(term);
      return matchesType && matchesSearch;
    });
  }, [rules, searchTerm, typeFilter]);

  const closeForm = () => {
    setFormOpen(false);
    setEditingRule(null);
    setForm(defaultForm);
  };

  const openCreate = () => {
    setEditingRule(null);
    setForm(defaultForm);
    setFormOpen(true);
  };

  const openEdit = (rule) => {
    setEditingRule(rule);
    setForm({
      rule_title: rule.rule_title || '',
      regulations: prettyRegulations(rule.regulations),
      type: rule.type || 'DOMESTIC',
      is_active: rule.is_active !== false,
    });
    setFormOpen(true);
  };

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const saveRule = async (event) => {
    event.preventDefault();
    const title = form.rule_title.trim();
    if (!title) {
      toast.error('Rule title is required');
      return;
    }

    let regulations;
    try {
      const input = form.regulations.trim();
      regulations = JSON.parse(normalizeJsonStringLineBreaks(input || 'null'));
    } catch {
      toast.error('Invalid regulations JSON. Use double quotes and commas between array items, or leave empty for null.');
      return;
    }

    const payload = {
      rule_title: title,
      regulations,
      type: form.type,
      ...(editingRule ? { is_active: form.is_active } : {}),
    };

    setSaving(true);
    try {
      const endpoint = editingRule ? `${ENDPOINT}/${encodeURIComponent(editingRule.id)}` : ENDPOINT;
      const response = await apiCall(endpoint, editingRule ? 'PATCH' : 'POST', payload);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to save rule');
      toast.success(result?.message || (editingRule ? 'Rule updated successfully' : 'Rule created successfully'));
      closeForm();
      await loadRules();
    } catch (error) {
      handleApiError(error, editingRule ? 'Unable to update rule' : 'Unable to create rule');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await apiCall(`${ENDPOINT}/${encodeURIComponent(deleteTarget.id)}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to delete rule');
      toast.success(result?.message || 'Rule deleted successfully');
      setDeleteTarget(null);
      await loadRules();
    } catch (error) {
      handleApiError(error, 'Unable to delete rule');
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = rules.filter((rule) => rule.is_active).length;

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-content">
            Rules &amp; Regulations
          </h1>
          <p className="mt-1 text-sm text-content-subtle">
            Manage the policies shown for domestic and international tours.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadRules}
            disabled={loading}
            aria-label="Refresh rules and regulations"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 text-sm font-medium text-content-muted transition hover:bg-surface-muted disabled:opacity-60 sm:px-3"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-info' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="page-primary-action"
          >
            <Plus className="h-4 w-4" />
            Add rule
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Total rules', value: rules.length, icon: FileText, color: 'bg-info-soft text-info' },
          { label: 'Active rules', value: activeCount, icon: Check, color: 'bg-success-soft text-success' },
          { label: 'Tour categories', value: tourTypes.length, icon: BookOpenText, color: 'bg-primary-soft text-primary' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-content-subtle">{label}</p>
              <p className="text-xl font-bold text-content">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-start gap-2">
        <label className="relative min-w-0 w-full max-w-2xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search rules..."
            aria-label="Search rules"
            className={`${inputClass} max-w-2xl pl-9`}
          />
        </label>
        <div className="sm:w-52">
          <SelectField
            options={[{ value: 'ALL', label: 'All tour types' }, ...tourTypeOptions]}
            value={[{ value: 'ALL', label: 'All tour types' }, ...tourTypeOptions].find((option) => option.value === typeFilter)}
            onChange={(option) => setTypeFilter(option?.value || 'ALL')}
            isSearchable={false}
            aria-label="Filter by tour type"
            classNamePrefix="react-select"
          />
        </div>
      </div>

      <div className="border overflow-hidden md:rounded-2xl md:border md:border-border md:bg-surface md:shadow-sm border-border bg-surface">
        {loading ? (
          <div className="p-12 text-center text-sm text-content-subtle">
            <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-info" />
            Loading rules and regulations...
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpenText className="mx-auto mb-3 h-8 w-8 text-content-muted" />
            <p className="text-sm font-medium text-content-muted">{rules.length ? 'No matching rules found.' : 'No rules have been added yet.'}</p>
            {!rules.length && <button type="button" onClick={openCreate} className="mt-3 text-sm font-semibold text-info hover:text-info">Add your first rule</button>}
          </div>
        ) : (
          <div className="w-full">
              <ManagementTable>
                <table className="w-full table-fixed divide-y divide-border text-left text-sm">
                  <colgroup>
                    <col className="w-[40%]" />
                    <col className="w-[17%]" />
                    <col className="w-[12%]" />
                    <col className="w-[19%]" />
                    <col className="w-[12%]" />
                  </colgroup>
                  <thead className="bg-surface-muted">
                    <tr>
                      <th className="px-4 py-3 font-semibold text-content-muted">Rule</th>
                      <th className="px-4 py-3 font-semibold text-content-muted">Tour type</th>
                      <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                      <th className="px-4 py-3 font-semibold text-content-muted">Last updated</th>
                      <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRules.map((rule) => (
                      <tr key={rule.id} className="hover:bg-info-soft/40">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info"><FileText className="h-4 w-4" /></span>
                            <div className="min-w-0">
                              <p className="font-semibold text-content">{rule.rule_title || 'Untitled rule'}</p>
                              <p className="max-w-md truncate text-xs text-content-subtle">{rule.regulations == null ? 'No regulation details' : prettyRegulations(rule.regulations).replace(/\s+/g, '')}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${rule.type === 'INTERNATIONAL' ? 'bg-primary-soft text-primary' : 'bg-info-soft text-info'}`}>{rule.type || 'DOMESTIC'}</span></td>
                        <td className="px-4 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${rule.is_active ? 'bg-success-soft text-success' : 'bg-surface-muted text-content-muted'}`}>{rule.is_active ? 'Active' : 'Inactive'}</span></td>
                        <td className="whitespace-nowrap px-4 py-4 text-xs text-content-subtle">{rule.updated_at ? new Date(rule.updated_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</td>
                        <td className="px-4 py-4">
                          <div className="flex justify-end">
                            <ActionMenu actions={[
                              { label: 'Edit rule', icon: <Pencil className="h-4 w-4 text-primary" />, onClick: () => openEdit(rule) },
                              { label: 'Delete rule', icon: <Trash2 className="h-4 w-4 text-danger" />, className: 'text-danger hover:text-danger', onClick: () => setDeleteTarget(rule) },
                            ]} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ManagementTable>
          </div>
        )}
      </div>

      <Modal
        isOpen={formOpen}
        onClose={closeForm}
        title={editingRule ? 'Edit rule' : 'Add rule'}
        icon={BookOpenText}
        size="lg"
        footer={(
          <div className="flex justify-end gap-3">
            <button type="button" onClick={closeForm} disabled={saving} className="rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted disabled:opacity-60">Cancel</button>
            <button type="submit" form="rules-regulations-form" disabled={saving} className="rounded-2xl bg-info px-4 py-3 text-sm font-semibold text-inverse hover:bg-info-hover disabled:opacity-60">{saving ? 'Saving...' : editingRule ? 'Save changes' : 'Create rule'}</button>
          </div>
        )}
      >
        <form id="rules-regulations-form" onSubmit={saveRule} className="space-y-5 p-1">
          <div>
            <label htmlFor="rule-title" className="mb-1.5 block text-sm font-medium text-content-muted">Rule title</label>
            <input id="rule-title" value={form.rule_title} onChange={(event) => updateForm('rule_title', event.target.value)} className={inputClass} placeholder="e.g. Cancellation policy" maxLength={200} required />
          </div>
          <div>
            <label htmlFor="rule-regulations" className="mb-1.5 block text-sm font-medium text-content-muted">Regulations (JSON)</label>
            <textarea id="rule-regulations" value={form.regulations} onChange={(event) => updateForm('regulations', event.target.value)} className={`${inputClass} font-mono text-xs`} rows={8} spellCheck="false" placeholder={'null\nor {"items": ["Example regulation"]}'} />
            <p className="mt-1.5 text-xs text-content-subtle">Enter valid JSON (text, object, or array). Newlines inside quoted text are converted to spaces. Leave as <code className="rounded bg-surface-muted px-1">null</code> if no details are needed.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rule-type" className="mb-1.5 block text-sm font-medium text-content-muted">Tour type</label>
              <SelectField
                inputId="rule-type"
                options={tourTypeOptions}
                value={tourTypeOptions.find((option) => option.value === form.type)}
                onChange={(option) => updateForm('type', option?.value || 'DOMESTIC')}
                isSearchable={false}
                classNamePrefix="react-select"
              />
            </div>
            {editingRule && (
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-3">
                <input type="checkbox" checked={form.is_active} onChange={(event) => updateForm('is_active', event.target.checked)} className="border h-4 w-4 rounded border-border-strong text-info focus:ring-info" />
                <span className="text-sm font-medium text-content-muted">Active</span>
              </label>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete rule"
        message="This rule and its regulation details will be permanently removed."
        itemLabel={deleteTarget?.rule_title || 'this rule'}
        confirming={deleting}
      />
    </div>
  );
};

export default RulesRegulations;
