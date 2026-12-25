import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, RouteObject } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Index from "./pages/Index";
import RouteCache from "./components/RouteCache";
import ScrollRestoration from "./components/ScrollRestoration";
import MobileBottomNav from "./components/MobileBottomNav";
import ImageShimmer from "@/components/ImageShimmer";
import GlobalPhoneNotificationBridge from "@/components/GlobalPhoneNotificationBridge";

// Lazy-loaded public pages
const Install = lazy(() => import("./pages/Install"));
const Auth = lazy(() => import("./pages/Auth"));
const Pujas = lazy(() => import("./pages/Pujas"));
const PujaDetailPage = lazy(() => import("./pages/PujaDetailPage"));
const NoticeBoard = lazy(() => import("./pages/NoticeBoard"));
const Events = lazy(() => import("./pages/Events"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const GalleryPage = lazy(() => import("./pages/GalleryPage"));
const LiveDarshanPage = lazy(() => import("./pages/LiveDarshanPage"));
const OnlinePujaPage = lazy(() => import("./pages/OnlinePujaPage"));
const PanchangPage = lazy(() => import("./pages/PanchangPage"));
const KundliPage = lazy(() => import("./pages/KundliPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const DarshanTimingsPage = lazy(() => import("./pages/DarshanTimingsPage"));
const DonatePage = lazy(() => import("./pages/DonatePage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const TermsAndConditions = lazy(() => import("./pages/TermsAndConditions"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const SocialPostsPage = lazy(() => import("./pages/SocialPostsPage"));
const TempleServicePage = lazy(() => import("./pages/TempleServicePage"));
const VerifyVolunteerCardPage = lazy(() => import("./pages/VerifyVolunteerCardPage"));


// Lazy-loaded layout + overlays
const StickyNoticeBanner = lazy(() => import("./components/StickyNoticeBanner"));
const PWAInstallBanner = lazy(() => import("./components/PWAInstallBanner"));
const FloatingLanguageButton = lazy(() => import("./components/FloatingLanguageButton"));
const FloatingContactButtons = lazy(() => import("./components/FloatingContactButtons"));
const AartiReminderBanner = lazy(() => import("./components/AartiReminderBanner"));
const CampaignPopupModal = lazy(() => import("./components/campaigns/CampaignPopupModal"));

// Lazy-loaded user pages
const UserLayout = lazy(() => import("./components/layouts/UserLayout"));
const UserDashboardHome = lazy(() => import("./pages/user/UserDashboardHome"));
const UserBookings = lazy(() => import("./pages/user/UserBookings"));
const UserFavorites = lazy(() => import("./pages/user/UserFavorites"));
const UserDonations = lazy(() => import("./pages/user/UserDonations"));
const UserProfile = lazy(() => import("./pages/user/UserProfile"));
const UserNotifications = lazy(() => import("./pages/user/UserNotifications"));

// Lazy-loaded admin pages
const AdminLayout = lazy(() => import("./components/layouts/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminContent = lazy(() => import("./pages/admin/AdminContent"));
const AdminBookings = lazy(() => import("./pages/admin/AdminBookings"));
const AdminSlots = lazy(() => import("./pages/admin/AdminSlots"));
const AdminServices = lazy(() => import("./pages/admin/AdminServices"));
const AdminPujas = lazy(() => import("./pages/admin/AdminPujas"));
const AdminPriests = lazy(() => import("./pages/admin/AdminPriests"));
const AdminDonations = lazy(() => import("./pages/admin/AdminDonations"));
const AdminEvents = lazy(() => import("./pages/admin/AdminEvents"));
const AdminNotices = lazy(() => import("./pages/admin/AdminNotices"));
const AdminCampaigns = lazy(() => import("./pages/admin/AdminCampaigns"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons"));
const AdminGallery = lazy(() => import("./pages/admin/AdminGallery"));
const AdminRescheduleRequests = lazy(() => import("./pages/admin/RescheduleRequests"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminInventory = lazy(() => import("./pages/admin/AdminInventory"));
const AdminProfile = lazy(() => import("./pages/admin/AdminProfile"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminBlogsPage = lazy(() => import("./pages/admin/AdminBlogsPage"));
const AdminKnowledgeHubPage = lazy(() => import("./pages/admin/AdminKnowledgeHubPage"));
const AdminAboutPage = lazy(() => import("./pages/admin/AdminAboutPage"));
const AdminContactPage = lazy(() => import("./pages/admin/AdminContactPage"));
const AdminDarshanSchedule = lazy(() => import("./pages/admin/AdminDarshanSchedule"));
const AdminTestimonials = lazy(() => import("./pages/admin/AdminTestimonials"));
const AdminSocial = lazy(() => import("./pages/admin/AdminSocial"));

// Lazy-loaded blog and knowledge hub pages
const BlogPage = lazy(() => import("./pages/BlogPage"));
const BlogDetailPage = lazy(() => import("./pages/BlogDetailPage"));
const AuthorProfilePage = lazy(() => import("./pages/AuthorProfilePage"));
const KnowledgeHubPage = lazy(() => import("./pages/KnowledgeHubPage"));
const KnowledgeDetailPage = lazy(() => import("./pages/KnowledgeDetailPage"));
const CollectionPage = lazy(() => import("./pages/CollectionPage"));

// Lazy-loaded priest pages
const PriestLayout = lazy(() => import("./components/layouts/PriestLayout"));
const PriestDashboard = lazy(() => import("./pages/priest/PriestDashboard"));
const PriestNotices = lazy(() => import("./pages/priest/PriestNotices"));
const PriestProfile = lazy(() => import("./pages/priest/PriestProfile"));

// Lazy-loaded dealer pages
const DealerLayout = lazy(() => import("./components/layouts/DealerLayout"));
const DealerDashboard = lazy(() => import("./pages/dealer/DealerDashboard"));
const DealerOrders = lazy(() => import("./pages/dealer/DealerOrders"));
const DealerCatalog = lazy(() => import("./pages/dealer/DealerCatalog"));
const DealerProfile = lazy(() => import("./pages/dealer/DealerProfile"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 15 * 60 * 1000, // 15 minutes garbage collection (was cacheTime in v4)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
  </div>
);

const routeDefinitions: RouteObject[] = [
  { path: "/", element: <Index /> },
  { path: "/install", element: <Install /> },
  { path: "/auth", element: <Auth /> },
  { path: "/pujas", element: <Pujas /> },
  { path: "/puja/:slug", element: <PujaDetailPage /> },
  { path: "/pujas/:slug", element: <PujaDetailPage /> },
  { path: "/notice-board", element: <NoticeBoard /> },
  { path: "/events", element: <Events /> },
  { path: "/about", element: <AboutPage /> },
  { path: "/gallery", element: <GalleryPage /> },
  { path: "/live-darshan", element: <LiveDarshanPage /> },
  { path: "/online-puja", element: <OnlinePujaPage /> },
  { path: "/abhishek", element: <OnlinePujaPage /> },
  { path: "/panchang", element: <PanchangPage /> },
  { path: "/kundli", element: <KundliPage /> },
  { path: "/contact", element: <ContactPage /> },
  { path: "/darshan-timings", element: <DarshanTimingsPage /> },
  { path: "/donate", element: <DonatePage /> },
  { path: "/reset-password", element: <ResetPassword /> },
  { path: "/terms-and-conditions", element: <TermsAndConditions /> },
  { path: "/refund-policy", element: <RefundPolicy /> },
  { path: "/privacy-policy", element: <PrivacyPolicy /> },
  { path: "/social", element: <SocialPostsPage /> },
  { path: "/services/prasad-delivery", element: <TempleServicePage serviceType="prasad_delivery" /> },
  { path: "/services/temple-tours", element: <TempleServicePage serviceType="temple_tour" /> },
  { path: "/services/volunteer-registration", element: <TempleServicePage serviceType="volunteer" /> },
  { path: "/verify-volunteer", element: <VerifyVolunteerCardPage /> },
  { path: "/verify-volunteer/:code", element: <VerifyVolunteerCardPage /> },
  { path: "/blogs", element: <BlogPage /> },
  { path: "/blog/:slug", element: <BlogDetailPage /> },
  { path: "/author/:slug", element: <AuthorProfilePage /> },
  { path: "/knowledge", element: <KnowledgeHubPage /> },
  { path: "/knowledge/:slug", element: <KnowledgeDetailPage /> },
  { path: "/knowledge/category/:slug", element: <CollectionPage contentType="knowledge" /> },
  { path: "/knowledge-hub", element: <KnowledgeHubPage /> },
  { path: "/blog/category/:slug", element: <CollectionPage contentType="blog" /> },
  { path: "/blog/tag/:slug", element: <CollectionPage contentType="blog" /> },

  {
    path: "/dashboard",
    element: <UserLayout />,
    children: [
      { index: true, element: <UserDashboardHome /> },
      { path: "bookings", element: <UserBookings /> },
      { path: "favorites", element: <UserFavorites /> },
      { path: "donations", element: <UserDonations /> },
      { path: "notifications", element: <UserNotifications /> },
      { path: "profile", element: <UserProfile /> },
      { path: "pujas", element: <Pujas embedded /> },
      { path: "pujas/:slug", element: <PujaDetailPage embedded /> },
      { path: "services/prasad-delivery", element: <TempleServicePage serviceType="prasad_delivery" embedded /> },
      { path: "services/temple-tours", element: <TempleServicePage serviceType="temple_tour" embedded /> },
      { path: "services/volunteer-registration", element: <TempleServicePage serviceType="volunteer" embedded /> },
      { path: "donate", element: <DonatePage embedded /> },
      { path: "live-darshan", element: <LiveDarshanPage embedded /> },
      { path: "online-puja", element: <OnlinePujaPage embedded /> },
      { path: "panchang", element: <PanchangPage /> },
      { path: "darshan-timings", element: <DarshanTimingsPage embedded /> },
      { path: "events", element: <Events embedded /> },
      { path: "notice-board", element: <NoticeBoard embedded /> },
    ],
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: "content", element: <AdminContent /> },
      { path: "darshan-schedule", element: <AdminDarshanSchedule /> },
      { path: "analytics", element: <AdminAnalytics /> },
      { path: "bookings", element: <AdminBookings /> },
      { path: "slots", element: <AdminSlots /> },
      { path: "services", element: <AdminServices /> },
      { path: "pujas", element: <AdminPujas /> },
      { path: "priests", element: <AdminPriests /> },
      { path: "donations", element: <AdminDonations /> },
      { path: "events", element: <AdminEvents /> },
      { path: "notices", element: <AdminNotices /> },
      { path: "campaigns", element: <AdminCampaigns /> },
      { path: "coupons", element: <AdminCoupons /> },
      { path: "gallery", element: <AdminGallery /> },
      { path: "reschedule-requests", element: <AdminRescheduleRequests /> },
      { path: "blogs", element: <AdminBlogsPage /> },
      { path: "knowledge-hub", element: <AdminKnowledgeHubPage /> },
      { path: "about", element: <AdminAboutPage /> },
      { path: "contact", element: <AdminContactPage /> },
      { path: "testimonials", element: <AdminTestimonials /> },
      { path: "social", element: <AdminSocial /> },
      { path: "users", element: <AdminUsers /> },
      { path: "inventory", element: <AdminInventory /> },
      { path: "settings", element: <AdminSettings /> },
      { path: "profile", element: <AdminProfile /> },
    ],
  },
  {
    path: "/priest",
    element: <PriestLayout />,
    children: [
      { index: true, element: <PriestDashboard /> },
      { path: "schedule", element: <PriestDashboard /> },
      { path: "notifications", element: <UserNotifications /> },
      { path: "notices", element: <PriestNotices /> },
      { path: "darshan-timings", element: <DarshanTimingsPage embedded /> },
      { path: "live-darshan", element: <LiveDarshanPage embedded /> },
      { path: "profile", element: <PriestProfile /> },
    ],
  },
  {
    path: "/dealer",
    element: <DealerLayout />,
    children: [
      { index: true, element: <DealerDashboard /> },
      { path: "orders", element: <DealerOrders /> },
      { path: "catalog", element: <DealerCatalog /> },
      { path: "notifications", element: <UserNotifications /> },
      { path: "profile", element: <DealerProfile /> },
    ],
  },
  { path: "*", element: <NotFound /> },
];

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
  <LanguageProvider>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ScrollRestoration />
          <Suspense fallback={<PageLoader />}>
            <RouteCache routes={routeDefinitions} />
          </Suspense>
          <ImageShimmer />
          <GlobalPhoneNotificationBridge />
          <Suspense fallback={null}>
            <StickyNoticeBanner />
            <FloatingLanguageButton />
            <FloatingContactButtons />
            <PWAInstallBanner />
            <AartiReminderBanner />
            <CampaignPopupModal />
          </Suspense>
          <MobileBottomNav />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  </LanguageProvider>
  </ThemeProvider>
);

export default App;
