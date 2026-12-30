import React, { useCallback, useEffect, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Package2, Pencil, Trash2, Search, RefreshCw, Layers, Filter, X } from 'lucide-react';
import Modal from '../component/common/Modal';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import SelectField from '../component/common/SelectField';
import Pagination from '../component/common/PaginationComponent';
import ActionMenu from '../component/common/ActionMenu';
import { apiCall, handleApiError } from '../utils/apiCall';
import { getPackageVariantsPath } from '../utils/tourNavigation';
import useDebouncedValue from '../hooks/useDebouncedValue';

const TourPackages = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingPackage, setDeletingPackage] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  // pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [destinations, setDestinations] = useState([]);
  const [destLoading, setDestLoading] = useState(false);
  const [selectedDestination, setSelectedDestination] = useState(() => searchParams.get('destination_id') || '');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const loadPackages = useCallback(async (page = currentPage, limit = itemsPerPage, destinationId = selectedDestination, search = debouncedSearch) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({ page: String(page), page_size: String(limit) });
      if (destinationId) {
        queryParams.set('destination_id', destinationId);
      }
      if (search.trim()) queryParams.set('search', search.trim());
      const response = await apiCall(`/api/v1/admin/tour-packages?${queryParams.toString()}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to fetch tour packages');
      }
      const data = Array.isArray(payload?.data) ? payload.data : [];
      setPackages(data);
      if (payload?.pagination) {
        setTotalItems(payload.pagination.total_items ?? data.length);
      } else {
        setTotalItems(data.length);
      }
    } catch (error) {
      handleApiError(error, 'Unable to fetch tour packages');
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, selectedDestination, debouncedSearch]);

  // Load all destinations for the select dropdown (unpaged, large limit)
  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/destinations?page=1&page_size=100', 'GET');
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        const data = Array.isArray(payload?.data) ? payload.data : [];
        setDestinations(data.map((d) => ({
          value: d.id,
          label: d.name,
          is_domestic: d.is_domestic !== false,
        })));
      }
    } catch {
      // silently ignore destination fetch errors
    } finally {
      setDestLoading(false);
    }
  }, []);

  useEffect(() => {
    const nextDestination = searchParams.get('destination_id') || '';
    setSelectedDestination((current) => (current === nextDestination ? current : nextDestination));
  }, [searchParams]);

  useEffect(() => {
    if (debouncedSearch !== searchTerm) return;
    loadPackages(currentPage, itemsPerPage, selectedDestination);
  }, [loadPackages, currentPage, itemsPerPage, selectedDestination, debouncedSearch, searchTerm]);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  const syncSelectedDestination = useCallback((nextValue) => {
    const normalized = nextValue || '';
    setSelectedDestination(normalized);
    const nextParams = new URLSearchParams(searchParams);
    if (!normalized) {
      nextParams.delete('destination_id');
    } else {
      nextParams.set('destination_id', normalized);
    }
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Navigates to the package's variants list. Selecting a package should
  // open the related variant catalog before the user can open any details.
  const goToPackageVariants = (row) => {
    navigate(getPackageVariantsPath(row.id), { state: { package: row } });
  };

  const openCreatePage = () => navigate('/tour-packages/new');
  const openEditPage = (row) => navigate(`/tour-packages/${row.id}/edit`, { state: { package: row } });

  const handleDelete = (row) => {
    setDeleteTarget(row);
    setIsDeleteModalOpen(true);
  };

  const confirmDeletePackage = async () => {
    if (!deleteTarget) return;
    setDeletingPackage(true);
    try {
      const response = await apiCall(`/api/v1/admin/tour-packages/${deleteTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to delete tour package');
      }
      toast.success(result?.message || 'Tour package deleted successfully');
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      await loadPackages(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, 'Unable to delete tour package');
    } finally {
      setDeletingPackage(false);
    }
  };

  const filteredPackages = packages;

  return (
    <div className="space-y-3 pb-6">
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!deletingPackage) {
            setIsDeleteModalOpen(false);
            setDeleteTarget(null);
          }
        }}
        onConfirm={confirmDeletePackage}
        title="Delete tour package"
        itemLabel={deleteTarget?.title || deleteTarget?.tour_code || 'this tour package'}
        message="This will permanently delete the selected tour package from the catalog."
        confirming={deletingPackage}
      />

      <div className="px-2 text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl text-content">Tour Packages</h1>
            <p className="mt-1 text-sm text-content-subtle">Create, update, and manage the main travel packages for your catalog.</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh tour packages"
              title="Refresh tour packages"
              onClick={() => loadPackages(currentPage, itemsPerPage, selectedDestination)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted p-3 text-sm font-medium text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              aria-label="Add package"
              title="Add package"
              onClick={openCreatePage}
              className="page-primary-action"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add package</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="mt-5 px-2">
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 w-full max-w-2xl flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search packages..."
              className="w-full max-w-2xl rounded-xl border border-border bg-surface py-3 pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:px-4 ${selectedDestination ? 'border border-primary bg-primary-soft text-primary' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filter</span>
            {selectedDestination && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">
                1
              </span>
            )}
          </button>

          {(searchTerm || selectedDestination) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                syncSelectedDestination('');
                setCurrentPage(1);
                loadPackages(1, itemsPerPage, '');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-border-strong px-3 py-3 text-xs font-semibold text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <span className="hidden shrink-0 text-sm text-content-subtle sm:block">
            {totalItems} record{totalItems === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Filter Modal */}
      <Modal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Tour Packages"
        icon={Filter}
        size="sm"
        footer={(
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => {
                syncSelectedDestination('');
                setCurrentPage(1);
                loadPackages(1, itemsPerPage, '');
                setIsFilterOpen(false);
              }}
              className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover"
            >
              Apply
            </button>
          </div>
        )}
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Destination</label>
            <SelectField
              options={[{ value: '', label: 'All Destinations' }, ...destinations]}
              value={
                selectedDestination
                  ? destinations.find((d) => d.value === selectedDestination) || { value: selectedDestination, label: 'Selected Destination' }
                  : { value: '', label: 'All Destinations' }
              }
              onChange={(selected) => {
                const newDest = selected?.value || '';
                syncSelectedDestination(newDest);
                setCurrentPage(1);
                loadPackages(1, itemsPerPage, newDest);
              }}
              isSearchable
              isLoading={destLoading}
              placeholder={destLoading ? 'Loading destinations...' : 'Filter by Destination'}
              menuPlacement="auto"
              isClearable={false}
              classNamePrefix="react-select"
            />
          </div>
        </div>
      </Modal>

      <div className="overflow-hidden rounded-xl border border-border bg-surface md:rounded-2xl md:shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-content-subtle">Loading packages...</div>
        ) : filteredPackages.length === 0 ? (
          <div className="p-12 text-center text-sm text-content-subtle">No tour packages found.</div>
        ) : (
          <div className="overflow-x-auto">
            <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold text-content-muted">Package</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Destination</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Type</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                  <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredPackages.map((tour) => (
                  <tr
                    key={tour.id}
                    onClick={() => goToPackageVariants(tour)}
                    title="Click to view tour variants"
                    className="cursor-pointer hover:bg-surface-muted"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary sm:h-10 sm:w-10">
                          <Package2 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="break-words text-xs font-semibold leading-5 text-content sm:text-sm sm:leading-normal">{tour.title}</div>
                          <div className="text-[10px] text-content-subtle sm:text-xs">{tour.tour_code || tour.slug || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-content-muted">{tour.destination || 'N/A'}</td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                        {tour.type || 'DOMESTIC'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className={[
                          'inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold',
                          tour.is_active === false
                            ? 'border border-danger bg-danger-soft text-danger'
                            : 'border border-success bg-success-soft text-success',
                        ].join(' ')}>
                          {tour.is_active === false ? 'Inactive' : 'Active'}
                        </span>
                        {tour.is_featured && (
                          <span className="inline-flex w-fit rounded-full border border-warning bg-warning-soft px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-warning">
                            Featured
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4" onClick={(event) => event.stopPropagation()}>
                      <div className="flex items-center justify-end">
                        <ActionMenu
                          menuId={tour.id}
                          actions={[
                            {
                              label: 'Manage Variants',
                              icon: <Layers className="h-4 w-4 text-primary" />,
                              onClick: () => navigate(getPackageVariantsPath(tour.id)),
                            },
                            {
                              label: 'Edit Package',
                              icon: <Pencil className="h-4 w-4 text-info" />,
                              onClick: () => openEditPage(tour),
                            },
                            {
                              label: 'Delete Package',
                              icon: <Trash2 className="h-4 w-4 text-danger" />,
                              className: 'text-danger hover:text-danger',
                              onClick: () => handleDelete(tour),
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></ManagementTable>
          </div>
        )}

      </div>

      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={itemsPerPage}
        onPageChange={(page) => setCurrentPage(page)}
        onLimitChange={(limit) => {
          setItemsPerPage(limit);
          setCurrentPage(1);
        }}
      />

    </div>
  );
};

export default TourPackages;
