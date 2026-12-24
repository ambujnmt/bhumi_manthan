import Head from "next/head";
import Link from "next/link";
import { FiCalendar, FiFileText, FiGrid, FiHome, FiMapPin, FiSearch } from "react-icons/fi";
import Header from "../components/Home/Menu/Header";
import Footer from "../components/Home/Menu/Footer";

const LINKS = [
  { label: "New Projects", href: "/web/project", icon: FiGrid },
  { label: "Events", href: "/web/events", icon: FiCalendar },
  { label: "Blog", href: "/web/blog", icon: FiFileText },
];

const buttonClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold no-underline transition duration-300 hover:-translate-y-0.5 hover:no-underline sm:w-auto";

// Any wrong URL (also a deleted blog / event). Next.js sends it with status 404.
export default function NotFoundPage() {
  return (
    <>
      <Head>
        <title>Page Not Found | Bhumi Manthan</title>
        <meta key="robots" name="robots" content="noindex" />
      </Head>

      <Header />

      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50 to-white px-4 py-14 sm:py-20">
        <div className="relative mx-auto max-w-2xl text-center">
          {/* 4 (map pin) 4 */}
          <div
            aria-hidden="true"
            className="flex items-center justify-center gap-2 text-[110px] font-extrabold leading-none text-[var(--secondary-color)] sm:gap-4 sm:text-[170px]"
          >
            <span>4</span>
            <span className="flex h-[92px] w-[92px] items-center justify-center rounded-full bg-[var(--primary-color)] text-white shadow-xl shadow-orange-500/30 sm:h-[140px] sm:w-[140px]">
              <FiMapPin className="text-[48px] sm:text-[72px]" />
            </span>
            <span>4</span>
          </div>

          <h1 className="mb-0 mt-8 text-2xl font-bold text-[var(--secondary-color)] sm:text-4xl">
            Sorry, we couldn&apos;t find this page
          </h1>

          <p className="mx-auto mb-0 mt-3 max-w-lg text-sm leading-6 text-slate-500 sm:text-base sm:leading-7">
            The link may be wrong, or the page may have been moved or removed. Please check the URL, or continue from
            here.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className={`${buttonClass} bg-[var(--primary-color)] text-white hover:bg-[var(--secondary-color)] hover:text-white`}
            >
              <FiHome className="text-lg" />
              Go to Home
            </Link>

            <Link
              href="/web/property/searchProperties"
              className={`${buttonClass} border border-[var(--secondary-color)] bg-[#fff] text-[var(--secondary-color)] hover:bg-[var(--secondary-color)] hover:text-white`}
            >
              <FiSearch className="text-lg" />
              Search Properties
            </Link>
          </div>

          <nav aria-label="Popular pages" className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            {LINKS.map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 no-underline transition hover:text-[var(--primary-color)] hover:no-underline"
              >
                <Icon className="text-[var(--primary-color)]" />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <Footer />
    </>
  );
}
