import { HeroUIProvider } from "@heroui/system";
import DefaultLayout from "@/layouts/default";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { LanguageProvider } from "../context/LanguageContext";
import { UserProvider, useUser } from "../context/UserContext";
import { WishlistProvider } from "../context/WishlistContext";
import { CompareProvider } from "../context/CompareContext";
import { GoogleOAuthProvider } from '@react-oauth/google'; // ✅ Import GoogleOAuthProvider
import { RegisteredUserProvider } from "../context/RegisteredUserContext"; // ✅ Import RegisteredUserProvider
import { toRolePath } from "../utils/adminPermissions";
import useScrollRestoration from "../utils/useScrollRestoration";
import '../styles/globals.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import Toast from "../components/Toast";
import NextApp from "next/app";
import MetaTags from "../components/Head/MetaTags";
import { loadPageSeo, pageSeoFor, primePageSeo } from "../utils/pageSeo";
import usePrefetchLinks from "../utils/usePrefetchLinks";
import RouteProgress from "../components/Common/RouteProgress";


const Snackbar = dynamic(() => import('@/components/utils/Snackbar'), { ssr: false });

// Login popup (client only: reads cookies / URL)
const StickyLoginForm = dynamic(() => import('@/components/Innerpages/StickyLoginForm'), { ssr: false });

/**
 * Admin panel URL by logged in role:
 * /admin/... (super admin), /seller/..., /broker/..., /staff/...
 * - HeroUI <Link> navigates straight to the role URL
 * - any other link / redirect to a wrong prefix is replaced with the role URL
 */
function RoleAwareProviders({ children }) {
  const router = useRouter();
  const { user, authLoading } = useUser();

  useEffect(() => {
    if (authLoading || !user || !router.isReady) return;

    const rolePath = toRolePath(user, router.asPath);

    if (rolePath !== router.asPath) {
      router.replace(rolePath);
    }
  }, [authLoading, user, router.isReady, router.asPath]);

  return (
    <HeroUIProvider navigate={(path) => router.push(toRolePath(user, path))}>
      {children}
    </HeroUIProvider>
  );
}

function App({ Component, pageProps, websiteData, pageSeo }) {
  const getLayout = Component.getLayout || ((page) => page);

  const router = useRouter();

  // Page code starts loading on link hover / touch, before the click
  usePrefetchLinks(router);

  primePageSeo(pageSeo);

  // Admin -> SEO -> Page SEO text of this page (home, search, events, pricing ...)
  const seo = pageSeoFor(pageSeo, router.pathname);

  // Back / forward returns to the same scroll position (not the top of the page)
  useScrollRestoration(router);

  // Dashboard panels (admin / seller / broker / user): body class for panel-only CSS
  // (globals.css removes Bootstrap's link underline there)
  useEffect(() => {
    const isPanel = /^\/(admin|seller|broker|staff|user)(\/|$)/.test(router.pathname);
    document.body.classList.toggle("dashboard-panel", isPanel);
  }, [router.pathname]);


  return (
      <LanguageProvider>
        <UserProvider>
          <RegisteredUserProvider>
            <WishlistProvider>
            <CompareProvider>
            <RoleAwareProviders>
              <DefaultLayout websiteData={websiteData}>
                 <Toast />
                 <RouteProgress />
              {seo && <MetaTags title={seo.title} description={seo.description} keywords={seo.keywords} />}
              {getLayout(<Component {...pageProps} />)}
              {/* The only login screen: popup on every page (opens itself on home only) */}
              <StickyLoginForm autoOpen={router.pathname === "/"} />
              </DefaultLayout>
              <Snackbar />
            </RoleAwareProviders>
            </CompareProvider>
            </WishlistProvider>
          </RegisteredUserProvider>
        </UserProvider>
      </LanguageProvider>
  );
}


// Page SEO list for every page (in the first HTML, so crawlers see it). Cached for a minute.
App.getInitialProps = async (appContext) => {
  const [appProps, pageSeo] = await Promise.all([
    NextApp.getInitialProps(appContext),
    loadPageSeo(),
  ]);

  return { ...appProps, pageSeo };
};

export default App;
