import React, { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import ProtectedRoute from './component/ProtectedRoute';
import MainLayout from './component/layout/MainLayout';
import PageSkeleton from './component/common/PageSkeleton';
import Login from './pages/Login';

const CHUNK_RELOAD_KEY = 'gantabyaa-admin-chunk-reload';

const isChunkLoadError = (error) => (
  error?.name === 'ChunkLoadError'
  || error?.message?.includes('Loading chunk')
  || error?.message?.includes('Failed to fetch dynamically imported module')
);

const lazyWithRetry = (importPage) => lazy(async () => {
  try {
    const page = await importPage();
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    return page;
  } catch (error) {
    if (isChunkLoadError(error) && sessionStorage.getItem(CHUNK_RELOAD_KEY) !== 'true') {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, 'true');
      window.location.reload();
      return new Promise(() => {});
    }
    throw error;
  }
});

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('Unable to load the requested admin route:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-5">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-content">Unable to load this page</h1>
          <p className="mt-2 text-sm leading-6 text-content-subtle">
            The app files may have changed. Reload to get the latest version.
          </p>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(CHUNK_RELOAD_KEY);
              window.location.reload();
            }}
            className="mt-5 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover transition-colors duration-150 ease-out"
          >
            Reload app
          </button>
        </div>
      </div>
    );
  }
}

// Keep page modules on demand, while the shared app shell is available
// immediately so route changes never replace the whole workspace.
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'));
const Analytics = lazyWithRetry(() => import('./pages/Analytics'));
const Profile = lazyWithRetry(() => import('./pages/Profile'));
const StaffManagement = lazyWithRetry(() => import('./pages/StaffManagement'));
const CustomerManagement = lazyWithRetry(() => import('./pages/CustomerManagement'));
const CustomerForm = lazyWithRetry(() => import('./pages/CustomerForm'));
const CustomerDetails = lazyWithRetry(() => import('./pages/CustomerDetails'));
const DocumentManagement = lazyWithRetry(() => import('./pages/DocumentManagement'));
const TourOffers = lazyWithRetry(() => import('./pages/TourOffers'));
const TourPackages = lazyWithRetry(() => import('./pages/TourPackages'));
const TourPackageForm = lazyWithRetry(() => import('./pages/TourPackageForm'));
const TourVariant = lazyWithRetry(() => import('./pages/TourVariant'));
const TourVariantForm = lazyWithRetry(() => import('./pages/TourVariantForm'));
const TourReviews = lazyWithRetry(() => import('./pages/TourReviews'));
const TourDetails = lazyWithRetry(() => import('./pages/TourDetails'));
const DestinationManagement = lazyWithRetry(() => import('./pages/DestinationManagement'));
const DestinationForm = lazyWithRetry(() => import('./pages/DestinationForm'));
const DestinationDetails = lazyWithRetry(() => import('./pages/DestinationDetails'));
const HotelManagement = lazyWithRetry(() => import('./pages/HotelManagement'));
const VendorManagement = lazyWithRetry(() => import('./pages/VendorManagement'));
const VehicleManagement = lazyWithRetry(() => import('./pages/VehicleManagement'));
const QuotationManagement = lazyWithRetry(() => import('./pages/QuotationManagement'));
const QuotationDetails = lazyWithRetry(() => import('./pages/QuotationDetails'));
const BookingManagement = lazyWithRetry(() => import('./pages/BookingManagementWizard'));
const BookingDetails = lazyWithRetry(() => import('./pages/BookingDetails'));
const BookingCalendar = lazyWithRetry(() => import('./pages/BookingCalendar'));
const EnquiryManagement = lazyWithRetry(() => import('./pages/EnquiryManagement'));
const LeadManagement = lazyWithRetry(() => import('./pages/LeadManagement'));
const Referrals = lazyWithRetry(() => import('./pages/Referrals'));
const PromotionalContacts = lazyWithRetry(() => import('./pages/PromotionalContacts'));
const ReferralsConfiguration = lazyWithRetry(() => import('./pages/ReferralsConfiguration'));
const RulesRegulations = lazyWithRetry(() => import('./pages/RulesRegulations'));
const PointsManagement = lazyWithRetry(() => import('./pages/PointsManagement'));
const FinancialManagement = lazyWithRetry(() => import('./pages/FinancialManagement'));
const BackupManagement = lazyWithRetry(() => import('./pages/BackupManagement'));
const HomePageEditor = lazy(() => import('./pages/HomePageEditor'));
const ServerUnavailable = lazyWithRetry(() => import('./pages/ServerUnavailable'));
const NotFound = lazyWithRetry(() => import('./pages/NotFound'));

