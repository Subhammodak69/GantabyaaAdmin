import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Check,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import DragDropUpload from '../component/common/DragDropUpload';
import PhoneInput from '../component/common/PhoneInput';
import SelectField from '../component/common/SelectField';
import { useEnums } from '../context/EnumsContext';
import { apiCall, handleApiError } from '../utils/apiCall';

const defaultForm = {
  name: '',
  mobile: '',
  email: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_mobile: '',
  profile_pic: '',
  source: 'WEBSITE',
  is_active: true,
};

const formFromCustomer = (customer) => ({
  name: customer?.name || '',
  mobile: customer?.mobile || '',
  email: customer?.email || '',
  address: customer?.address || '',
  emergency_contact_name: customer?.emergency_contact_name || '',
  emergency_contact_mobile: customer?.emergency_contact_mobile || '',
  profile_pic: customer?.profile_pic || '',
  source: customer?.source || 'WEBSITE',
  is_active: customer?.is_active !== false,
});

const CustomerForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { customerId } = useParams();
  const { getEnumOptions } = useEnums();
  const sourceOptions = getEnumOptions('LeadSource');
  const customerFromState = location.state?.customer;
  const isEditing = Boolean(customerId);
  const [formState, setFormState] = useState(defaultForm);
  const [loadingCustomer, setLoadingCustomer] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    if (!customerId) {
      setFormState(defaultForm);
      setLoadingCustomer(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    if (customerFromState?.id === customerId) {
      setFormState(formFromCustomer(customerFromState));
      setLoadingCustomer(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    const loadCustomer = async () => {
      setLoadingCustomer(true);
      setLoadError('');
      try {
        const response = await apiCall(`/api/v1/admin/customers/${customerId}`, 'GET');
        const payload = await response.json().catch(() => ({}));
        const customer = payload?.data?.customer || payload?.data;
        if (!response.ok || !customer || Array.isArray(customer)) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load this customer.');
        }
        if (isMounted) setFormState(formFromCustomer(customer));
      } catch (error) {
        if (isMounted) {
          setLoadError(error?.message || 'Unable to load this customer.');
          handleApiError(error, 'Unable to load this customer.');
        }
      } finally {
        if (isMounted) setLoadingCustomer(false);
      }
    };

    loadCustomer();
    return () => {
      isMounted = false;
    };
  }, [customerId, customerFromState]);

  const handleFieldChange = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formState.name.trim()) {
      toast.error('Customer name is required');
      return;
    }

    setSaving(true);
    const payload = {
      name: formState.name.trim(),
      mobile: formState.mobile?.trim() || '',
      email: formState.email?.trim() || '',
      address: formState.address?.trim() || '',
      emergency_contact_name: formState.emergency_contact_name?.trim() || '',
      emergency_contact_mobile: formState.emergency_contact_mobile?.trim() || '',
      profile_pic: formState.profile_pic || '',
      source: formState.source || 'WEBSITE',
      is_active: Boolean(formState.is_active),
    };

    try {
      const response = await apiCall(
        isEditing ? `/api/v1/admin/customers/${customerId}` : '/api/v1/admin/customers',
        isEditing ? 'PATCH' : 'POST',
        payload
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save customer');
      }
      toast.success(result?.message || (isEditing ? 'Customer updated successfully' : 'Customer created successfully'));
      navigate('/customers');
    } catch (error) {
      handleApiError(error, isEditing ? 'Unable to update customer' : 'Unable to create customer');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-primary focus:ring-2 focus:ring-primary/15';
  const labelClass = 'mb-1.5 block text-sm font-medium text-content-muted';

  return (
    <div className="mx-auto w-full space-y-6 pb-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate('/customers')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-content-muted transition hover:bg-surface-muted"
          aria-label="Back to customers"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Customer management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-content sm:text-3xl">
            {isEditing ? 'Edit customer' : 'Add a customer'}
          </h1>
          <p className="mt-1 text-sm text-content-subtle">
            {isEditing
              ? 'Update the traveller profile and contact information.'
              : 'Create a customer profile and keep essential traveller details together.'}
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary-soft px-3 py-2 text-xs font-semibold text-primary">
          <Users className="h-4 w-4" />
          Customer profile
        </span>
      </header>

      {loadingCustomer ? (
        <div className="flex min-h-56 items-center justify-center rounded-2xl border border-border bg-surface">
          <div className="flex items-center gap-3 text-sm font-medium text-content-muted">
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            Loading customer...
          </div>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-5">
          <p className="font-semibold text-danger">Customer could not be loaded</p>
          <p className="mt-1 text-sm text-content-muted">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-content transition hover:bg-surface-muted"
          >
            Back to customers
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="space-y-5">
              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Personal information</h2>
                  <p className="mt-1 text-sm text-content-subtle">Add the primary details used to identify and contact this traveller.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="customer-name">
                      Full name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="customer-name"
                      value={formState.name}
                      onChange={(event) => handleFieldChange('name', event.target.value)}
                      className={inputClass}
                      placeholder="Enter full name"
                      maxLength={100}
                      autoComplete="name"
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Lead source</label>
                    <SelectField
                      options={sourceOptions}
                      value={sourceOptions.find((option) => option.value === formState.source) || null}
                      onChange={(option) => handleFieldChange('source', option?.value || 'WEBSITE')}
                      isSearchable={false}
                      placeholder="Select source"
                      menuPlacement="auto"
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="customer-mobile">Mobile number</label>
                    <PhoneInput
                      id="customer-mobile"
                      label="Mobile"
                      value={formState.mobile}
                      onChange={(value) => handleFieldChange('mobile', value)}
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="customer-email">Email address</label>
                    <input
                      id="customer-email"
                      type="email"
                      value={formState.email}
                      onChange={(event) => handleFieldChange('email', event.target.value)}
                      className={inputClass}
                      placeholder="customer@email.com"
                      maxLength={255}
                      autoComplete="email"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="customer-address">Address</label>
                    <textarea
                      id="customer-address"
                      value={formState.address}
                      onChange={(event) => handleFieldChange('address', event.target.value)}
                      className={`${inputClass} min-h-24 resize-y`}
                      placeholder="Street, city, state"
                      maxLength={255}
                      autoComplete="street-address"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Emergency contact</h2>
                  <p className="mt-1 text-sm text-content-subtle">Optional contact details to have on file for a traveller.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="emergency-contact-name">Contact name</label>
                    <input
                      id="emergency-contact-name"
                      value={formState.emergency_contact_name}
                      onChange={(event) => handleFieldChange('emergency_contact_name', event.target.value)}
                      className={inputClass}
                      placeholder="Emergency contact name"
                      maxLength={100}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="emergency-contact-mobile">Contact mobile</label>
                    <PhoneInput
                      id="emergency-contact-mobile"
                      label="Emergency contact mobile"
                      value={formState.emergency_contact_mobile}
                      onChange={(value) => handleFieldChange('emergency_contact_mobile', value)}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Profile image</h2>
                  <p className="mt-1 text-sm text-content-subtle">A clear square photo makes customer records easier to recognise.</p>
                </div>
                <DragDropUpload
                  label="Customer photo"
                  value={formState.profile_pic}
                  onChange={(url) => handleFieldChange('profile_pic', url)}
                  helperText="Recommended: square JPG or PNG image."
                  accept="image/*"
                />
              </section>

              <div className="flex flex-col-reverse gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:justify-end sm:p-5">
                <button
                  type="button"
                  onClick={() => navigate('/customers')}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-content-muted transition hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-inverse shadow-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create customer'}
                </button>
              </div>
            </div>

            <aside className="space-y-4 xl:sticky xl:top-5">
              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <div className="h-20 bg-gradient-to-r from-primary/15 via-primary-soft to-info-soft" />
                <div className="-mt-10 px-5 pb-5">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-surface bg-surface-muted text-primary shadow-sm">
                    {formState.profile_pic ? (
                      <img src={formState.profile_pic} alt={formState.name ? `${formState.name} profile` : 'Customer profile'} className="h-full w-full object-cover" />
                    ) : (
                      <UserRound className="h-9 w-9" />
                    )}
                  </div>
                  <p className="mt-3 break-words text-lg font-bold text-content">{formState.name || 'New customer'}</p>
                  <p className="mt-0.5 text-sm text-content-subtle">{formState.email || 'Customer profile preview'}</p>
                  <div className="mt-4 space-y-3 border-t border-border pt-4 text-sm">
                    <div className="flex items-center gap-2 text-content-muted">
                      <Phone className="h-4 w-4 shrink-0 text-content-subtle" />
                      <span className="truncate">{formState.mobile || 'No mobile added'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-content-muted">
                      <Mail className="h-4 w-4 shrink-0 text-content-subtle" />
                      <span className="truncate">{formState.email || 'No email added'}</span>
                    </div>
                    <div className="flex items-start gap-2 text-content-muted">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-content-subtle" />
                      <span className="line-clamp-2">{formState.address || 'No address added'}</span>
                    </div>
                  </div>
                </div>
              </section>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-primary/30">
                <input
                  type="checkbox"
                  checked={formState.is_active}
                  onChange={(event) => handleFieldChange('is_active', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-content">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Active customer
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-content-subtle">
                    Active records can be used across customer and booking workflows.
                  </span>
                </span>
              </label>

              <div className="rounded-2xl border border-info/20 bg-info-soft/60 p-4">
                <p className="text-sm font-semibold text-content">A few helpful notes</p>
                <p className="mt-1.5 text-xs leading-5 text-content-muted">
                  Only the full name is required. Contact, emergency, and profile image details can be updated later.
                </p>
              </div>
            </aside>
          </div>
        </form>
      )}
    </div>
  );
};

export default CustomerForm;
