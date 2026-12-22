import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Button } from "@heroui/react";
import { FiMail, FiTrash2 } from "react-icons/fi";
import Tmodal from "../Tmodal/Tmodal";
import { useUser } from "../../context/UserContext";
import { showToast } from "../../store/toast";
import { deleteMyAccount, sendDeleteAccountOtp } from "../../utils/fetchApi";

// Staff accounts are managed by the admin, super admin can't be deleted
const ROLES = ["customer", "seller", "broker"];

// Wait before "Resend OTP" (seconds)
const RESEND_AFTER = 30;

/**
 * "Delete Account" card for the profile pages.
 * Step 1: send a 6 digit OTP to the user's email (works for Google accounts too, no password needed).
 * Step 2: enter the OTP -> account deleted -> logged out.
 */
export default function DeleteAccountCard({ profile, className = "" }) {
  const router = useRouter();
  const { logout } = useUser();
  const [open, setOpen] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);

  // Resend countdown
  useEffect(() => {
    if (resendIn <= 0) return undefined;

    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  if (!ROLES.includes(profile?.role)) return null;

  const hasListings = profile.role !== "customer";
  const busy = sending || deleting;

  const close = () => {
    if (busy) return;

    setOpen(false);
    setOtpSent(false);
    setOtp("");
    setError("");
  };

  const sendOtp = async () => {
    if (busy) return;

    setSending(true);
    setError("");

    try {
      const res = await sendDeleteAccountOtp();

      setOtpSent(true);
      setOtp("");
      setResendIn(RESEND_AFTER);
      showToast(res?.message || "OTP sent to your email.");
    } catch (err) {
      setError(err?.message || "Unable to send OTP. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (event) => {
    event.preventDefault();
    if (busy) return;

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6 digit OTP.");
      return;
    }

    setDeleting(true);
    setError("");

    try {
      const res = await deleteMyAccount({ otp });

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
            <Button variant="light" onPress={close} isDisabled={busy} className="font-medium text-[#62748E] hover:bg-gray-100">
              Cancel
            </Button>
            {otpSent ? (
              <Button type="submit" form="delete_account_form" isLoading={deleting} isDisabled={sending} className="bg-red-600 font-semibold text-white hover:bg-red-700">
                {deleting ? "Deleting..." : "Delete Account"}
              </Button>
            ) : (
              <Button onPress={sendOtp} isLoading={sending} className="bg-red-600 font-semibold text-white hover:bg-red-700">
                {sending ? "Sending..." : "Send OTP"}
              </Button>
            )}
          </>
        }
      >
        <form id="delete_account_form" onSubmit={handleDelete} noValidate>
          <p className="mb-[14px] text-sm text-[#62748E]">
            You won&apos;t be able to login with this account again.
            {hasListings && " Your properties and other listings will be removed from the website."}
          </p>

          {!otpSent ? (
            <div className="flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-sm text-[#9a4a10]">
              <FiMail size={16} className="mt-0.5 shrink-0" />
              <span>
                We&apos;ll send an OTP to <span className="font-semibold">{profile.email || "your email"}</span> to confirm.
              </span>
            </div>
          ) : (
            <div>
              <label htmlFor="delete_account_otp" className="mb-1 block text-sm font-medium text-[#001737]">
                Enter the OTP sent to <span className="font-semibold">{profile.email || "your email"}</span>
              </label>
              <input
                id="delete_account_otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) => {
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                  setError("");
                }}
                disabled={deleting}
                autoFocus
                placeholder="6 digit OTP"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "delete_account_error" : undefined}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-center text-lg font-semibold tracking-[0.4em] text-[#001737] outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />

              <div className="mt-[8px] flex items-center justify-between text-xs text-[#62748E]">
                <span>Valid for 10 minutes. Check spam too.</span>
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={busy || resendIn > 0}
                  className="font-semibold text-[#E87722] disabled:cursor-not-allowed disabled:text-[#62748E]"
                >
                  {sending ? "Sending..." : resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
                </button>
              </div>
            </div>
          )}

          {error && <p id="delete_account_error" role="alert" className="mb-0 mt-2 text-xs text-red-600">{error}</p>}
        </form>
      </Tmodal>
    </section>
  );
}
