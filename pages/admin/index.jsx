import Head from "next/head";
import GuestRoute from "../../components/GuestRoute/GuestRoute";
import Login from "../../components/Forms/Login";

/**
 * /admin: full-page login for admin / staff.
 * Already logged in: GuestRoute sends the user to their own dashboard.
 */
export default function AdminLoginPage() {
  return (
    <>
      <Head>
        <title>Admin Login</title>
        <meta key="robots" name="robots" content="noindex, nofollow" />
      </Head>
      <GuestRoute>
        <Login />
      </GuestRoute>
    </>
  );
}
