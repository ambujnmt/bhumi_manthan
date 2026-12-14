import Header from "../../../components/Home/Menu/Header";
import Footer from "../../../components/Home/Menu/Footer";
import Profile from "../../../components/Innerpages/profile/profile";
import { customerOnlyDashboardLayout } from "../../../components/User/Dashboard/UserDashboardLayout";
import { useEffect } from "react";
import { useRouter } from "next/router";
import { useUser } from "../../../context/UserContext";
import { loginUrl } from "../../../utils/loginPopup";

export default function ProfilePage() {
    const { user, authLoading } = useUser();
    const router = useRouter();

    // My Profile needs login: a guest gets the login popup (then comes back here),
    // instead of an "Unauthenticated" error from /api/profile
    useEffect(() => {
        if (!authLoading && !user) router.replace(loginUrl(router.asPath));
    }, [authLoading, user, router]);

    if (authLoading || !user) return null;

    // Customers: inside the dashboard layout (getLayout below). Sellers, brokers and admins keep this page as it was.
    if (user?.role === "customer") {
        return <Profile dashboard />;
    }

    return (
        <>
            <Header />
            <Profile />
            <Footer />
        </>
    );
}

// Customers: same dashboard layout as the other dashboard pages, kept mounted (no blink)
ProfilePage.getLayout = customerOnlyDashboardLayout;
