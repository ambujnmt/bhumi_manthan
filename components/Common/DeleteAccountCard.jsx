import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Button } from "@heroui/react";
import { FiEye, FiEyeOff, FiTrash2 } from "react-icons/fi";
import Tmodal from "../Tmodal/Tmodal";
import { useUser } from "../../context/UserContext";
import { showToast } from "../../store/toast";
import { deleteMyAccount } from "../../utils/fetchApi";

// Staff accounts are managed by the admin, super admin can't be deleted
const ROLES = ["customer", "seller", "broker"];

/**
 * "Delete Account" card for the profile pages: asks for the password, then logs out.
 */
export default function DeleteAccountCard({ profile, className = "" }) {
  const router = useRouter();
  const { logout } = useUser();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  if (!ROLES.includes(profile?.role)) return null;

  const hasListings = profile.role !== "customer";

  const close = () => {
    if (deleting) return;

    setOpen(false);
    setPassword("");
    setShowPassword(false);
    setError("");
  };

  const handleDelete = async (event) => {
    event.preventDefault();
    if (deleting) return;

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setDeleting(true);
    setError("");

    try {
      const res = await deleteMyAccount(password);

      showToast(res?.message || "Your account has been deleted.");
      logout();
      router.replace("/");
    } catch (err) {
      setError(err?.message || "Unable to delete your account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <section className={`flex flex-col gap-[14px] border border-red-200 bg-white p-[20px] shadow-sm sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="min-w-0">
        <h3 className="mb-0 text-base font-bold text-red-700">Delete Account</h3>
        <p className="mb-0 mt-1 text-sm text-[#62748E]">
          You will be logged out from all devices and won&apos;t be able to login again.
          {hasListings && " Your listings will be removed from the website."}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-600 px-[16px] py-2 text-sm font-semibold text-red-600 transition hover:bg-red-600 hover:text-white"
      >
        <FiTrash2 size={15} /> Delete Account
      </button>

      <Tmodal
        isOpen={open}
        onClose={close}
        noScroll
        title="Delete your account?"
        footer={
          <>
            <Button variant="light" onPress={close} isDisabled={deleting} className="font-medium text-[#62748E] hover:bg-gray-100">
              Cancel
            </Button>
            <Button type="submit" form="delete_account_form" isLoading={deleting} className="bg-red-600 font-semibold text-white hover:bg-red-700">
              {deleting ? "Deleting..." : "Delete Account"}
            </Button>
          </>
        }
      >
        <form id="delete_account_form" onSubmit={handleDelete} noValidate>
          <p className="mb-[14px] text-sm text-[#62748E]">
            You won&apos;t be able to login with this account again.
            {hasListings && " Your properties and other listings will be removed from the website."}
          </p>

          <label htmlFor="delete_account_password" className="mb-1 block text-sm font-medium text-[#001737]">
            Enter your password to confirm
          </label>
          <div className="relative">
            <input
              id="delete_account_password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              autoComplete="current-password"
              disabled={deleting}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "delete_account_error" : undefined}
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-3 pr-[44px] text-sm text-[#001737] outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-[44px] items-center justify-center text-[#62748E]"
            >
              {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
            </button>
          </div>
          {error && <p id="delete_account_error" role="alert" className="mb-0 mt-1 text-xs text-red-600">{error}</p>}

          <p className="mb-0 mt-[10px] text-xs text-[#62748E]">
            Signed up with Google or don&apos;t remember your password?{" "}
            <Link
              href={`/forgotPassword${profile.email ? `?email=${encodeURIComponent(profile.email)}` : ""}`}
              className="font-semibold text-[#E87722]"
            >
              Set a new password
            </Link>{" "}
            first.
          </p>
        </form>
      </Tmodal>
    </section>
  );
}
