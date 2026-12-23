"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { actionButtonClass, dangerActionButtonClass } from "../actionButtonClass";
import { useAdminPermission } from "../../../utils/adminPermissions";
import PageTitle from "../../Breadcrumb/PageTitle";
import { Link, Spinner } from "@heroui/react";
import { getUsers, deleteUser, permanentDeleteUser, getAdminRoles, getAutoAdminRole, saveAutoAdminRole, saveAdminStaff, updateUser, getBuyerCities, downloadBuyersCsv } from "../../../utils/adminFetchApi";
import { getStates } from "../../../utils/fetchApi";
import { showToast } from "../../../store/toast";
import { AiOutlineEye } from "react-icons/ai";
import Pagination from "../../Pagination/Pagination";
import { FaPen, FaUserShield } from "react-icons/fa";
import { FiCheck, FiDownload, FiMapPin, FiPlus, FiSearch, FiX } from "react-icons/fi";
import { useUser } from "../../../context/UserContext";
import { Tooltip } from "@heroui/react";
import { FaRegTrashCan } from "react-icons/fa6";
import Tmodal from "../../Tmodal/Tmodal";
import StrongPasswordInput, { passwordIssue } from "../StrongPasswordInput";
import DetailModal from "./DetailModal";
import UserUpdate from "./Update";
import ModerationModal from "./ModerationModal";
import MemberIdBadge from "../../Common/MemberIdBadge";
import { FaBan, FaLock, FaLockOpen, FaTrashRestore } from "react-icons/fa";

// Seller / broker / customer can be blocked (temporary) or banned (permanent)
const MODERATED_ROLES = ["seller", "broker", "customer"];

const ACCOUNT_BADGES = {
    blocked: "bg-amber-100 text-amber-800",
    banned: "bg-red-600 text-white",
};

const formatUntil = (value) =>
    value
        ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
        : "";

// Roles that can get admin panel access through an admin role
const PANEL_ROLES = ["staff", "seller", "broker"];

const USER_ROLES = [
    { value: "customer", label: "Customer" },
    { value: "seller", label: "Seller" },
    { value: "broker", label: "Broker" },
    { value: "staff", label: "Staff (Admin Panel)" },
];

// Tabs: customers alone, everyone else (broker / seller / staff / admin) together
const USER_TABS = [
    { key: "customers", label: "Customers", match: (u) => u?.role === "customer" },
    { key: "team", label: "Broker / Seller / Staff", match: (u) => u?.role !== "customer" },
];

// Rows per page when a tab opens (Customers and Broker / Seller / Staff)
const defaultPageSize = () => 20;

