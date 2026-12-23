'use client'

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Button, Link } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/router';
import { MdOutlineLogout, MdOutlineMonitor } from "react-icons/md";
import { HiMenu } from "react-icons/hi";
import { FaAddressBook, FaBuilding, FaChartLine, FaBullhorn, FaCity, FaClipboardCheck, FaClipboardList, FaCog, FaCrown, FaEnvelope, FaImages, FaLayerGroup, FaMapMarkedAlt, FaMoneyBillWave, FaNewspaper, FaRegCalendarCheck, FaSearch, FaStar, FaTag, FaUser, FaUserShield, FaUserTie, FaYoutube } from 'react-icons/fa';
import { RxDotFilled } from "react-icons/rx";
import { BsChatDotsFill } from "react-icons/bs";
import { FiMail, FiSend } from "react-icons/fi";
import { useUser } from "../../../../context/UserContext";
import { hasAdminAccess, hasPermission, PANEL_URL_PREFIX } from "../../../../utils/adminPermissions";
import { subscribeChatUnread } from "../../../../utils/firebaseChat";
import useApprovalCounts from "../../../../utils/approvalCounts";
import Tmodal from "../../../Tmodal/Tmodal";
import UserAvatar from "../../../Common/UserAvatar";

// Menu scroll position: every admin page mounts its own SideMenu,
// so keep it between pages (menu does not jump back to top on click)
let savedMenuScroll = 0;
// Last unread chat count: a new page's sidebar starts from it, not 0 (no blink)
let savedChatUnread = 0;

/**
 * One sidebar section (Main, Properties & Projects, Users ...).
 * Menu items the user may not open render false -> React.Children.toArray drops them;
 * nothing left -> no heading either (staff never sees an empty section).
 * Collapsed sidebar: a thin divider instead of the heading (name on hover).
 */
function SidebarGroup({ label, isCollapsed, children }) {
  const items = React.Children.toArray(children);

  if (items.length === 0) return null;

  return (
    <div role="group" aria-label={label}>
      {isCollapsed ? (
        <div className="mx-auto my-1.5 h-px w-8 bg-gray-200" title={label} aria-hidden="true" />
      ) : (
        <p className="mb-1 mt-3 px-2.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#9AA4B5] first:mt-0">
          {label}
        </p>
      )}
      {items}
    </div>
  );
}

