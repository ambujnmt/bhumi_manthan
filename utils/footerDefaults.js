// Default footer content.
// Used by website Footer until admin saves Footer Settings,
// and as the starting values of the admin Footer Settings form.

// Bhumi Manthan Video Tour page (videos from Admin -> YouTuber Videos)
export const VIDEO_TOUR_LINK = { title: "Video Tour", href: "/web/videoTour" };

// Loans & Finance page ("Coming Soon" for now): every link of that footer column opens it
export const LOANS_FINANCE_PATH = "/web/loansFinance";

// About Us page
export const ABOUT_PATH = "/web/about";

const footerDefaults = {
  logo: "/assets/img/footer-logo.png",

  about_text:
    "bhumimanthan.com is India's leading unified real estate platform designed to make finding, buying, renting and growing assets streamlined and trustworthy.",

  social: {
    facebook: "",
    instagram: "",
    linkedin: "",
    twitter: "",
    youtube: "",
  },

  columns: [
    {
      title: "Quick Links",
      links: [
        { title: "About Us", href: ABOUT_PATH },
        { title: "Contact Us", href: "/web/contactUs" },
        { title: "Careers", href: "#" },
        { title: "Blog & Articles", href: "/web/blog" },
        VIDEO_TOUR_LINK,
      ],
    },
    {
      title: "Our Services",
      links: [
        { title: "Buy Properties", href: "/web/property/searchProperties" },
        { title: "Rent Properties", href: "/web/property/searchProperties" },
        { title: "Commercial Spaces", href: "/web/property/searchProperties" },
        { title: "Land & Plots", href: "/web/property/searchProperties" },
        { title: "Builder Directory", href: "#" },
        { title: "Post Property Free", href: "/signUp" },
      ],
    },
    {
      title: "Loans & Finance",
      links: [
        { title: "Home Loans", href: LOANS_FINANCE_PATH },
        { title: "Gold Loans", href: LOANS_FINANCE_PATH },
        { title: "Property Valuation", href: LOANS_FINANCE_PATH },
        { title: "Legal Verification", href: LOANS_FINANCE_PATH },
        { title: "Escrow Services", href: LOANS_FINANCE_PATH },
        { title: "Trusted Partners", href: LOANS_FINANCE_PATH },
      ],
    },
  ],

  contact: {
    address: "123 2nd Floor, Sector 62, Noida, Uttar Pradesh - 201301",
    phone: "+91 98765 43201",
    email: "info@bhumimanthan.com",
    hours: "Mon - Sat : 10AM - 7:00 PM",
  },

  show_cities: true,
  cities_title: "Major Cities in India",

  // {year} is replaced with the current year
  copyright: "Copyright © {year} bhumimanthan.com. All rights reserved.",

  bottom_links: [
    { title: "Privacy Policy", href: "/user/cms/privacyPolicy" },
    { title: "Terms & Conditions", href: "/user/cms/termsAndCondition" },
  ],
};

// Footer saved before the Video Tour page existed: add the link to the first column
const withVideoTour = (columns) => {
  const hasLink = columns.some((column) =>
    (column?.links || []).some((link) => link?.href === VIDEO_TOUR_LINK.href)
  );

  if (hasLink || columns.length === 0) return columns;

  return columns.map((column, index) =>
    index === 0 ? { ...column, links: [...(column.links || []), VIDEO_TOUR_LINK] } : column
  );
};

// "Loans & Finance" column: links without a real page ("#" / empty) open the Loans & Finance
// page. A real link set by admin is kept.
const withLoansFinance = (columns) =>
  columns.map((column) => {
    if (!/loan|finance/i.test(column?.title || "")) return column;

    return {
      ...column,
      links: (column.links || []).map((link) => {
        const href = String(link?.href || "").trim();

        return href === "" || href === "#" || href.startsWith(`${LOANS_FINANCE_PATH}?`)
          ? { ...link, href: LOANS_FINANCE_PATH }
          : link;
      }),
    };
  });

// "About Us" saved before the page existed ("#" / empty) opens the About page.
// A real link set by admin is kept.
const withAbout = (columns) =>
  columns.map((column) => ({
    ...column,
    links: (column?.links || []).map((link) =>
      /^about( us)?$/i.test(String(link?.title || "").trim()) && ["", "#"].includes(String(link?.href || "").trim())
        ? { ...link, href: ABOUT_PATH }
        : link
    ),
  }));

// Contact Us link saved before the page moved to /web/contactUs
const withContactUs = (links) =>
  links.map((link) => (link?.href === "/user/cms/contactUs" ? { ...link, href: "/web/contactUs" } : link));

// Saved settings on top of defaults (missing keys -> default)
export const mergeFooter = (saved) => {
  if (!saved) return { ...footerDefaults, columns: withLoansFinance(footerDefaults.columns) };

  return {
    ...footerDefaults,
    ...saved,
    logo: saved.logo || footerDefaults.logo,
    social: { ...footerDefaults.social, ...(saved.social || {}) },
    contact: { ...footerDefaults.contact, ...(saved.contact || {}) },
    columns: withLoansFinance(
      Array.isArray(saved.columns)
        ? withAbout(withVideoTour(saved.columns)).map((column) => ({ ...column, links: withContactUs(column.links) }))
        : footerDefaults.columns
    ),
    bottom_links: Array.isArray(saved.bottom_links) ? withContactUs(saved.bottom_links) : footerDefaults.bottom_links,
  };
};

export default footerDefaults;