const initialStaffForm = {
    name: "",
    email: "",
    phone: "",
    password: "",
    admin_role_id: "",
};

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-[#283A86]";

export default function Listing() {
    const can = useAdminPermission();

    // Roles & Permissions (assign role / add staff) - super admin only
    const { user: loggedInUser } = useUser();
    const isSuperAdmin = loggedInUser?.role === "super_admin";
    const [adminRoles, setAdminRoles] = useState([]);

    const [roleUser, setRoleUser] = useState(null);
    const [viewUser, setViewUser] = useState(null); // View -> detail modal
    const [editUser, setEditUser] = useState(null); // Edit user in a modal (Customers + Seller / Broker / Staff tabs)
    // Block / unblock / ban / unban / restore: { action, user }
    const [moderation, setModeration] = useState(null);
    const [roleForm, setRoleForm] = useState({ role: "customer", admin_role_id: "" });
    const [staffModalOpen, setStaffModalOpen] = useState(false);
    const [staffForm, setStaffForm] = useState(initialStaffForm);
    const [modalError, setModalError] = useState("");
    const [modalSaving, setModalSaving] = useState(false);

    // Auto Admin Role: new seller / broker gets the admin role picked for their role
    const [autoRole, setAutoRole] = useState(null); // saved setting from API
    const [autoRoleOpen, setAutoRoleOpen] = useState(false);
    const [autoRoleForm, setAutoRoleForm] = useState({ enabled: false, seller_role_id: "", broker_role_id: "", apply_existing: true });

    useEffect(() => {
        if (!isSuperAdmin) return;

        getAdminRoles()
            .then((res) => {
                setAdminRoles(res?.data?.roles || []);
            })
            .catch(() => setAdminRoles([]));

        getAutoAdminRole()
            .then((res) => setAutoRole(res?.data || null))
            .catch(() => setAutoRole(null));
    }, [isSuperAdmin]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
const [deleteModalOpen, setDeleteModalOpen] = useState(false);
const [selectedUser, setSelectedUser] = useState(null);
const [deleteLoading, setDeleteLoading] = useState(false);
    // deleted users toggle
    const [showDeleted, setShowDeleted] = useState(false);
    // search
    const [search, setSearch] = useState("");
    // customers / team tab: from the URL (?tab=team), so the sidebar links open the right tab
    const router = useRouter();
    const urlTab = router.query.tab === "team" ? "team" : USER_TABS[0].key;
    const [tab, setTab] = useState(urlTab);
    const activeTab = USER_TABS.find((item) => item.key === tab) || USER_TABS[0];

    useEffect(() => {
        setTab(urlTab);
        setPageIndex(0);
        setPageSize(defaultPageSize(urlTab));
    }, [urlTab]);

    // Download buyers (customers) as CSV: all, one city, or one buyer (row icon)
    const [buyerModalOpen, setBuyerModalOpen] = useState(false);
    const [buyerScope, setBuyerScope] = useState("all");
    const [buyerCityList, setBuyerCityList] = useState([]); // selected cities (several allowed)
    const [buyerCitySearch, setBuyerCitySearch] = useState("");
    const [buyerId, setBuyerId] = useState("");
    const [buyerSearch, setBuyerSearch] = useState("");
    const [buyerCities, setBuyerCities] = useState([]);
    const [buyerCitiesLoading, setBuyerCitiesLoading] = useState(false);
    const [buyerDownloading, setBuyerDownloading] = useState(false);
    const [downloadingBuyerId, setDownloadingBuyerId] = useState(null);

    // A city without buyers has nothing to download
    const buyerCityHasBuyers = buyerCities.some((item) => buyerCityList.includes(item.city) && item.buyers > 0);

    const toggleBuyerCity = (city) =>
        setBuyerCityList((list) => (list.includes(city) ? list.filter((item) => item !== city) : [...list, city]));

    const openBuyerModal = async () => {
        setBuyerScope("all");
        setBuyerCityList([]);
        setBuyerCitySearch("");
        setBuyerId("");
        setBuyerSearch("");
        setBuyerModalOpen(true);
        setBuyerCitiesLoading(true);

        try {
            // Cities with buyers (+ count) and every city of the States & Cities list
            const [res, statesRes] = await Promise.all([
                getBuyerCities(),
                getStates(true, true).catch(() => null),
            ]);
            const withBuyers = res?.data?.cities || [];
            const states = statesRes?.data?.states || statesRes?.data || [];

            // One row per city name (case ignored): buyer cities keep their count, others 0
            const byName = new Map();
            withBuyers.forEach((item) => {
                const key = String(item.city || "").trim().toLowerCase();
                if (key && !byName.has(key)) byName.set(key, { ...item, buyers: Number(item.buyers) || 0 });
            });
            (Array.isArray(states) ? states : []).forEach((state) =>
                (state.cities || []).forEach((cityItem) => {
                    const name = String(cityItem.name || "").trim();
                    const key = name.toLowerCase();
                    if (key && !byName.has(key)) byName.set(key, { city: name, buyers: 0, state: state.name });
                })
            );

            // Cities with buyers first (most buyers on top), then the rest A-Z
            setBuyerCities(
                [...byName.values()].sort((a, b) => (b.buyers > 0) - (a.buyers > 0) || b.buyers - a.buyers || a.city.localeCompare(b.city))
            );
        } catch (error) {
            setBuyerCities([]);
            showToast(error?.message || "Failed to load cities.", "error");
        } finally {
            setBuyerCitiesLoading(false);
        }
    };

    // format: "csv" | "xlsx" (Excel)
    const handleBuyerDownload = async (format = "csv") => {
        if (buyerScope === "city" && !buyerCityList.length) {
            showToast("Please select at least one city.", "error");
            return;
        }

        if (buyerScope === "one" && !buyerId) {
            showToast("Please select a buyer.", "error");
            return;
        }

        setBuyerDownloading(format);

        try {
            const fileName = await downloadBuyersCsv({
                ...(buyerScope === "city" ? { cities: buyerCityList } : buyerScope === "one" ? { user_id: buyerId } : {}),
                format,
            });
            showToast(`Downloaded ${fileName}`);
            setBuyerModalOpen(false);
        } catch (error) {
            showToast(error?.message || "Download failed. Please try again.", "error");
        } finally {
            setBuyerDownloading(false);
        }
    };

    const downloadOneBuyer = async (user) => {
        setDownloadingBuyerId(user.id);

        try {
            const fileName = await downloadBuyersCsv({ user_id: user.id });
            showToast(`Downloaded ${fileName}`);
        } catch (error) {
            showToast(error?.message || "Download failed. Please try again.", "error");
        } finally {
            setDownloadingBuyerId(null);
        }
    };

    const changeTab = (key) => {
        setTab(key);
        setPageIndex(0);
        setPageSize(defaultPageSize(key));

        // Keep the URL in sync (sidebar shows the matching menu item as active)
        const basePath = router.asPath.split(/[?#]/)[0];
        router.replace(key === "team" ? `${basePath}?tab=team` : basePath, undefined, { shallow: true });
    };

    // pagination state (20 rows per page on both tabs)
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(() => defaultPageSize(urlTab));

// +1 = load the list again
const [reloadUsers, setReloadUsers] = useState(0);

useEffect(() => {
    const fetchUsers = async () => {
        setLoading(true);

        try {
            const res = await getUsers(showDeleted);

            console.log("Users API Response:", res);

            if (res?.status && Array.isArray(res?.data?.users)) {
                setUsers(res.data.users);
            } else {
                setUsers([]);
            }
        } catch (error) {
            console.error("Failed to fetch users:", error);
            setUsers([]);
        } finally {
            setLoading(false);
        }
    };

    fetchUsers();
}, [showDeleted, reloadUsers]);

    // 🔎 SEARCH FILTER
const filteredUsers = useMemo(() => {
    const userList = (Array.isArray(users) ? users : []).filter(activeTab.match);

    const term = search.trim().toLowerCase();

    if (!term) return userList;

    return userList.filter((u) =>
        `${u?.member_id ?? ""} ${u?.name ?? ""} ${u?.email ?? ""} ${u?.role ?? ""} ${u?.admin_role ?? ""}`
            .toLowerCase()
            .includes(term)
    );
}, [users, search, activeTab]);

    // 📄 PAGINATION CALC
    const pageCount = Math.ceil(filteredUsers.length / pageSize);

    const currentPageUsers = useMemo(() => {
        const start = pageIndex * pageSize;
        return filteredUsers.slice(start, start + pageSize);
    }, [filteredUsers, pageIndex, pageSize]);

    // 👇 Adapter for your Pagination component
    const tableProps = {
        pageCount,
        pageOptions: Array.from({ length: pageCount }),
        state: { pageIndex, pageSize },

        gotoPage: (page) => setPageIndex(page),
        setPageSize: (size) => {
            setPageSize(size);
            setPageIndex(0);
        }
    };

    const sizePerPageList = [
        { text: "10", value: 10 },
        { text: "20", value: 20 },
        { text: "50", value: 50 },
        { text: "100", value: 100 },
    ];


    const handleDeleteClick = (user) => {
    setSelectedUser(user);
    setDeleteModalOpen(true);
};

const handleDeleteConfirm = async () => {
    if (!selectedUser?.id) return;

    setDeleteLoading(true);

    try {
        const res = showDeleted
            ? await permanentDeleteUser(selectedUser.id)
            : await deleteUser(selectedUser.id);

        if (res?.status) {
            setDeleteModalOpen(false);
            setSelectedUser(null);

            showToast(res.message || "User deleted successfully.");

            // Remove soft deleted user from list
            setUsers((prev) =>
                prev.filter((u) => u.id !== selectedUser.id)
            );
        } else {
            showToast(res?.message || "Failed to delete user.", "error");
        }
    } catch (error) {
        console.error("Failed to delete user:", error);
        showToast(error?.message || "Something went wrong while deleting the user.", "error");
    } finally {
        setDeleteLoading(false);
    }
};

    /* =======================================================
       ASSIGN ROLE (customer / seller / broker / staff + admin role)
    ======================================================= */

    const openRoleModal = (user) => {
        setRoleUser(user);
        setRoleForm({
            role: user.role || "customer",
            admin_role_id: user.admin_role_id ? String(user.admin_role_id) : "",
        });
        setModalError("");
    };

    const handleRoleSave = async () => {
        if (roleForm.role === "staff" && !roleForm.admin_role_id) {
            setModalError("Please select an admin role for staff.");
            return;
        }

        setModalSaving(true);
        setModalError("");

        try {
            const payload = new FormData();
            payload.append("role", roleForm.role);

            // Admin role for staff / seller / broker (empty = no admin access)
            if (PANEL_ROLES.includes(roleForm.role)) {
                payload.append("admin_role_id", roleForm.admin_role_id || "");
            }

            const res = await updateUser(roleUser.id, payload);

            if (!res?.status) {
                const errors = res?.errors ? Object.values(res.errors).flat().join(" ") : "";
                throw new Error(errors || res?.message || "Failed to update role.");
            }

            setUsers((prev) => prev.map((u) => (u.id === roleUser.id ? { ...u, ...res.data.user } : u)));
            showToast(res.message || "Role updated successfully.");
            setRoleUser(null);
        } catch (error) {
            setModalError(error?.message || "Something went wrong.");
        } finally {
            setModalSaving(false);
        }
    };

    /* =======================================================
       ADD STAFF USER
    ======================================================= */

    const openStaffModal = () => {
        setStaffForm({ ...initialStaffForm, admin_role_id: adminRoles[0] ? String(adminRoles[0].id) : "" });
        setModalError("");
        setStaffModalOpen(true);
    };

    const handleStaffSave = async () => {
        const issue = passwordIssue(staffForm.password);
        if (issue) {
            setModalError(issue);
            document.getElementById("new_staff_password")?.focus();
            return;
        }

        setModalSaving(true);
        setModalError("");

        try {
            const res = await saveAdminStaff({ ...staffForm, admin_role_id: Number(staffForm.admin_role_id) || "" });
            const staff = res.data.staff;

            setUsers((prev) => [
                { ...staff, role: "staff", admin_role: staff.admin_role?.name, is_verified: true },
                ...prev,
            ]);
            showToast(res.message || "Staff user created successfully.");
            setStaffModalOpen(false);
        } catch (error) {
            setModalError(error?.message || "Something went wrong.");
        } finally {
            setModalSaving(false);
        }
    };

    /* =======================================================
       AUTO ADMIN ROLE (super admin)
    ======================================================= */

    const openAutoRoleModal = () => {
        const roleId = (role) => (autoRole?.roles?.[role] ? String(autoRole.roles[role]) : "");
        // First time: preselect admin roles named "Seller" / "Broker" if they exist
        const byName = (name) => {
            const found = adminRoles.find((r) => r.name?.trim().toLowerCase() === name);
            return found ? String(found.id) : "";
        };

        setAutoRoleForm({
            enabled: autoRole?.enabled ?? false,
            seller_role_id: roleId("seller") || (autoRole?.enabled ? "" : byName("seller")),
            broker_role_id: roleId("broker") || (autoRole?.enabled ? "" : byName("broker")),
            apply_existing: true,
        });
        setModalError("");
        setAutoRoleOpen(true);
    };

    const handleAutoRoleSave = async () => {
        if (autoRoleForm.enabled && !autoRoleForm.seller_role_id && !autoRoleForm.broker_role_id) {
            setModalError("Select an admin role for seller or broker.");
            return;
        }

        setModalSaving(true);
        setModalError("");

        try {
            const res = await saveAutoAdminRole({
                enabled: autoRoleForm.enabled,
                seller_role_id: Number(autoRoleForm.seller_role_id) || null,
                broker_role_id: Number(autoRoleForm.broker_role_id) || null,
                apply_existing: autoRoleForm.enabled && autoRoleForm.apply_existing,
            });

            setAutoRole(res?.data || null);
            showToast(res.message || "Saved.");
            setAutoRoleOpen(false);

            // Existing users got a role: reload the list so the Admin Role badge shows
            if (res?.data?.assigned) setReloadUsers((count) => count + 1);
        } catch (error) {
            setModalError(error?.message || "Something went wrong.");
        } finally {
            setModalSaving(false);
        }
    };

    const waitingCount = (role) => autoRole?.without_admin_role?.[role] || 0;

    const colCount = tab === "team" ? 4 : 5;


    const modalFooter = (onCancel, onSave) => (
        <div className="flex gap-3">
            <button
                type="button"
                onClick={onCancel}
                disabled={modalSaving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700"
            >
                Cancel
            </button>

            <button
                type="button"
                onClick={onSave}
                disabled={modalSaving}
                className="px-4 py-2 rounded-lg bg-[rgb(232,119,34)] text-white flex items-center gap-2"
            >
                {modalSaving ? (
                    <>
                        <Spinner size="sm" color="white" />
                        Saving...
                    </>
                ) : (
                    "Save"
                )}
            </button>
        </div>
    );

    // required: staff must have a role, seller / broker can stay "not assigned"
    const adminRoleSelect = (value, onChange, required = true) => (
        <div>
            <label htmlFor="admin_role_id" className={labelClass}>
                Admin Role (Dashboard Access){required && <span className="ml-1 text-red-500">*</span>}
            </label>
            <select id="admin_role_id" value={value} onChange={onChange} className={inputClass}>
                <option value="">{required ? "Select admin role" : "Not assigned (dashboard locked)"}</option>
                {adminRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                        {role.name}{role.is_active ? "" : " (inactive)"}
                    </option>
                ))}
            </select>
            <p className="mb-0 mt-1 text-xs text-[#62748E]">
                {adminRoles.length === 0 ? (
                    <>
                        No admin role yet.{" "}
                        <Link href="/admin/role/roleList" className="text-xs text-[#E87722]">
                            Create one in Roles & Permissions
                        </Link>
                    </>
                ) : (
                    "Dashboard and menu will open as per this role's permissions."
                )}
            </p>
        </div>
    );

    return (
        <div >
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "User", active: true },
                ]}
                title="User Management"
            />

            {/* Tabs */}
            <div className="scrollbar-hide mt-6 flex gap-1 overflow-x-auto border-b border-gray-200">
                {USER_TABS.map((item) => {
                    const count = (Array.isArray(users) ? users : []).filter(item.match).length;
                    const isActive = item.key === tab;

                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => changeTab(item.key)}
                            className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                                isActive
                                    ? "border-[#E87722] text-[#E87722]"
                                    : "border-transparent text-[#62748E] hover:text-[#1A1F36]"
                            }`}
                        >
                            {item.label}
                            {!loading && (
                                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isActive ? "bg-orange-100 text-[#E87722]" : "bg-gray-100 text-[#62748E]"}`}>
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Search */}
            <div className="mt-4 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input autoComplete="off" name="search_query"
                    type="search"
                    placeholder={tab === "team" ? "Search by ID, name or email..." : "Search by name or email..."}
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setPageIndex(0);
                    }}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#E87722] sm:w-72"
                />

                <div className="flex flex-wrap gap-2">
                {!showDeleted && tab === "customers" && (
                    <button
                        type="button"
                        onClick={openBuyerModal}
                        className="flex h-10 items-center gap-2 rounded-lg bg-[#001737] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#283A86]"
                    >
                        <FiDownload size={15} />
                        Download Buyers
                    </button>
                )}

                {isSuperAdmin && !showDeleted && tab === "team" && (
                    <button
                        type="button"
                        onClick={openStaffModal}
                        className="flex h-10 items-center gap-2 rounded-lg bg-[#E87722] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d96818]"
                    >
                        <FiPlus size={16} />
                        Add Staff User
                    </button>
                )}

                {isSuperAdmin && !showDeleted && tab === "team" && (
                    <button
                        type="button"
                        onClick={openAutoRoleModal}
                        title="Give new sellers / brokers an admin role automatically"
                        className="flex h-10 items-center gap-2 rounded-lg border border-[#001737] px-4 text-sm font-semibold text-[#001737] shadow-sm transition hover:bg-slate-50"
                    >
                        <FaUserShield size={15} />
                        Auto Admin Role
                        <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${autoRole?.enabled ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                                }`}
                        >
                            {autoRole?.enabled ? "ON" : "OFF"}
                        </span>
                    </button>
                )}

                {/* Deleted Users Toggle */}
                <button
                    type="button"
                    onClick={() => {
                        setShowDeleted((prev) => !prev);
                        setSearch("");
                        setPageIndex(0);
                    }}
                    className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold shadow-sm transition
                    ${showDeleted
                            ? "bg-[#E87722] text-white hover:bg-[#d96818]"
                            : "border border-[#E87722] text-[#E87722] hover:bg-orange-50"
                        }`}
                >
                    <FaRegTrashCan size={14} />
                    {showDeleted ? "Show Active Users" : "Show Deleted Users"}
                </button>
                </div>
            </div>

            <div className="w-full bg-white rounded-xl shadow overflow-auto">

                <table className="w-full text-sm">
                    <thead className="bg-gray-100">
                        <tr>
                            {/* w-full: Name / Email takes the extra width */}
                            {/* Broker / Seller / Staff tab: phone sits under the email (no Phone column) */}
                            <th className="px-4 py-3 text-left whitespace-nowrap w-full">{tab === "team" ? "Name / Contact" : "Name / Email"}</th>
                            {tab !== "team" && <th className="px-4 py-3 text-left whitespace-nowrap">Phone</th>}
                            <th className="px-4 py-3 text-left whitespace-nowrap">Role</th>
                            <th className="px-4 py-3 text-left whitespace-nowrap">Status</th>
                            <th className="px-4 py-3 text-left whitespace-nowrap">Action</th>
                        </tr>
                    </thead>
                    {loading ? (
                        <tbody>
                            <tr>
                                <td colSpan={colCount}>
                                    <div className="flex justify-center items-center py-16">
                                        <Spinner size="md" />
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    ) : (
                        <>
                            <tbody>
                                {currentPageUsers.length > 0 ? (
                                    currentPageUsers.map((user, index) => (
                                        <tr key={user.id} className="border-t align-middle hover:bg-gray-50">

                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <div className="flex items-center gap-2.5">
                                                    {/* First letter avatar */}
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold uppercase text-[#E87722]">
                                                        {(user.name || user.email || "?").trim().charAt(0)}
                                                    </span>
                                                    <div className="min-w-0 leading-tight">
                                                        <p className="mb-0 flex items-center gap-1.5 font-medium text-[#1A1F36]">
                                                            {user.name || "-"}
                                                            <MemberIdBadge memberId={user.member_id} />
                                                        </p>
                                                        <p className="mb-0 mt-0.5 max-w-[280px] truncate text-xs text-[#62748E]" title={user.email}>
                                                            {user.email || "-"}
                                                        </p>
                                                        {tab === "team" && (
                                                            <p className="mb-0 mt-0.5 text-xs text-[#62748E]">
                                                                {user.phone || "-"}
                                                                {user.city && <span className="text-[#94A3B8]"> · {user.city}</span>}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            {tab !== "team" && (
                                                <td className="px-4 py-2.5 whitespace-nowrap text-[#62748E]">
                                                    <p className="mb-0">{user.phone || "-"}</p>
                                                    {user.city && <p className="mb-0 mt-0.5 text-xs">{user.city}</p>}
                                                </td>
                                            )}
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={`rounded-lg px-2 py-0.5 text-xs font-semibold capitalize ${
                                                            user.role === "staff" ? "bg-[#001737] text-white" : "bg-gray-100 text-[#1A1F36]"
                                                        }`}
                                                    >
                                                        {user.role?.replace(/_/g, " ") || "-"}
                                                    </span>

                                                    {/* Admin role (staff / seller / broker) */}
                                                    {user.admin_role && (
                                                        <span className="flex items-center gap-1 rounded-lg bg-orange-50 px-2 py-0.5 text-xs font-semibold text-[#E87722]">
                                                            <FaUserShield size={11} />
                                                            {user.admin_role}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            {/* ✅ STATUS BADGE */}
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                {ACCOUNT_BADGES[user.account_status] ? (
                                                    <Tooltip
                                                        content={
                                                            <div className="max-w-[260px] p-1 text-xs">
                                                                {user.account_status === "blocked" && (
                                                                    <p className="mb-1 font-semibold">
                                                                        {user.blocked_until ? `Blocked until ${formatUntil(user.blocked_until)}` : "Blocked until unblocked"}
                                                                    </p>
                                                                )}
                                                                <p className="mb-0">Reason: {user.account_status_reason || "-"}</p>
                                                            </div>
                                                        }
                                                    >
                                                        <span className={`cursor-help rounded-full px-3 py-1 text-xs font-semibold capitalize ${ACCOUNT_BADGES[user.account_status]}`}>
                                                            {user.account_status}
                                                        </span>
                                                    </Tooltip>
                                                ) : (
                                                <span
                                                    className={`px-3 py-1 rounded-full text-xs font-semibold capitalize
                ${user.status === "active"
                                                            ? "bg-green-100 text-green-700"
                                                            : user.status === "inactive"
                                                                ? "bg-red-100 text-red-700"
                                                                : "bg-gray-100 text-gray-600"
                                                        }
            `}
                                                >
                                                    {user.status}
                                                </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <div className="flex items-center gap-2">

                                                {/* 👁 View User */}
                                                <Tooltip content="View User Detail">
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewUser(user)}
                                                        className={actionButtonClass}
                                                    >
                                                        <AiOutlineEye size={18} />
                                                    </button>
                                                </Tooltip>

                                                {/* Download this buyer's data (CSV) */}
                                                {!showDeleted && user.role === "customer" && (
                                                    <Tooltip content="Download Buyer Data (CSV)">
                                                        <button
                                                            type="button"
                                                            onClick={() => downloadOneBuyer(user)}
                                                            disabled={downloadingBuyerId === user.id}
                                                            aria-label={`Download data of ${user.name || user.email}`}
                                                            className={actionButtonClass}
                                                        >
                                                            {downloadingBuyerId === user.id ? <Spinner size="sm" /> : <FiDownload size={15} />}
                                                        </button>
                                                    </Tooltip>
                                                )}

                                                {showDeleted ? (
                                                    can('users.delete') && (
                                                    <>
                                                    <Tooltip content="Restore User">
                                                        <button
                                                            type="button"
                                                            onClick={() => setModeration({ action: "restore", user })}
                                                            aria-label={`Restore ${user.name || user.email}`}
                                                            className={actionButtonClass}
                                                        >
                                                            <FaTrashRestore size={13} />
                                                        </button>
                                                    </Tooltip>
                                                    <Tooltip content="Permanently Delete User">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteClick(user)}
                                                            className={dangerActionButtonClass}
                                                        >
                                                            <FaRegTrashCan size={14} />
                                                        </button>
                                                    </Tooltip>
                                                    </>
                                                    )
                                                ) : (
                                                    <>
                                                        {isSuperAdmin && (
                                                        <Tooltip content="Assign Role & Permissions">
                                                            <button
                                                                type="button"
                                                                onClick={() => openRoleModal(user)}
                                                                className={actionButtonClass}
                                                            >
                                                                <FaUserShield size={14} />
                                                            </button>
                                                        </Tooltip>
                                                        )}

                                                        {can('users.edit') && (
                                                        <Tooltip content="Update User">
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditUser(user)}
                                                                aria-label={`Update ${user.name || user.email}`}
                                                                className={actionButtonClass}
                                                            >
                                                                <FaPen size={13} />
                                                            </button>
                                                        </Tooltip>
                                                        )}

                                                        {/* Seller / broker / customer: block (temporary) / ban (permanent) */}
                                                        {can('users.edit') && MODERATED_ROLES.includes(user.role) && user.account_status !== "banned" && (
                                                        <Tooltip content={user.account_status === "blocked" ? "Unblock Account" : "Block Account"}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setModeration({ action: user.account_status === "blocked" ? "unblock" : "block", user })}
                                                                aria-label={`${user.account_status === "blocked" ? "Unblock" : "Block"} ${user.name || user.email}`}
                                                                className={user.account_status === "blocked" ? "flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 transition hover:bg-amber-100" : actionButtonClass}
                                                            >
                                                                {user.account_status === "blocked" ? <FaLockOpen size={13} /> : <FaLock size={13} />}
                                                            </button>
                                                        </Tooltip>
                                                        )}

                                                        {can('users.edit') && MODERATED_ROLES.includes(user.role) && (
                                                        <Tooltip content={user.account_status === "banned" ? "Unban Account" : "Ban Account (Permanent)"}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setModeration({ action: user.account_status === "banned" ? "unban" : "ban", user })}
                                                                aria-label={`${user.account_status === "banned" ? "Unban" : "Ban"} ${user.name || user.email}`}
                                                                className={user.account_status === "banned" ? "flex h-8 w-8 items-center justify-center rounded-lg border border-red-300 bg-red-50 text-red-600 transition hover:bg-red-100" : dangerActionButtonClass}
                                                            >
                                                                <FaBan size={13} />
                                                            </button>
                                                        </Tooltip>
                                                        )}

                                                        {can('users.delete') && (
                                                        <Tooltip content="Delete User">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteClick(user)}
                                                                className={actionButtonClass}
                                                            >
                                                                <FaRegTrashCan size={14} />
                                                            </button>
                                                        </Tooltip>
                                                        )}
                                                    </>
                                                )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={colCount} className="text-center py-6 text-gray-500">
                                            {showDeleted
                                                ? `No deleted ${tab === "customers" ? "customers" : "broker / seller / staff"} found`
                                                : `No ${tab === "customers" ? "customers" : "broker / seller / staff"} found`}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </>
                    )}

                </table>

                {/* PAGINATION */}
                <div className="p-3 border-t">
                    <Pagination
                        tableProps={tableProps}
                        sizePerPageList={sizePerPageList}
                    />
                </div>


            </div>

            {/* View User Modal */}
            <DetailModal user={viewUser} onClose={() => setViewUser(null)} />

            {/* Block / Unblock / Ban / Unban / Restore */}
            <ModerationModal
                action={moderation?.action}
                user={moderation?.user}
                onClose={() => setModeration(null)}
                onDone={(saved, action) => {
                    if (action === "restore") {
                        // Restored user leaves the deleted list
                        setUsers((prev) => prev.filter((u) => u.id !== moderation.user.id));
                    } else if (saved) {
                        setUsers((prev) => prev.map((u) => (u.id === saved.id ? { ...u, ...saved } : u)));
                    }
                    setModeration(null);
                }}
            />

            {/* Assign Role Modal */}
            <Tmodal
                isOpen={Boolean(roleUser)}
                onClose={() => !modalSaving && setRoleUser(null)}
                title="Assign Role & Permissions"
                footer={modalFooter(() => setRoleUser(null), handleRoleSave)}
            >
                <div className="space-y-4">
                    <div className="flex items-center gap-2.5 rounded-lg bg-gray-50 p-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold uppercase text-[#E87722]">
                            {(roleUser?.name || roleUser?.email || "?").trim().charAt(0)}
                        </span>
                        <div className="min-w-0 leading-tight">
                            <p className="mb-0 truncate text-sm font-semibold text-[#1A1F36]">{roleUser?.name}</p>
                            <p className="mb-0 truncate text-xs text-[#62748E]">{roleUser?.email}</p>
                        </div>
                    </div>

                    {modalError && (
                        <p className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {modalError}
                        </p>
                    )}

                    <div>
                        <label htmlFor="assign_role" className={labelClass}>Role</label>
                        <select
                            id="assign_role"
                            value={roleForm.role}
                            onChange={(e) => setRoleForm((prev) => ({ ...prev, role: e.target.value }))}
                            className={inputClass}
                        >
                            {USER_ROLES.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {PANEL_ROLES.includes(roleForm.role) &&
                        adminRoleSelect(
                            roleForm.admin_role_id,
                            (e) => setRoleForm((prev) => ({ ...prev, admin_role_id: e.target.value })),
                            roleForm.role === "staff"
                        )}

                    {roleForm.role === "customer" && (
                        <p className="mb-0 text-xs text-[#62748E]">
                            Customer does not get admin dashboard access.
                        </p>
                    )}

                    {(roleForm.role !== roleUser?.role || String(roleForm.admin_role_id || "") !== String(roleUser?.admin_role_id || "")) && (
                        <p className="mb-0 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-[#9a4a10]">
                            User stays logged in. The new dashboard and menus open on their next page refresh.
                        </p>
                    )}
                </div>
            </Tmodal>

            {/* Edit User Modal (both tabs) */}
            <Tmodal
                isOpen={Boolean(editUser)}
                onClose={() => setEditUser(null)}
                size="4xl"
                title={editUser ? `Update ${editUser.name || editUser.email}` : "Update User"}
            >
                {editUser && (
                    <UserUpdate
                        key={editUser.id}
                        userId={editUser.id}
                        inModal
                        onCancel={() => setEditUser(null)}
                        onSaved={(saved) => {
                            if (saved) setUsers((prev) => prev.map((u) => (u.id === saved.id ? { ...u, ...saved } : u)));
                            setEditUser(null);
                        }}
                    />
                )}
            </Tmodal>

            {/* Download Buyers Modal */}
            <Tmodal
                isOpen={buyerModalOpen}
                onClose={() => !buyerDownloading && setBuyerModalOpen(false)}
                size="lg"
                title="Download Buyers Data"
                footer={
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setBuyerModalOpen(false)}
                            disabled={Boolean(buyerDownloading)}
                            className="whitespace-nowrap rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-700"
                        >
                            Cancel
                        </button>
                        {/* Same data, two formats */}
                        <button
                            type="button"
                            onClick={() => handleBuyerDownload("csv")}
                            disabled={Boolean(buyerDownloading) || (buyerScope === "city" && !buyerCityHasBuyers) || (buyerScope === "one" && !buyerId)}
                            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[rgb(232,119,34)] bg-white px-3.5 py-2 text-sm text-[rgb(232,119,34)] transition hover:bg-orange-50 disabled:opacity-60"
                        >
                            {buyerDownloading === "csv" ? <Spinner size="sm" /> : <FiDownload size={15} />}
                            {buyerDownloading === "csv" ? "Preparing..." : "Download CSV"}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleBuyerDownload("xlsx")}
                            disabled={Boolean(buyerDownloading) || (buyerScope === "city" && !buyerCityHasBuyers) || (buyerScope === "one" && !buyerId)}
                            className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[rgb(232,119,34)] px-3.5 py-2 text-sm text-white disabled:opacity-60"
                        >
                            {buyerDownloading === "xlsx" ? <Spinner size="sm" color="white" /> : <FiDownload size={15} />}
                            {buyerDownloading === "xlsx" ? "Preparing..." : "Download Excel"}
                        </button>
                    </div>
                }
            >
                <div className="space-y-3">
                    {[
                        { value: "all", title: "All buyers", text: "Every customer account (deleted users not included)." },
                        { value: "city", title: "Buyers of selected cities", text: "Pick one or more cities. Profile city, or property they wishlisted, viewed or enquired in those cities." },
                        { value: "one", title: "One buyer", text: "Search a buyer by name, email or phone." },
                    ].map((option) => (
                        <label
                            key={option.value}
                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                                buyerScope === option.value ? "border-[#E87722] bg-orange-50/60" : "border-gray-200 hover:border-gray-300"
                            }`}
                        >
                            <input
                                type="radio"
                                name="buyer_scope"
                                value={option.value}
                                checked={buyerScope === option.value}
                                onChange={() => setBuyerScope(option.value)}
                                className="mt-1 h-4 w-4 accent-[#E87722]"
                            />
                            <span>
                                <span className="block text-sm font-semibold text-[#1A1F36]">{option.title}</span>
                                <span className="block text-xs text-[#62748E]">{option.text}</span>
                            </span>
                        </label>
                    ))}

                    {buyerScope === "city" && (() => {
                        const term = buyerCitySearch.trim().toLowerCase();
                        const cities = buyerCities.filter((item) => !term || item.city.toLowerCase().includes(term));
                        const selectedCities = buyerCities.filter((item) => buyerCityList.includes(item.city));
                        const selectedBuyers = selectedCities.reduce((sum, item) => sum + item.buyers, 0);

                        return (
                            <div>
                                <div className="flex items-center justify-between">
                                    <label htmlFor="buyer_city_search" className={labelClass}>
                                        City<span className="ml-1 text-red-500">*</span>
                                    </label>
                                    {!buyerCitiesLoading && (
                                        <span className="text-xs text-[#62748E]">
                                            {cities.length} {cities.length === 1 ? "city" : "cities"}
                                        </span>
                                    )}
                                </div>

                                {/* Search */}
                                <div className="relative mt-1.5">
                                    <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={15} />
                                    <input name="search_query" type="search"
                                        id="buyer_city_search"
                                        value={buyerCitySearch}
                                        onChange={(e) => setBuyerCitySearch(e.target.value)}
                                        placeholder="Search city..."
                                        autoComplete="off"
                                        disabled={buyerCitiesLoading}
                                        className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-9 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100 disabled:bg-gray-50"
                                    />
                                    {buyerCitySearch && (
                                        <button
                                            type="button"
                                            onClick={() => setBuyerCitySearch("")}
                                            aria-label="Clear city search"
                                            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#94A3B8] hover:bg-gray-100 hover:text-[#1A1F36]"
                                        >
                                            <FiX size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* City list */}
                                <div
                                    role="listbox"
                                    aria-multiselectable="true"
                                    aria-label="Select cities"
                                    className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1"
                                >
                                    {buyerCitiesLoading ? (
                                        <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#62748E]">
                                            <Spinner size="sm" /> Loading cities...
                                        </div>
                                    ) : buyerCities.length === 0 ? (
                                        <p className="mb-0 px-3 py-6 text-center text-sm text-[#62748E]">No city found.</p>
                                    ) : cities.length === 0 ? (
                                        <p className="mb-0 px-3 py-6 text-center text-sm text-[#62748E]">No city matches your search.</p>
                                    ) : (
                                        cities.map((item) => {
                                            const selected = buyerCityList.includes(item.city);

                                            return (
                                                <button
                                                    key={item.city}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={selected}
                                                    onClick={() => toggleBuyerCity(item.city)}
                                                    className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition ${
                                                        selected ? "bg-orange-50 ring-1 ring-[#E87722]" : "hover:bg-gray-50"
                                                    }`}
                                                >
                                                    <span
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                                            selected ? "bg-[#E87722] text-white" : "bg-orange-100 text-[#E87722]"
                                                        }`}
                                                    >
                                                        <FiMapPin size={16} />
                                                    </span>

                                                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#1A1F36]">
                                                        {item.city}
                                                    </span>

                                                    <span
                                                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                            selected ? "bg-[#E87722] text-white" : "bg-gray-100 text-[#283A86]"
                                                        }`}
                                                    >
                                                        {item.buyers} {item.buyers === 1 ? "buyer" : "buyers"}
                                                    </span>

                                                    <span
                                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                                            selected ? "border-[#E87722] bg-[#E87722] text-white" : "border-gray-300"
                                                        }`}
                                                        aria-hidden="true"
                                                    >
                                                        {selected && <FiCheck size={12} />}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>

                                {/* Selected cities: chips (tap x to remove) + summary */}
                                {selectedCities.length > 0 && (
                                    <div className="mt-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {selectedCities.map((item) => (
                                                <span key={item.city} className="inline-flex items-center gap-1 rounded-full bg-orange-50 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-[#E87722] ring-1 ring-orange-200">
                                                    {item.city}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleBuyerCity(item.city)}
                                                        aria-label={`Remove ${item.city}`}
                                                        className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-orange-100"
                                                    >
                                                        <FiX size={11} />
                                                    </button>
                                                </span>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() => setBuyerCityList([])}
                                                className="text-xs font-semibold text-[#62748E] underline-offset-2 hover:text-[#E87722] hover:underline"
                                            >
                                                Clear all
                                            </button>
                                        </div>
                                        <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-xs text-[#62748E]">
                                            <FiCheck className="text-[#E87722]" size={13} />
                                            {selectedCities.length} {selectedCities.length === 1 ? "city" : "cities"} selected
                                            {selectedBuyers > 0
                                                ? ` · up to ${selectedBuyers} ${selectedBuyers === 1 ? "buyer" : "buyers"} (a buyer in two cities comes once)`
                                                : " · no buyer in these cities yet"}
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {buyerScope === "one" && (() => {
                        const term = buyerSearch.trim().toLowerCase();
                        const buyers = (Array.isArray(users) ? users : [])
                            .filter((u) => u?.role === "customer" && !u?.is_deleted)
                            .filter((u) => !term || [u.name, u.email, u.phone, u.city].some((v) => String(v || "").toLowerCase().includes(term)));

                        const selectedBuyer = (Array.isArray(users) ? users : []).find((u) => String(u.id) === buyerId);

                        return (
                            <div>
                                <div className="flex items-center justify-between">
                                    <label htmlFor="buyer_search" className={labelClass}>
                                        Buyer<span className="ml-1 text-red-500">*</span>
                                    </label>
                                    <span className="text-xs text-[#62748E]">
                                        {buyers.length} {buyers.length === 1 ? "buyer" : "buyers"}
                                    </span>
                                </div>

                                {/* Search */}
                                <div className="relative mt-1.5">
                                    <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={15} />
                                    <input name="search_query" type="search"
                                        id="buyer_search"
                                        value={buyerSearch}
                                        onChange={(e) => setBuyerSearch(e.target.value)}
                                        placeholder="Search name, email, phone or city..."
                                        autoComplete="off"
                                        className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-9 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                                    />
                                    {buyerSearch && (
                                        <button
                                            type="button"
                                            onClick={() => setBuyerSearch("")}
                                            aria-label="Clear search"
                                            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#94A3B8] hover:bg-gray-100 hover:text-[#1A1F36]"
                                        >
                                            <FiX size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* Buyer list */}
                                <div
                                    role="listbox"
                                    aria-label="Select buyer"
                                    className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1"
                                >
                                    {buyers.length === 0 ? (
                                        <p className="mb-0 px-3 py-6 text-center text-sm text-[#62748E]">No buyer matches your search.</p>
                                    ) : (
                                        buyers.map((u) => {
                                            const selected = String(u.id) === buyerId;

                                            return (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={selected}
                                                    onClick={() => setBuyerId(String(u.id))}
                                                    className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition ${
                                                        selected ? "bg-orange-50 ring-1 ring-[#E87722]" : "hover:bg-gray-50"
                                                    }`}
                                                >
                                                    <span
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase ${
                                                            selected ? "bg-[#E87722] text-white" : "bg-orange-100 text-[#E87722]"
                                                        }`}
                                                    >
                                                        {(u.name || u.email || "?").trim().charAt(0)}
                                                    </span>

                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-sm font-semibold text-[#1A1F36]">{u.name || "-"}</span>
                                                        <span className="block truncate text-xs text-[#62748E]">
                                                            {[u.email, u.phone].filter(Boolean).join(" · ") || "-"}
                                                        </span>
                                                    </span>

                                                    {u.city && (
                                                        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[#283A86] sm:flex">
                                                            <FiMapPin size={10} /> {u.city}
                                                        </span>
                                                    )}

                                                    <span
                                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                                            selected ? "border-[#E87722] bg-[#E87722] text-white" : "border-gray-300"
                                                        }`}
                                                        aria-hidden="true"
                                                    >
                                                        {selected && <FiCheck size={12} />}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>

                                {/* Selected buyer summary */}
                                {selectedBuyer && (
                                    <p className="mb-0 mt-2 flex items-center gap-1.5 text-xs text-[#62748E]">
                                        <FiCheck className="text-[#E87722]" size={13} />
                                        Selected: <span className="font-semibold text-[#1A1F36]">{selectedBuyer.name || selectedBuyer.email}</span>
                                    </p>
                                )}
                            </div>
                        );
                    })()}

                    <p className="mb-0 text-xs text-[#62748E]">
                        Excel (.xlsx) opens with formatting in Excel / Google Sheets; CSV works everywhere. The download icon in a buyer&apos;s row gives a quick CSV.
                    </p>
                </div>
            </Tmodal>

            {/* Auto Admin Role Modal */}
            <Tmodal
                isOpen={autoRoleOpen}
                onClose={() => !modalSaving && setAutoRoleOpen(false)}
                size="lg"
                title="Auto Admin Role (Dashboard Access)"
                footer={modalFooter(() => setAutoRoleOpen(false), handleAutoRoleSave)}
            >
                <div className="space-y-4">
                    {modalError && (
                        <p className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {modalError}
                        </p>
                    )}

                    {/* ON / OFF switch */}
                    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-gray-200 p-4">
                        <span>
                            <span className="block text-sm font-semibold text-[#001737]">
                                Assign admin role automatically by role
                            </span>
                            <span className="mt-1 block text-xs leading-5 text-[#62748E]">
                                When ON, every new seller / broker (register, Google login, or role changed by admin)
                                gets the admin role picked below, so their dashboard opens right away.
                            </span>
                        </span>
                        <span className="relative mt-0.5 inline-flex shrink-0 items-center">
                            <input
                                type="checkbox"
                                className="peer sr-only"
                                checked={autoRoleForm.enabled}
                                onChange={(e) => setAutoRoleForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                            />
                            <span className="h-6 w-11 rounded-full bg-gray-300 transition peer-checked:bg-[#E87722]" />
                            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
                        </span>
                    </label>

                    {/* Role -> admin role */}
                    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${autoRoleForm.enabled ? "" : "pointer-events-none opacity-50"}`}>
                        {[
                            { key: "seller_role_id", role: "seller", label: "Seller gets" },
                            { key: "broker_role_id", role: "broker", label: "Broker gets" },
                        ].map((item) => (
                            <div key={item.key}>
                                <label htmlFor={`auto_${item.key}`} className={labelClass}>
                                    {item.label}
                                </label>
                                <select
                                    id={`auto_${item.key}`}
                                    value={autoRoleForm[item.key]}
                                    onChange={(e) => setAutoRoleForm((prev) => ({ ...prev, [item.key]: e.target.value }))}
                                    className={inputClass}
                                >
                                    <option value="">Not assigned (dashboard locked)</option>
                                    {adminRoles.map((role) => (
                                        <option key={role.id} value={role.id} disabled={!role.is_active}>
                                            {role.name}{role.is_active ? "" : " (inactive)"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ))}
                    </div>

                    {/* Existing users without an admin role */}
                    {autoRoleForm.enabled && (waitingCount("seller") > 0 || waitingCount("broker") > 0) && (
                        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3">
                            <input
                                type="checkbox"
                                checked={autoRoleForm.apply_existing}
                                onChange={(e) => setAutoRoleForm((prev) => ({ ...prev, apply_existing: e.target.checked }))}
                                className="mt-0.5 h-4 w-4 accent-[#E87722]"
                            />
                            <span className="text-sm text-[#9a4a10]">
                                Also assign to existing users without an admin role
                                ({waitingCount("seller")} seller{waitingCount("seller") === 1 ? "" : "s"},{" "}
                                {waitingCount("broker")} broker{waitingCount("broker") === 1 ? "" : "s"})
                            </span>
                        </label>
                    )}

                    <p className="mb-0 text-xs text-[#62748E]">
                        Users who already have an admin role are not changed. Staff always gets a role from Add Staff User.
                        {adminRoles.length === 0 && (
                            <>
                                {" "}No admin role yet.{" "}
                                <Link href="/admin/role/roleList" className="text-xs text-[#E87722]">
                                    Create one in Roles & Permissions
                                </Link>
                            </>
                        )}
                    </p>
                </div>
            </Tmodal>

            {/* Add Staff Modal */}
            <Tmodal
                isOpen={staffModalOpen}
                onClose={() => !modalSaving && setStaffModalOpen(false)}
                size="lg"
                title="Add Staff User"
                footer={modalFooter(() => setStaffModalOpen(false), handleStaffSave)}
            >
                <div className="space-y-4">
                    {modalError && (
                        <p className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {modalError}
                        </p>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[
                            { name: "name", label: "Name", placeholder: "Enter name" },
                            { name: "email", label: "Email", type: "email", placeholder: "Enter email" },
                            { name: "phone", label: "Phone", type: "tel", placeholder: "Enter phone" },
                        ].map((field) => (
                            <div key={field.name}>
                                <label htmlFor={`new_staff_${field.name}`} className={labelClass}>
                                    {field.label}<span className="ml-1 text-red-500">*</span>
                                </label>
                                <input
                                    id={`new_staff_${field.name}`}
                                    type={field.type || "text"}
                                    value={staffForm[field.name]}
                                    onChange={(e) => setStaffForm((prev) => ({ ...prev, [field.name]: e.target.value }))}
                                    placeholder={field.placeholder}
                                    autoComplete={field.name === "password" ? "new-password" : "off"}
                                    className={inputClass}
                                />
                            </div>
                        ))}
                        <StrongPasswordInput
                            id="new_staff_password"
                            value={staffForm.password}
                            onChange={(password) => setStaffForm((prev) => ({ ...prev, password }))}
                            inputClass={inputClass}
                            labelClass={labelClass}
                        />
                    </div>

                    {adminRoleSelect(staffForm.admin_role_id, (e) =>
                        setStaffForm((prev) => ({ ...prev, admin_role_id: e.target.value }))
                    )}
                </div>
            </Tmodal>

            <Tmodal
                isOpen={deleteModalOpen}
                onClose={() => {
                    if (!deleteLoading) {
                        setDeleteModalOpen(false);
                        setSelectedUser(null);
                    }
                }}
                title={showDeleted ? "Permanently Delete User" : "Delete User"}
                footer={
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setDeleteModalOpen(false);
                                setSelectedUser(null);
                            }}
                            disabled={deleteLoading}
                            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700"
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            onClick={handleDeleteConfirm}
                            disabled={deleteLoading}
                            className={`px-4 py-2 rounded-lg text-white flex items-center gap-2
                            ${showDeleted ? "bg-red-600" : "bg-[rgb(232,119,34)]"}`}
                        >
                            {deleteLoading ? (
                                <>
                                    <Spinner size="sm" color="white" />
                                    Deleting...
                                </>
                            ) : (
                                "Confirm"
                            )}
                        </button>
                    </div>
                }
            >
                <p className="text-gray-600">
                    Are you sure you want to {showDeleted ? "permanently delete" : "delete"}{" "}
                    <span className="font-semibold text-gray-900">
                        {selectedUser?.name}
                    </span>
                    ?
                </p>

                {!showDeleted && MODERATED_ROLES.includes(selectedUser?.role) && (
                    <p className="mt-3 text-sm text-[#62748E]">
                        They will be logged out and their properties hidden from the website.
                        You can restore the account from Deleted Users.
                    </p>
                )}

                {showDeleted && (
                    <p className="mt-3 text-sm text-red-600">
                        This cannot be undone. The user and all related data
                        (properties, images, login sessions, OTPs) will be removed.
                    </p>
                )}
            </Tmodal>
        </div>
    );
      
}