export default function SideMenu({
  isCollapsed,
  toggleCollapse,
  toggleMenu
}) {
  const [hoveredMenu, setHoveredMenu] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0 });

  const categoryRef = useRef(null);
  const productRef = useRef(null);
  const userRef = useRef(null);
  const cmsRef = useRef(null);
  const homePageRef = useRef(null);
  const formRef = useRef(null);
  const hoverTimeoutRef = useRef(null);
  const menuScrollRef = useRef(null);

  // Before the browser paints: menu does not show at the top first and then jump
  useLayoutEffect(() => {
    if (menuScrollRef.current) menuScrollRef.current.scrollTop = savedMenuScroll;
  }, []);

  // /seller/..., /broker/..., /staff/... are the same /admin pages (role URL)
  const pathname = (usePathname() || '').replace(PANEL_URL_PREFIX, '/admin');
  const [openTab, setOpenTab] = useState('');

  // Logged in admin (bottom profile + logout)
  const router = useRouter();
  const { user, logout } = useUser();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const userName = user?.name || 'Super Admin';
  const profileHref = `/admin/profile/${user?.id ?? ''}`;

  // Menu items by role permissions (super admin sees everything)
  const isSuperAdmin = user?.role === 'super_admin';
  const can = (permission) => hasPermission(user, permission);

  const handleLogout = () => {
    logout();
    setLogoutOpen(false);
    router.replace('/');
  };

  // Fresh role / permissions: UserContext refreshes the user from /profile
  // and PrivateRoute moves the user to the right dashboard.

  // Unread chat messages (Messages box + Chat menu badge)
  const canChat = can("chat.view");
  const [chatUnread, setChatUnread] = useState(savedChatUnread);

  useEffect(() => {
    if (!canChat) return;

    // Live from Firestore
    return subscribeChatUnread((count) => {
      savedChatUnread = count;
      setChatUnread(count);
    });
  }, [canChat]);

  // Messages box shows only unread chat messages
  const unreadTotal = canChat ? chatUnread : 0;

  // Pending approval counts (Property Requests / Project Requests badges)
  const canSeeRequests = can('plans.view') || can('appointments.view') || can('leads.view') || can('contact_messages.view') || can('property_requests.view') || can('project_requests.view') || can('event_requests.view') || can('blog_requests.view') || can('reviews.view') || can('event_enquiries.view') || can('featured_agents.view');
  // Shared across pages + sessionStorage: badge keeps its number on page change / reload (no blink)
  const approvalCounts = useApprovalCounts(canSeeRequests);

  // Count pill next to a menu label (dot when the sidebar is collapsed)
  const renderCountBadge = (count) => {
    if (!count) return null;

    return isCollapsed ? (
      <span className="absolute right-2 top-1 h-2.5 w-2.5 rounded-full bg-[#E87722] ring-2 ring-white" />
    ) : (
      <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E87722] px-1.5 text-[10px] font-bold text-white">
        {count > 99 ? '99+' : count}
      </span>
    );
  };

  /*
  |--------------------------------------------------------------------------
  | Automatically open active tab based on URL
  |--------------------------------------------------------------------------
  */
  useEffect(() => {
    if (pathname?.startsWith('/dashboard/category')) {
      setOpenTab('category');
    } else if (pathname?.startsWith('/dashboard/user')) {
      setOpenTab('user');
    } else if (pathname?.startsWith('/dashboard/product')) {
      setOpenTab('product');
    } else if (pathname?.startsWith('/dashboard/cms')) {
      setOpenTab('cms');
    } else if (pathname?.startsWith('/dashboard/homePage')) {
      setOpenTab('cms');
    } else if (pathname?.startsWith('/dashboard/inventory')) {
      setOpenTab('inventory');
    } else if (pathname?.startsWith('/dashboard/suppliers')) {
      setOpenTab('suppliers');
    } else {
      setOpenTab('');
    }
  }, [pathname]);

  /*
  |--------------------------------------------------------------------------
  | Hover handlers for collapsed sidebar
  |--------------------------------------------------------------------------
  */
  const handleMouseEnter = (menu, ref) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }

    if (isCollapsed && ref.current) {
      const rect = ref.current.getBoundingClientRect();

      const dropdownHeight = 400;
      const viewportHeight = window.innerHeight;

      let top = rect.top + window.scrollY;

      if (rect.top + dropdownHeight > viewportHeight) {
        top = viewportHeight - dropdownHeight - 20;
      }

      setDropdownPosition({ top });
      setHoveredMenu(menu);
    }
  };

  const handleMouseLeave = () => {
    if (isCollapsed) {
      hoverTimeoutRef.current = setTimeout(() => {
        setHoveredMenu('');
      }, 300);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Active route helper
  |--------------------------------------------------------------------------
  */
  const isActive = (href) => {
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  /*
  |--------------------------------------------------------------------------
  | Active menu by section (list / create / update / detail pages)
  |--------------------------------------------------------------------------
  */
  const isDashboardActive = pathname === '/admin' || isActive('/admin/dashboard');
  // User Management page has 2 tabs -> 2 menu items (?tab=team = seller / broker / staff)
  const isTeamActive = isActive('/admin/user') && router.query?.tab === 'team';
  const isUserActive = isActive('/admin/user') && !isTeamActive;
  const isPropertyActive = isActive('/admin/propertyManagement');
  const isPropertyCategoryActive = isActive('/admin/propertyCategory');
  const isPropertyRequestActive = isActive('/admin/propertyRequest');
  const isProjectRequestActive = isActive('/admin/projectRequest');
  const isReviewActive = isActive('/admin/review');
  // '/admin/lead' must not also match '/admin/leadRevenue'
  const isLeadActive = pathname === '/admin/lead' || pathname?.startsWith('/admin/lead/');
  // const isLeadRevenueActive = isActive('/admin/leadRevenue');
  const isProjectActive = isActive('/admin/project');
  const isBlogActive = isActive('/admin/blog');
  const isBlogRequestActive = isActive('/admin/blogRequest');
  const isLocationActive = isActive('/admin/location');
  const isSettingsActive = isActive('/admin/settings');
  const isBannerActive = isActive('/admin/banner');
  const isYoutuberVideoActive = isActive('/admin/youtuberVideo');
  const isAdsActive = isActive('/admin/ads');
  const isContactActive = isActive('/admin/contact');
  const isAppointmentActive = isActive('/admin/appointment');
  const isSubscriberActive = isActive('/admin/subscriber');
  const isBroadcastActive = isActive('/admin/broadcast');
  const isChatActive = isActive('/admin/chat');
  const isRoleActive = isActive('/admin/role');
  const isEventActive = isActive('/admin/event');
  const isEventRequestActive = isActive('/admin/eventRequest');
  const isEventEnquiryActive = isActive('/admin/eventEnquiry');
  const isPlanActive = isActive('/admin/plan');
  const isPlanOrderActive = isActive('/admin/planOrder');
  const isFeaturedAgentActive = isActive('/admin/featuredAgent');
  const isFeaturedRequestActive = isActive('/admin/featuredRequest');
  const isGetFeaturedActive = isActive('/admin/getFeatured');
  // Seller / broker: ask admin to be featured on the home section
  const isSellerOrBroker = ['seller', 'broker'].includes(user?.role);
  /*
  |--------------------------------------------------------------------------
  | Dropdown Links
  |--------------------------------------------------------------------------
  */
  const renderDropdownLinks = (links) => (
    <div className="space-y-1">

      {links.map(({ href, label }, idx) => {
        const active = isActive(href);

        return (
          <Link
            key={idx}
            href={href}
            onClick={toggleMenu}
            className={`
              group flex items-center gap-2.5
              rounded-lg px-3 py-2
              text-[12px] font-medium
              transition-all duration-200
              ${active
                ? 'bg-orange-50 text-[#E87722]'
                : 'text-[#62748E] hover:bg-orange-50 hover:text-[#E87722]'
              }
            `}
          >
            <RxDotFilled
              className={`
                flex-shrink-0
                ${active
                  ? 'text-[#E87722]'
                  : 'text-gray-300 group-hover:text-[#E87722]'
                }
              `}
            />

            <span>
              {label}
            </span>
          </Link>
        );
      })}

    </div>
  );

  /*
  |--------------------------------------------------------------------------
  | Sidebar
  |--------------------------------------------------------------------------
  */
  return (
    <div
      className={`
        fixed
        top-0
        left-0
        bottom-0
        z-40
        flex
        h-screen
        flex-col
        overflow-visible
        bg-white
        border-r
        border-gray-100
        shadow-[2px_0_12px_rgba(0,0,0,0.03)]
        transition-all
        duration-300
        ease-in-out
        ${isCollapsed ? 'w-20' : 'w-64'}
      `}
    >

      {/* ================================================================
          HEADER
      ================================================================ */}
      <div
        className={`
          flex
          h-[66px]
          flex-shrink-0
          items-center
          border-b
          border-white/10
          bg-[#001737]
          px-4
          transition-all
          duration-300
          ${isCollapsed ? 'justify-center' : 'justify-between'}
        `}
      >

        {!isCollapsed && (
          <Link
            href="/"
            className="flex items-center justify-center"
          >
            <img
              src="/assets/img/footer-logo.png"
              alt="Logo"
              className="h-10 w-auto max-w-[155px] object-contain"
            />
          </Link>
        )}

        <button
          type="button"
          onClick={toggleCollapse}
          aria-label="Toggle sidebar"
          className="
            flex
            h-9
            w-9
            items-center
            justify-center
            rounded-lg
            text-white
            transition-all
            duration-200
            hover:bg-white/10
            active:scale-95
          "
        >
          <HiMenu className="h-5 w-5" />
        </button>
      </div>

      {/* ================================================================
          MESSAGES BOX (fixed, does not scroll with menu)
      ================================================================ */}
      {canChat && (
        <div className="flex-shrink-0 px-3 pt-3">
          {isCollapsed ? (
            <div
              title="Messages"
              className="relative flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#001737] to-[#283A86] text-white"
            >
              <BsChatDotsFill className="h-[18px] w-[18px]" />
              {unreadTotal > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E87722] px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadTotal > 99 ? '99+' : unreadTotal}
                </span>
              )}
            </div>
          ) : (
            <div className="group relative overflow-hidden rounded-xl bg-gradient-to-br from-[#001737] via-[#14275e] to-[#283A86] px-3 py-2 shadow-[0_6px_18px_rgba(0,23,55,0.25)] ring-1 ring-white/10">
              {/* Decorative dots + glows */}
              <span
                className="pointer-events-none absolute inset-0 opacity-[0.07]"
                style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '12px 12px' }}
              />
              <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#E87722]/35 blur-2xl transition-opacity duration-500 group-hover:opacity-80" />
              <span className="pointer-events-none absolute -bottom-10 -left-6 h-20 w-20 rounded-full bg-sky-400/20 blur-2xl" />

              <div className="relative flex items-center gap-2.5">
                {/* Icon */}
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff9a4d] to-[#E87722] text-white shadow-[0_4px_10px_rgba(232,119,34,0.45)]">
                  <BsChatDotsFill className="h-3.5 w-3.5" />
                  {unreadTotal > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-70" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-[#E87722] bg-white" />
                    </span>
                  )}
                </span>

                {/* Title */}
                <div className="min-w-0 flex-1">
                  <p className="mb-0 text-[13px] font-bold leading-none tracking-wide text-white">Messages</p>
                </div>

                {/* Count */}
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2 py-1 ring-1 ring-white/15 backdrop-blur-sm">
                  <span className={`text-[14px] font-extrabold leading-none ${unreadTotal > 0 ? 'text-[#ffb27a]' : 'text-white/80'}`}>
                    {unreadTotal > 99 ? '99+' : unreadTotal}
                  </span>
                  <span className="text-[9px] font-semibold uppercase leading-none tracking-wider text-white/60">new</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
    MENU
================================================================ */}
      <div
        ref={menuScrollRef}
        onScroll={(e) => { savedMenuScroll = e.currentTarget.scrollTop; }}
        className="
    flex-1
    overflow-y-auto
    overflow-x-visible
    [scrollbar-width:none]
    [&::-webkit-scrollbar]:hidden
  "
      >
        <div className="relative p-3">

          {/* ============================================================
        MAIN
    ============================================================ */}
          <SidebarGroup label="Main" isCollapsed={isCollapsed}>
          {/* ============================================================
        DASHBOARD
    ============================================================ */}
          {can('dashboard.view') && (
            <Link
              href="/admin/dashboard"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isDashboardActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <MdOutlineMonitor
                  className={`
            h-5
            w-5
            flex-shrink-0
            transition-colors
            duration-200
            ${isDashboardActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Business Overview
                  </span>
                )}
              </div>

              {!isCollapsed && isDashboardActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* Chat with customers (role permission: chat.view) */}
          {canChat && (
            <Link
              href="/admin/chat"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isChatActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          relative
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <BsChatDotsFill
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isChatActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {isCollapsed && chatUnread > 0 && (
                  <span className="absolute -right-2 -top-2 h-2.5 w-2.5 rounded-full bg-[#E87722]" />
                )}

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Chat
                  </span>
                )}
              </div>

              {!isCollapsed && chatUnread > 0 ? (
                <span className="rounded-full bg-[#E87722] px-2 py-0.5 text-[11px] font-bold text-white">
                  {chatUnread > 99 ? '99+' : chatUnread}
                </span>
              ) : (
                !isCollapsed && isChatActive && (
                  <span className="h-5 w-1 rounded-full bg-[#E87722]" />
                )
              )}
            </Link>
          )}

          {/* Appointments (role permission: appointments.view; seller / broker see only their own) */}
          {can("appointments.view") && (
            <Link
              href="/admin/appointment/appointmentList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isAppointmentActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaRegCalendarCheck
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isAppointmentActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Appointments
                  </span>
                )}
              </div>

              {/* pending appointments */}
              {renderCountBadge(approvalCounts.appointments)}

              {!isCollapsed && isAppointmentActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

          {/* ============================================================
        PROPERTIES & PROJECTS
    ============================================================ */}
          <SidebarGroup label="Properties & Projects" isCollapsed={isCollapsed}>
          {/* property */}
          {can('properties.view') && (
            <Link
              href="/admin/propertyManagement/propertyList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isPropertyActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaBuilding
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isPropertyActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Properties
                  </span>
                )}
              </div>

              {!isCollapsed && isPropertyActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* properties request (seller / broker properties waiting for approval) */}
          {can('property_requests.view') && (
            <Link
              href="/admin/propertyRequest/requestList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isPropertyRequestActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaClipboardCheck
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isPropertyRequestActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Property Requests
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.property_requests)}

              {!isCollapsed && isPropertyRequestActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* project */}
          {can('projects.view') && (
            <Link
              href="/admin/project/projectList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isProjectActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaCity
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isProjectActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Projects
                  </span>
                )}
              </div>

              {!isCollapsed && isProjectActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* project requests (seller / broker projects waiting for approval) */}
          {can('project_requests.view') && (
            <Link
              href="/admin/projectRequest/requestList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isProjectRequestActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaClipboardList
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isProjectRequestActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Project Requests
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.project_requests)}

              {!isCollapsed && isProjectRequestActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

          {/* ============================================================
        LEADS & SALES
    ============================================================ */}
          <SidebarGroup label="Leads & Sales" isCollapsed={isCollapsed}>
          {/* leads (Get Number + property / project enquiries) */}
          {can('leads.view') && (
            <Link
              href="/admin/lead/leadList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isLeadActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaAddressBook
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isLeadActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Leads
                  </span>
                )}
              </div>

              {/* leads with status "new" */}
              {renderCountBadge(approvalCounts.leads)}

              {!isCollapsed && isLeadActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* lead revenue (lead sales: daily / monthly / yearly) - admin & staff only */}
          {/* {can('lead_sales.view') && !['seller', 'broker'].includes(user?.role) && (
            <Link
              href="/admin/leadRevenue/revenue"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isLeadRevenueActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaChartLine
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isLeadRevenueActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Lead Revenue
                  </span>
                )}
              </div>

              {!isCollapsed && isLeadRevenueActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )} */}

{/* Plan */}

{can('plans.view') && (
  <Link
    href="/admin/plan/listing"
    onClick={toggleMenu}
    className={`
      group
      relative
      mb-0.5
      flex
      w-full
      cursor-pointer
      items-center
      rounded-lg
      px-2.5
      py-2
      transition-all
      duration-200
      ${isPlanActive
        ? 'bg-orange-50 text-[#E87722]'
        : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
      }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
  >
    <div
      className={`
        flex
        items-center
        ${isCollapsed ? 'justify-center' : 'gap-3'}
      `}
    >
      <FaClipboardList
        className={`
          h-[18px]
          w-[18px]
          flex-shrink-0
          transition-colors
          duration-200
          ${isPlanActive
            ? 'text-[#E87722]'
            : 'text-[#62748E] group-hover:text-[#E87722]'
          }
        `}
      />

      {!isCollapsed && (
        <span className="text-[13px] font-semibold">
          Plan
        </span>
      )}
    </div>

    {!isCollapsed && isPlanActive && (
      <span className="h-5 w-1 rounded-full bg-[#E87722]" />
    )}
  </Link>
)}

{/* Plan orders (cash / offline payments) + cash flow */}
{can('plans.view') && (
  <Link
    href="/admin/planOrder/orderList"
    onClick={toggleMenu}
    title={isCollapsed ? 'Plan Orders' : undefined}
    className={`
      group relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 transition-all duration-200
      ${isPlanOrderActive
        ? 'bg-orange-50 text-[#E87722]'
        : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
      }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
  >
    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
      <FaMoneyBillWave
        className={`
          h-[18px] w-[18px] flex-shrink-0 transition-colors duration-200
          ${isPlanOrderActive ? 'text-[#E87722]' : 'text-[#62748E] group-hover:text-[#E87722]'}
        `}
      />

      {!isCollapsed && (
        <span className="text-[13px] font-semibold">
          Plan Orders
        </span>
      )}
    </div>

    {/* pending orders */}
    {renderCountBadge(approvalCounts.plan_orders)}

    {!isCollapsed && isPlanOrderActive && (
      <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
    )}
  </Link>
)}

{/* Featured sellers / brokers on home "Top Rated Sellers & Brokers" (paid slots) */}
{can('featured_agents.view') && (
  <Link
    href="/admin/featuredAgent/listing"
    onClick={toggleMenu}
    title={isCollapsed ? 'Featured Sellers & Brokers' : undefined}
    className={`
      group relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 transition-all duration-200
      ${isFeaturedAgentActive
        ? 'bg-orange-50 text-[#E87722]'
        : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
      }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
  >
    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
      <FaCrown
        className={`
          h-[18px] w-[18px] flex-shrink-0 transition-colors duration-200
          ${isFeaturedAgentActive ? 'text-[#E87722]' : 'text-[#62748E] group-hover:text-[#E87722]'}
        `}
      />

      {!isCollapsed && (
        <span className="text-[13px] font-semibold">
          Featured Sellers
        </span>
      )}
    </div>

    {!isCollapsed && isFeaturedAgentActive && (
      <span className="h-5 w-1 rounded-full bg-[#E87722]" />
    )}
  </Link>
)}

{/* Featured requests: sellers / brokers asking to be featured (admin approves / rejects) */}
{can('featured_agents.view') && (
  <Link
    href="/admin/featuredRequest/requestList"
    onClick={toggleMenu}
    title={isCollapsed ? 'Featured Requests' : undefined}
    className={`
      group relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 transition-all duration-200
      ${isFeaturedRequestActive
        ? 'bg-orange-50 text-[#E87722]'
        : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
      }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
  >
    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
      <FaClipboardCheck
        className={`
          h-[18px] w-[18px] flex-shrink-0 transition-colors duration-200
          ${isFeaturedRequestActive ? 'text-[#E87722]' : 'text-[#62748E] group-hover:text-[#E87722]'}
        `}
      />

      {!isCollapsed && (
        <span className="text-[13px] font-semibold">
          Featured Requests
        </span>
      )}
    </div>

    {renderCountBadge(approvalCounts.featured_requests)}

    {!isCollapsed && isFeaturedRequestActive && (
      <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
    )}
  </Link>
)}

{/* Seller / broker: request to be featured on the home section */}
{isSellerOrBroker && hasAdminAccess(user) && (
  <Link
    href="/admin/getFeatured"
    onClick={toggleMenu}
    title={isCollapsed ? 'Get Featured' : undefined}
    className={`
      group relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 transition-all duration-200
      ${isGetFeaturedActive
        ? 'bg-orange-50 text-[#E87722]'
        : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
      }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
  >
    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
      <FaCrown
        className={`
          h-[18px] w-[18px] flex-shrink-0 transition-colors duration-200
          ${isGetFeaturedActive ? 'text-[#E87722]' : 'text-[#62748E] group-hover:text-[#E87722]'}
        `}
      />

      {!isCollapsed && (
        <span className="text-[13px] font-semibold">
          Get Featured
        </span>
      )}
    </div>

    {!isCollapsed && isGetFeaturedActive && (
      <span className="h-5 w-1 rounded-full bg-[#E87722]" />
    )}
  </Link>
)}
          </SidebarGroup>

          {/* ============================================================
        USERS
    ============================================================ */}
          <SidebarGroup label="Users" isCollapsed={isCollapsed}>
          {/* ============================================================
        USER MANAGEMENT
    ============================================================ */}
          {can('users.view') && [
            {
              key: 'customers',
              href: '/admin/user/userManagement',
              label: 'Customers',
              Icon: FaUser,
              active: isUserActive,
            },
            {
              key: 'team',
              href: '/admin/user/userManagement?tab=team',
              label: 'Seller / Broker / Staff',
              Icon: FaUserTie,
              active: isTeamActive,
            },
          ].map(({ key, href, label, Icon, active: isUserActive }) => (
            <Link
              key={key}
              href={href}
              onClick={toggleMenu}
              title={isCollapsed ? label : undefined}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isUserActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <Icon
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isUserActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    {label}
                  </span>
                )}
              </div>

              {!isCollapsed && isUserActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          ))}

          {/* reviews (buyer ratings waiting for approval) */}
          {can('reviews.view') && (
            <Link
              href="/admin/review/reviewList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isReviewActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaStar
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isReviewActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Review Requests
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.review_requests)}

              {!isCollapsed && isReviewActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* Roles & Permissions (super admin only) */}
          {isSuperAdmin && (
            <Link
              href="/admin/role/roleList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isRoleActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaUserShield
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isRoleActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Roles & Permissions
                  </span>
                )}
              </div>

              {!isCollapsed && isRoleActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

          {/* ============================================================
        WEBSITE CONTENT
    ============================================================ */}
          <SidebarGroup label="Website Content" isCollapsed={isCollapsed}>
          {/* banner */}
          {can('banners.view') && (
            <Link
              href="/admin/banner/bannerList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isBannerActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaImages
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isBannerActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Banner Management
                  </span>
                )}
              </div>

              {!isCollapsed && isBannerActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* ads (website ads on any page) */}
          {can('ads.view') && (
            <Link
              href="/admin/ads/adList"
              onClick={toggleMenu}
              aria-label={isCollapsed ? 'Ads' : undefined}
              title={isCollapsed ? 'Ads' : undefined}
              className={`group relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 transition-all duration-200 ${
                isAdsActive ? 'bg-orange-50 text-[#E87722]' : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
              } ${isCollapsed ? 'justify-center' : 'justify-between'}`}
            >
              <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                <FaBullhorn
                  className={`h-[18px] w-[18px] flex-shrink-0 transition-colors duration-200 ${
                    isAdsActive ? 'text-[#E87722]' : 'text-[#62748E] group-hover:text-[#E87722]'
                  }`}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Ads
                  </span>
                )}
              </div>

              {!isCollapsed && isAdsActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* Events */}
          {can('events.view') && (
            <Link
              href="/admin/event/listing"
              onClick={toggleMenu}
              className={`
      group
      relative
      mb-0.5
      flex
      w-full
      cursor-pointer
      items-center
      rounded-lg
      px-2.5
      py-2
      transition-all
      duration-200
      ${isEventActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
            >
              <div
                className={`
        flex
        items-center
        ${isCollapsed ? 'justify-center' : 'gap-3'}
      `}
              >
                <FaCity
                  className={`
          h-[18px]
          w-[18px]
          flex-shrink-0
          transition-colors
          duration-200
          ${isEventActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
        `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Events
                  </span>
                )}
              </div>

              {!isCollapsed && isEventActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* event requests (seller / broker events waiting for approval) */}
          {can('event_requests.view') && (
            <Link
              href="/admin/eventRequest/requestList"
              onClick={toggleMenu}
              className={`
      group
      relative
      mb-0.5
      flex
      w-full
      cursor-pointer
      items-center
      rounded-lg
      px-2.5
      py-2
      transition-all
      duration-200
      ${isEventRequestActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
            >
              <div
                className={`
        flex
        items-center
        ${isCollapsed ? 'justify-center' : 'gap-3'}
      `}
              >
                <FaRegCalendarCheck
                  className={`
          h-[18px]
          w-[18px]
          flex-shrink-0
          transition-colors
          duration-200
          ${isEventRequestActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
        `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Event Requests
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.event_requests)}

              {!isCollapsed && isEventRequestActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* event enquiries (registrations from event pages) */}
          {can('event_enquiries.view') && (
            <Link
              href="/admin/eventEnquiry/enquiryList"
              onClick={toggleMenu}
              className={`
      group
      relative
      mb-0.5
      flex
      w-full
      cursor-pointer
      items-center
      rounded-lg
      px-2.5
      py-2
      transition-all
      duration-200
      ${isEventEnquiryActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
      ${isCollapsed ? 'justify-center' : 'justify-between'}
    `}
            >
              <div
                className={`
        flex
        items-center
        ${isCollapsed ? 'justify-center' : 'gap-3'}
      `}
              >
                <FaAddressBook
                  className={`
          h-[18px]
          w-[18px]
          flex-shrink-0
          transition-colors
          duration-200
          ${isEventEnquiryActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
        `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Event Enquiries
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.event_enquiries)}

              {!isCollapsed && isEventEnquiryActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* blog */}
          {can('blogs.view') && (
            <Link
              href="/admin/blog/blogList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isBlogActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaNewspaper
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isBlogActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Blog Management
                  </span>
                )}
              </div>

              {!isCollapsed && isBlogActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* blog requests (seller / broker blogs waiting for approval) */}
          {can('blog_requests.view') && (
            <Link
              href="/admin/blogRequest/requestList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isBlogRequestActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaClipboardCheck
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isBlogRequestActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Blog Requests
                  </span>
                )}
              </div>

              {renderCountBadge(approvalCounts.blog_requests)}

              {!isCollapsed && isBlogRequestActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* youtuber videos */}
          {can('youtuber_videos.view') && (
            <Link
              href="/admin/youtuberVideo/videoList"
              onClick={toggleMenu}
              aria-label={isCollapsed ? 'YouTuber Videos' : undefined}
              title={isCollapsed ? 'YouTuber Videos' : undefined}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isYoutuberVideoActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaYoutube
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isYoutuberVideoActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    YouTuber Videos
                  </span>
                )}
              </div>

              {!isCollapsed && isYoutuberVideoActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

          {/* ============================================================
        MARKETING & INBOX
    ============================================================ */}
          <SidebarGroup label="Marketing & Inbox" isCollapsed={isCollapsed}>
          {/* seo */}
          {can('seo.view|seo.edit') && [
            ['/admin/seo/properties', 'Property SEO'],
            ['/admin/seo/blogs', 'Blog SEO'],
            ['/admin/seo/pages', 'Page SEO'],
          ].map(([href, label]) => {
            const isSeoActive = isActive(href);

            return (
              <Link
                key={href}
                href={href}
                onClick={toggleMenu}
                aria-label={isCollapsed ? label : undefined}
                title={isCollapsed ? label : undefined}
                className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isSeoActive
                    ? 'bg-orange-50 text-[#E87722]'
                    : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                  }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
              >
                <div
                  className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
                >
                  <FaSearch
                    className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isSeoActive
                        ? 'text-[#E87722]'
                        : 'text-[#62748E] group-hover:text-[#E87722]'
                      }
          `}
                  />

                  {!isCollapsed && (
                    <span className="text-[13px] font-semibold">
                      {label}
                    </span>
                  )}
                </div>

                {!isCollapsed && isSeoActive && (
                  <span className="h-5 w-1 rounded-full bg-[#E87722]" />
                )}
              </Link>
            );
          })}

          {/* contact us messages */}
          {can('contact_messages.view') && (
            <Link
              href="/admin/contact/contactList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isContactActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaEnvelope
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isContactActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Contact Messages
                  </span>
                )}
              </div>

              {/* unread messages */}
              {renderCountBadge(approvalCounts.contact_messages)}

              {!isCollapsed && isContactActive && (
                <span className="ml-2 h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* newsletter subscribers (footer Subscribe) */}
          {can('subscribers.view') && (
            <Link
              href="/admin/subscriber/subscriberList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isSubscriberActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FiMail
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isSubscriberActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Subscribers
                  </span>
                )}
              </div>

              {!isCollapsed && isSubscriberActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          {/* broadcast: message + properties to sellers / brokers / buyers / subscribers */}
          {can('broadcasts.view') && (
            <Link
              href="/admin/broadcast/broadcastList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isBroadcastActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FiSend
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isBroadcastActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Broadcast
                  </span>
                )}
              </div>

              {!isCollapsed && isBroadcastActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

          {/* ============================================================
        MASTERS & SETTINGS
    ============================================================ */}
          <SidebarGroup label="Masters & Settings" isCollapsed={isCollapsed}>
          {/* property categories */}
          {can('property_categories.view') && (
            <Link
              href="/admin/propertyCategory/listing"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isPropertyCategoryActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaLayerGroup
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isPropertyCategoryActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Property Categories
                  </span>
                )}
              </div>

              {!isCollapsed && isPropertyCategoryActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* states & cities */}
          {can('locations.view') && (
            <Link
              href="/admin/location/locationList"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isLocationActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaMapMarkedAlt
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isLocationActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    States & Cities
                  </span>
                )}
              </div>

              {!isCollapsed && isLocationActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}

          {/* site settings (footer, privacy, terms, faqs) */}

          {can('settings.view') && (
            <Link
              href="/admin/settings/siteSettings"
              onClick={toggleMenu}
              className={`
        group
        relative
        mb-0.5
        flex
        w-full
        cursor-pointer
        items-center
        rounded-lg
        px-2.5
        py-2
        transition-all
        duration-200
        ${isSettingsActive
                  ? 'bg-orange-50 text-[#E87722]'
                  : 'text-[#1A1F36] hover:bg-orange-50 hover:text-[#E87722]'
                }
        ${isCollapsed ? 'justify-center' : 'justify-between'}
      `}
            >
              <div
                className={`
          flex
          items-center
          ${isCollapsed ? 'justify-center' : 'gap-3'}
        `}
              >
                <FaCog
                  className={`
            h-[18px]
            w-[18px]
            flex-shrink-0
            transition-colors
            duration-200
            ${isSettingsActive
                      ? 'text-[#E87722]'
                      : 'text-[#62748E] group-hover:text-[#E87722]'
                    }
          `}
                />

                {!isCollapsed && (
                  <span className="text-[13px] font-semibold">
                    Site Settings
                  </span>
                )}
              </div>

              {!isCollapsed && isSettingsActive && (
                <span className="h-5 w-1 rounded-full bg-[#E87722]" />
              )}
            </Link>
          )}
          </SidebarGroup>

        </div>
      </div>


      {/* ================================================================
          PROFILE + LOGOUT (fixed at bottom)
      ================================================================ */}
      <div className="flex-shrink-0 border-t border-gray-100 p-3">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Link
              href={profileHref}
              onClick={toggleMenu}
              title="Profile"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-sm font-bold uppercase text-[#E87722] no-underline transition hover:ring-2 hover:ring-orange-200"
            >
              <UserAvatar user={{ ...user, name: userName }} className="h-full w-full" />
            </Link>

            <button
              type="button"
              title="Logout"
              onClick={() => setLogoutOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 transition hover:bg-red-50"
            >
              <MdOutlineLogout className="h-[18px] w-[18px]" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {/* Avatar + name -> profile */}
            <Link
              href={profileHref}
              onClick={toggleMenu}
              title="Profile"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 no-underline transition hover:bg-orange-50"
            >
              <UserAvatar user={{ ...user, name: userName }} className="h-9 w-9 bg-orange-100 text-sm uppercase text-[#E87722]" />

              <div className="min-w-0 flex-1 leading-tight">
                <p className="mb-0 truncate text-[13px] font-semibold text-[#1A1F36]">
                  {userName}
                </p>
                <p className="mb-0 truncate text-[11px] text-[#62748E]">
                  {user?.email || 'Administrator'}
                </p>
              </div>
            </Link>

            <button
              type="button"
              title="Logout"
              onClick={() => setLogoutOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-500 transition hover:bg-red-50"
            >
              <MdOutlineLogout className="h-[18px] w-[18px]" />
            </button>
          </div>
        )}
      </div>

      {/* Logout confirm */}
      <Tmodal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Are you sure you want to logout?"
        footer={
          <>
            <Button
              variant="light"
              onPress={() => setLogoutOpen(false)}
              className="font-medium text-[#62748E] hover:bg-gray-100"
            >
              Cancel
            </Button>

            <Button
              onPress={handleLogout}
              className="bg-[#E87722] font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#d96b19]"
            >
              Confirm
            </Button>
          </>
        }
      />

      {/* ================================================================
          COLLAPSED HOVER DROPDOWNS
      ================================================================ */}
      {isCollapsed && hoveredMenu && (
        <div
          className="
            fixed
            z-[9999]
            w-56
            overflow-y-auto
            rounded-xl
            border
            border-gray-100
            bg-white
            py-2
            shadow-[0_10px_40px_rgba(0,23,55,0.15)]
            max-h-[70vh]
          "
          style={{
            left: '80px',
            top: `${dropdownPosition.top}px`
          }}
          onMouseEnter={() => {
            const ref =
              hoveredMenu === 'product'
                ? productRef
                : hoveredMenu === 'category'
                  ? categoryRef
                  : hoveredMenu === 'cms'
                    ? cmsRef
                    : hoveredMenu === 'form'
                      ? formRef
                      : userRef;

            handleMouseEnter(
              hoveredMenu,
              ref
            );
          }}
          onMouseLeave={handleMouseLeave}
        >

          {/* Dropdown Header */}
          <div className="border-b border-gray-100 px-4 py-3">

            <div className="flex items-center gap-2">

              <span className="h-1.5 w-1.5 rounded-full bg-[#E87722]" />

              <span className="text-sm font-bold capitalize text-[#1A1F36]">
                {hoveredMenu}
              </span>
            </div>
          </div>

          {/* Dropdown Links */}
          <div className="px-2 py-2">

            {hoveredMenu === 'user' &&
              renderDropdownLinks([
                {
                  href: '/dashboard/user/listing',
                  label: 'User Listing'
                }
              ])}

            {hoveredMenu === 'category' &&
              renderDropdownLinks([
                {
                  href: '/dashboard/category/createCategory',
                  label: 'Create Category'
                },
                {
                  href: '/dashboard/category/categoryListing',
                  label: 'Category Listing'
                }
              ])}
          </div>
        </div>
      )}
    </div>
  );
}