const RouteLoading = () => {
  const { pathname } = useLocation();
  return <PageSkeleton pathname={pathname} />;
};

// Fallback placeholder component for other routes
const UnderConstruction = ({ title }) => (
  <div className="p-8 text-center bg-surface border border-border rounded-2xl shadow-sm my-6">
    <h2 className="text-xl font-bold text-content mb-2">{title} Management</h2>
    <p className="text-sm text-content-subtle max-w-md mx-auto">
      This module is being connected with your administrative backend. Check back soon.
    </p>
  </div>
);

function App() {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/server-unavailable" element={<ServerUnavailable />} />

        {/* Authenticated Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/staff-management" element={<StaffManagement />} />
            <Route path="/customers" element={<CustomerManagement />} />
            <Route path="/customers/new" element={<CustomerForm />} />
            <Route path="/customers/:customerId/edit" element={<CustomerForm />} />
            <Route path="/customers/:customerId" element={<CustomerDetails />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/promotional-contacts" element={<PromotionalContacts />} />
            <Route path="/referrals/configuration" element={<ReferralsConfiguration />} />
            <Route path="/rules-regulations" element={<RulesRegulations />} />
            <Route path="/points" element={<PointsManagement />} />
            <Route path="/financial" element={<FinancialManagement />} />
            <Route path="/backups" element={<BackupManagement />} />
            <Route path="/home-page" element={<HomePageEditor />} />
            <Route path="/enquiries/*" element={<EnquiryManagement />} />
            <Route path="/enquiries/:enquiryId/lead" element={<LeadManagement />} />
            <Route path="/leads/:leadId" element={<LeadManagement />} />
            <Route path="/document-management" element={<DocumentManagement />} />
            <Route path="/tour-offers" element={<TourOffers />} />
            <Route path="/destinations" element={<DestinationManagement />} />
            <Route path="/destinations/new" element={<DestinationForm />} />
            <Route path="/destinations/:destinationId" element={<DestinationDetails />} />
            <Route path="/destinations/:destinationId/edit" element={<DestinationForm />} />
            <Route path="/hotels" element={<HotelManagement />} />
            <Route path="/vendors" element={<VendorManagement />} />
            <Route path="/vehicles" element={<VehicleManagement />} />
            <Route path="/quotations" element={<QuotationManagement />} />
            <Route path="/quotations/new" element={<QuotationManagement />} />
            <Route path="/quotations/:quotationId" element={<QuotationDetails />} />
            <Route path="/bookings" element={<BookingManagement />} />
            <Route path="/bookings/new" element={<BookingManagement />} />
            <Route path="/bookings/calendar" element={<BookingCalendar />} />
            <Route path="/bookings/:bookingId" element={<BookingDetails />} />
            <Route path="/tour-packages" element={<TourPackages />} />
            <Route path="/tour-packages/new" element={<TourPackageForm />} />
            <Route path="/tour-packages/:packageId/edit" element={<TourPackageForm />} />
            <Route path="/tour-variants" element={<TourVariant />} />
            <Route path="/tour-variants/new" element={<TourVariantForm />} />
            <Route path="/tour-packages/:packageId/variants/new" element={<TourVariantForm />} />
            <Route path="/tour-packages/:packageId/variants/:variantId/edit" element={<TourVariantForm />} />
            <Route path="/tour-packages/:packageId/variants" element={<TourVariant />} />
            <Route path="/tour-packages/:packageId/reviews" element={<TourReviews />} />
            <Route path="/tour-packages/:packageId/variants/:variantId/details" element={<TourDetails />} />
            <Route path="/users" element={<UnderConstruction title="Users" />} />
            <Route path="/projects" element={<UnderConstruction title="Projects" />} />
            <Route path="/qr-codes" element={<UnderConstruction title="QR Codes" />} />
            <Route path="/tech-provider" element={<UnderConstruction title="Tech Providers" />} />
            <Route path="/subscription-packs" element={<UnderConstruction title="Subscription Packs" />} />
            <Route path="/subscriptions" element={<UnderConstruction title="All Subscriptions" />} />
            <Route path="/custom-pricing" element={<UnderConstruction title="Custom Pricing" />} />
            <Route path="/ai-providers" element={<UnderConstruction title="AI Providers" />} />
            <Route path="/ai-pricing" element={<UnderConstruction title="AI Pricing" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>

        {/* Wildcard Fallback */}
        <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
}

export default App;
