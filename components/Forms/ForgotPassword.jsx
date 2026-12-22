
"use client";

import React, { useState, useEffect } from "react";
import { Link, Button } from "@heroui/react";
import { TextField, InputAdornment } from "@mui/material";
import {
  FiMail,
  FiLock,
  FiArrowLeft,
} from "react-icons/fi";
import { useRouter } from "next/router";
import { forgotPassword } from "@/utils/fetchApi";
import { openLoginPopup } from "@/utils/loginPopup";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();

  // Email typed in the login popup comes as ?email=
  useEffect(() => {
    if (!router.isReady) return;
    const fromLogin = typeof router.query.email === "string" ? router.query.email : "";
    if (fromLogin) setEmail(fromLogin);
  }, [router.isReady, router.query.email]);

  const handleForgotPassword = async (e) => {
    e.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setLoading(true);

    try {
      const response = await forgotPassword(trimmedEmail);

      if (response.success) {
        setSuccessMessage(
          response.data?.message || "A password reset link has been sent. Please check your inbox."
        );
      } else {
        setErrorMessage(
          response.data?.message || "Unable to send the reset link. Please try again."
        );
      }
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex h-dvh items-center justify-center overflow-y-auto bg-slate-50 px-4 py-4">

      <div className="relative grid max-h-full w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-200/70 md:grid-cols-2">
        {/* Left panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#001737] p-8 text-white md:flex">

          <Link href="/" className="relative z-10 inline-flex w-fit">
            <img
              src="/assets/img/logo.png"
              alt="Bhumi Manthan"
              className="h-10 max-w-40 object-contain brightness-0 invert"
            />
          </Link>

          <div className="relative z-10 py-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <FiLock sx={{ fontSize: 34 }} />
            </div>

            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-orange-300">
              Account Recovery
            </p>

            <h1 className="max-w-sm text-3xl font-bold leading-tight lg:text-4xl">
              Let&apos;s get you back on track.
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
              Forgot your password? No worries. We&apos;ll help you securely
              regain access to your Bhumi Manthan account.
            </p>
          </div>

          <p className="relative z-10 text-sm text-slate-400">
            Your property journey starts here.
          </p>
        </section>

        {/* Right panel */}
        <section className="flex items-center justify-center p-6 sm:p-8 lg:p-10">
          <div className="w-full max-w-md">
            {/* Mobile logo */}
            <div className="mb-5 flex justify-center md:hidden">
              <Link href="/">
                <img
                  src="/assets/img/logo.png"
                  alt="Bhumi Manthan"
                  className="h-10 max-w-40 object-contain"
                />
              </Link>
            </div>

            <div className="mb-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#E87722]">
                <FiLock sx={{ fontSize: 28 }} />
              </div>

              <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#E87722]">
                Password Recovery
              </p>

              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Forgot password?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Enter the email address associated with your account. We&apos;ll
                send you a secure link to reset your password.
              </p>
            </div>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <TextField
                fullWidth
                required
                label="Email Address"
                type="email"
                variant="outlined"
                size="medium"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSuccessMessage("");
                  setErrorMessage("");
                }}
                placeholder="you@example.com"
                autoComplete="email"
                disabled={loading}
                slotProps={{
                  htmlInput: {
                    maxLength: 255,
                  },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <FiMail 
                          sx={{ color: "#94A3B8", fontSize: 21 }}
                        />
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: "12px",
                    backgroundColor: "#fff",
                  },
                  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                    {
                      borderColor: "#E87722",
                    },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "#E87722",
                  },
                }}
              />

              {successMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
                >
                  {successMessage}
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {errorMessage}
                </div>
              )}

              <Button
                type="submit"
                className="h-12 w-full rounded-xl bg-[#E87722] text-base font-semibold text-white shadow-lg shadow-orange-200/60 transition hover:bg-[#cf671b]"
                isLoading={loading}
                isDisabled={loading}
              >
                {loading ? "Sending reset link..." : "Send Reset Link"}
              </Button>

              <p className="text-center text-xs leading-5 text-slate-500">
                The reset link is valid for 60 minutes.
              </p>
            </form>

            <div className="mt-3 border-t border-slate-100 pt-3 text-center">
              <Link
                href="/?login=1"
                onClick={(event) => {
                  // Login popup opens right here (falls back to the link if not ready)
                  if (openLoginPopup()) event.preventDefault();
                }}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-[#E87722]"
              >
                <FiArrowLeft sx={{ fontSize: 18 }} />
                Back to Login
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
