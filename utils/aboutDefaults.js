import {
  FiCalendar,
  FiColumns,
  FiHeart,
  FiHome,
  FiMapPin,
  FiPlayCircle,
  FiSearch,
  FiShield,
  FiStar,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";

/**
 * About Us page (/web/about) text.
 * Admin -> Site Settings -> About Us replaces it; this shows until admin saves.
 */

// Feature icons admin can choose (same keys as backend SettingController ABOUT_ICONS)
export const ABOUT_ICONS = {
  shield: { label: "Shield", Icon: FiShield },
  map: { label: "Map pin", Icon: FiMapPin },
  compare: { label: "Compare", Icon: FiColumns },
  video: { label: "Video", Icon: FiPlayCircle },
  calendar: { label: "Calendar", Icon: FiCalendar },
  search: { label: "Search", Icon: FiSearch },
  home: { label: "Home", Icon: FiHome },
  users: { label: "People", Icon: FiUsers },
  star: { label: "Star", Icon: FiStar },
  heart: { label: "Heart", Icon: FiHeart },
  growth: { label: "Growth", Icon: FiTrendingUp },
};

// Photos come from the API (data.images). name -> form field of the admin save API
export const ABOUT_IMAGE_FIELDS = {
  hero: "image",
  story_1: "image_story_1",
  story_2: "image_story_2",
  card_1: "image_card_1",
  card_2: "image_card_2",
  card_3: "image_card_3",
  features: "image_features",
  contact: "image_contact",
};

const aboutDefaults = {
  heading: "One place for everyone in",
  heading_highlight: "property",
  intro: "", // empty = About Text of the footer

  story_title: "Why “Bhumi Manthan”?",
  story_text:
    "**Bhumi** means land. **Manthan** means churning: working through a lot until the best rises to the top.\n\n" +
    "Finding property often feels like that. There are many listings, many calls and many opinions. We bring buyers, sellers, brokers and builders to the same place, with clear details, so reaching the right property takes less effort.",

  cards_title: "Made for both sides of the deal",
  cards: [
    {
      title: "Buyers & tenants",
      text: "Find a home, plot or office that fits your city and your budget.",
      points: ["Search by city, locality, budget and type", "Save favourites and compare them side by side", "Contact the seller or broker directly"],
      link_label: "Search properties",
      link_href: "/web/property/searchProperties",
    },
    {
      title: "Owners & sellers",
      text: "Put your property in front of people who are already looking.",
      points: ["List for sale, rent or lease", "Add photos, video and exact location", "Get every enquiry in one dashboard"],
      link_label: "Post your property",
      link_href: "/signUp",
    },
    {
      title: "Brokers & builders",
      text: "Show your listings, projects and events, and build your reputation.",
      points: ["Your own public profile with reviews", "Promote new projects and property events", "Plans that grow with your listings"],
      link_label: "See pricing plans",
      link_href: "/web/plans",
    },
  ],

  features_title: "What you can do here",
  features: [
    { icon: "shield", title: "Listings are reviewed", text: "Properties added by sellers and brokers go live only after our team approves them." },
    { icon: "map", title: "Near you first", text: "Share your location and see the properties, brokers and events around you." },
    { icon: "compare", title: "Compare with ease", text: "Put properties next to each other: price, area, location and features." },
    { icon: "video", title: "Video tours", text: "Walk through properties and projects on video before you plan a visit." },
    { icon: "calendar", title: "Property events", text: "Expos, project launches, site visits and home loan melas in one calendar." },
    { icon: "search", title: "Search that fits", text: "Homes, plots, shops and offices, filtered down to what you really need." },
  ],

  steps_title: "From search to site visit",
  steps: [
    { title: "Search", text: "Choose a city, a budget and the type of property." },
    { title: "Shortlist", text: "Save and compare the ones you like." },
    { title: "Connect", text: "Send an enquiry or get the seller's number." },
    { title: "Visit & decide", text: "See the property, check the papers, then decide." },
  ],

  contact_title: "Talk to us",
  contact_text: "A question about a listing, your account or a plan? Our team is happy to help.",
};

// Saved text on top of defaults. A saved empty text / list stays empty (admin removed it).
export const mergeAbout = (saved) => {
  const about = { ...aboutDefaults };

  Object.keys(aboutDefaults).forEach((key) => {
    if (saved?.[key] !== undefined && saved[key] !== null) about[key] = saved[key];
  });

  return about;
};

export default aboutDefaults;
