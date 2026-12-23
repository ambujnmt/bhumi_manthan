// Admin panel APIs (/api/admin/*) - need the logged-in admin token
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
import Cookies from "js-cookie";

// bhumi-getallusers
export const getUsers = async (deleted = false) => {
  try {
    const token = Cookies.get("accessToken");

    const res = await fetch(`${BASE_URL}admin/users/all${deleted ? "?deleted=1" : ""}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();

    return data;
  } catch (error) {
    console.error("Users fetch error:", error);

    return {
      status: false,
      users: [],
    };
  }
};

// bhumi-user-detail
export const getUserDetail = async (id) => {
  try {
    const token = Cookies.get("accessToken");

    const res = await fetch(
      `${BASE_URL}admin/users/detail/${id}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    const data = await res.json();

    return data;
  } catch (error) {
    console.error("User detail fetch error:", error);

    return {
      status: false,
      data: {
        user: null,
      },
    };
  }
};

// bhumi--user--update
export const updateUser = async (id, payload) => {
  try {
    const token = Cookies.get("accessToken");

    const res = await fetch(`${BASE_URL}admin/users/update/${id}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: payload,
    });

    const data = await res.json().catch(() => ({}));

    // 422 etc.: real reason + field errors back to the form (no throw / console.error:
    // that opens the Next dev error overlay)
    if (!res.ok) {
      return {
        status: false,
        message: data?.message || "Failed to update user.",
        errors: data?.errors || {},
      };
    }

    return data;
  } catch (error) {
    return {
      status: false,
      message: error?.message || "Network error. Please try again.",
      errors: {},
    };
  }
};

// Delete User
export const deleteUser = async (userId) => {
  try {
    const token = Cookies.get("accessToken");

    const response = await fetch(
      `${BASE_URL}admin/users/delete/${userId}`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    return data;
  } catch (error) {
    console.error("Delete user API error:", error);
    throw error;
  }
};

// Permanent Delete User (with all related data)
export const permanentDeleteUser = async (userId) => {
  try {
    const token = Cookies.get("accessToken");

    const response = await fetch(
      `${BASE_URL}admin/users/permanent-delete/${userId}`,
      {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    return data;
  } catch (error) {
    console.error("Permanent delete user API error:", error);
    throw error;
  }
};

// bhumi- create property
export async function createProperty(formData) {
    try {
        const token =
            Cookies.get("accessToken") ||
            Cookies.get("token");

        if (!token) {
            throw new Error("Authentication token not found. Please log in again.");
        }

        const response = await fetch(
            `${BASE_URL}admin/properties/add`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.status !== true) {
            const validationErrors = result.errors
                ? Object.values(result.errors).flat().join(" ")
                : "";

            throw new Error(
                validationErrors ||
                result.message
            );
        }

        return result;
    } catch (error) {
        throw new Error(
            error.message
        );
    }
}

// bhumi-admin-property-list (active + inactive), one page at a time
export const getAdminProperties = async ({ deleted = false, page = 1, perPage = 30, search = "" } = {}) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  // compact=1: list cards only (no description / SEO text / gallery) -> faster load
  const params = new URLSearchParams({ compact: "1", page: String(page), per_page: String(perPage) });
  if (deleted) params.set("deleted", "1");
  if (search) params.set("search", search);

  const response = await fetch(`${BASE_URL}admin/properties/all?${params}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-property-detail (admin)
export const getPropertyDetail = async (propertyId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(
    `${BASE_URL}admin/properties/detail/${propertyId}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message
    );
  }

  return data;
};

// bhumi-property-update
export const updateProperty = async (propertyId, formData) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response
    = await fetch(`${BASE_URL}admin/properties/update/${propertyId}`,

      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        }, body: formData,
      });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // show field errors (e.g. "image must be 200 KB or smaller") instead of "Validation failed."
    const validationErrors = data?.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data?.message);
  }

  return data;
};

// bhumi-property-geocode (latitude/longitude from address)
export const geocodeAddress = async ({ location, city, state }) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const params = new URLSearchParams({ location, city, state });

  const response = await fetch(
    `${BASE_URL}admin/properties/geocode?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-property-soft-delete
export const deleteProperty = async (propertyId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(
    `${BASE_URL}admin/properties/delete/${propertyId}`,
    {
      method: "DELETE",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-banner-list (active + inactive)
export const getAdminBanners = async () => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/banners/all`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-banner-create / update (formData)
export const saveBanner = async (formData, bannerId = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const url = bannerId
    ? `${BASE_URL}admin/banners/update/${bannerId}`
    : `${BASE_URL}admin/banners/add`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-banner-delete
export const deleteBanner = async (bannerId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/banners/delete/${bannerId}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// Query of a paged admin list: ?page=1&per_page=30&search=... (empty values are left out)
const pageQuery = ({ page = 1, perPage = 30, ...filters } = {}) => {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  });

  return `?${params}`;
};

// bhumi-admin-project-detail
export const getAdminProjectDetail = async (projectId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/projects/detail/${projectId}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-project-list ({ page, perPage, search })
export const getAdminProjects = async (query) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/projects/all${pageQuery(query)}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-project-create / update (formData)
export const saveProject = async (formData, projectId = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const url = projectId
    ? `${BASE_URL}admin/projects/update/${projectId}`
    : `${BASE_URL}admin/projects/add`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-project-delete
export const deleteProject = async (projectId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/projects/delete/${projectId}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-blog-list ({ page, perPage, search })
export const getAdminBlogs = async (query) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/blogs/all${pageQuery(query)}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-blog-detail
export const getAdminBlogDetail = async (blogId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/blogs/detail/${blogId}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-blog-create / update (formData)
export const saveBlog = async (formData, blogId = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const url = blogId
    ? `${BASE_URL}admin/blogs/update/${blogId}`
    : `${BASE_URL}admin/blogs/add`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-blog-delete
export const deleteBlog = async (blogId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/blogs/delete/${blogId}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-location (type = "states" | "cities")
export const getAdminLocations = async (type) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${type}/all`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-location-create / update (type = "states" | "cities")
export const saveLocation = async (type, formData, id = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const url = id
    ? `${BASE_URL}admin/${type}/update/${id}`
    : `${BASE_URL}admin/${type}/add`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-location-delete (type = "states" | "cities")
export const deleteLocation = async (type, id) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${type}/delete/${id}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-footer-settings
export const getAdminFooter = async () => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/footer`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-footer-update (formData: data JSON, logo, remove_logo)
export const saveFooter = async (formData) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/footer`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-about-settings
export const getAdminAbout = async () => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/about`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-about-update (formData: data JSON, image, remove_image, or reset=1)
export const saveAbout = async (formData) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/about`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-cms-page-update (key = privacy_policy | terms_conditions)
export const savePageSetting = async (key, payload) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/page/${key}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-faqs-update (faqs: [{ question, answer, status }])
export const saveFaqs = async (faqs) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/faqs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ faqs }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-header-logo-update (formData: logo or remove_logo=1)
export const saveHeaderLogo = async (formData) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/settings/header`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message);
  }

  return data;
};

// bhumi-admin-inbox (type = "contact-messages" | "enquiries": pass { page, perPage, search, is_read };
// "event-enquiries" | "subscribers": full list, no query)
export const getAdminInbox = async (type, query) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${type}/all${query ? pageQuery(query) : ""}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-inbox-read (mark read / unread)
export const markInboxRead = async (type, id, isRead = true) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${type}/read/${id}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ is_read: isRead }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-inbox-delete
export const deleteInboxItem = async (type, id) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${type}/delete/${id}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-inbox-counts (sidebar Messages box)
export const getInboxCounts = async () => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/inbox/counts`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-dashboard (stat cards, chart, recent lists)
export const getDashboard = async (year) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(
    `${BASE_URL}admin/dashboard${year ? `?year=${encodeURIComponent(year)}` : ""}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-cities-by-state (property form City dropdown)
export const getAdminCitiesByState = async (stateId) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(
    `${BASE_URL}admin/cities/all?state=${encodeURIComponent(stateId)}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-localities (property form Locality / Sector suggestions)
// source = "saved" (localities table, fast) | "online" (OpenStreetMap) | "" (both)
// signal = AbortController signal to cancel old request while typing
export const getAdminLocalities = async (cityId, search = "", source = "", signal) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const params = new URLSearchParams({ city_id: cityId, search });

  if (source) {
    params.set("source", source);
  }

  const response = await fetch(
    `${BASE_URL}admin/localities?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message);
  }

  return data;
};

// bhumi-admin-json-request (roles + staff)
const adminJsonRequest = async (path, method = "GET", body) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors
      ? Object.values(data.errors).flat().join(" ")
      : "";

    throw new Error(validationErrors || data.message || "Something went wrong.");
  }

  return data;
};

// bhumi-admin-roles (list + permission modules)
export const getAdminRoles = () => adminJsonRequest("roles/all");

// bhumi-admin-role-save
export const saveAdminRole = (payload, roleId = null) =>
  adminJsonRequest(roleId ? `roles/update/${roleId}` : "roles/add", "POST", payload);

// bhumi-admin-auto-role: admin role given automatically to new sellers / brokers by their role
export const getAutoAdminRole = () => adminJsonRequest("roles/auto-assign");

// payload: { enabled, seller_role_id, broker_role_id, apply_existing }
export const saveAutoAdminRole = (payload) => adminJsonRequest("roles/auto-assign", "POST", payload);

// bhumi-admin-role-delete
export const deleteAdminRole = (roleId) => adminJsonRequest(`roles/delete/${roleId}`, "DELETE");

// bhumi-admin-staff
export const getAdminStaff = () => adminJsonRequest("staff/all");

// bhumi-admin-staff-save
export const saveAdminStaff = (payload, staffId = null) =>
  adminJsonRequest(staffId ? `staff/update/${staffId}` : "staff/add", "POST", payload);

// bhumi-admin-staff-delete
export const deleteAdminStaff = (staffId) => adminJsonRequest(`staff/delete/${staffId}`, "DELETE");

// bhumi-admin-seo (type = "properties" / "blogs")
export const getSeoItems = (type) => adminJsonRequest(`seo/${type}`);

export const saveSeoItem = (type, id, payload) =>
  adminJsonRequest(`seo/${type}/update/${id}`, "POST", payload);

// bhumi-admin-youtuber-videos
export const getAdminYoutuberVideos = () => adminJsonRequest("youtuber-videos/all");

export const deleteYoutuberVideo = (id) => adminJsonRequest(`youtuber-videos/delete/${id}`, "DELETE");

// formData: youtuber_name, title, video or video_url, thumbnail, sort_order, is_active
export const saveYoutuberVideo = async (formData, id = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/youtuber-videos/${id ? `update/${id}` : "add"}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    const validationErrors = data.errors ? Object.values(data.errors).flat().join(" ") : "";

    throw new Error(validationErrors || data.message || "Something went wrong.");
  }

  return data;
};

// bhumi-admin-ads (website ads, any placement) -> { ads, placements }
export const getAdminAds = () => adminJsonRequest("ads/all");

export const deleteAd = (id) => adminJsonRequest(`ads/delete/${id}`, "DELETE");

// formData: placement, one of image | video | video_url, sort_order, is_active
export const saveAd = async (formData, id = null) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}admin/ads/${id ? `update/${id}` : "add"}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    // Laravel 413 / PHP upload limit -> no JSON
    if (response.status === 413) throw new Error("File is too large to upload.");

    const validationErrors = data.errors ? [...new Set(Object.values(data.errors).flat())].join(" ") : "";
    throw new Error(validationErrors || data.message || "Something went wrong.");
  }

  return data;
};

// bhumi-admin-buyer-export
// Cities that have buyers (profile city + property activity), with counts
export const getBuyerCities = () => adminJsonRequest("buyers/cities");

// Downloads the buyers CSV. params: { user_id } | { city } | { cities: [] } | {} (all buyers)
// params: { city?, cities?, user_id?, format?: "csv" | "xlsx" (Excel) }
export const downloadBuyersCsv = async (params = {}) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((item) => search.append(`${key}[]`, item));
    else if (value !== undefined && value !== null && value !== "") search.append(key, value);
  });
  const query = search.toString();

  const response = await fetch(`${BASE_URL}admin/buyers/export${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: {
      Accept: "text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Download failed. Please try again.");
  }

  // buyers[-id][-city]-YYYY-MM-DD.csv|.xlsx (Content-Disposition is not readable cross-origin)
  const slug = (text) => String(text).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const fileName = [
    "buyers",
    params.user_id && String(params.user_id),
    params.city && slug(params.city),
    params.cities?.length === 1 && slug(params.cities[0]),
    params.cities?.length > 1 && `${params.cities.length}-cities`,
    new Date().toISOString().slice(0, 10),
  ].filter(Boolean).join("-") + (params.format === "xlsx" ? ".xlsx" : ".csv");

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return fileName;
};

// bhumi-admin-plan-orders (cash / offline plan payments + cash flow)
// filters: { status, method, from, to }
export const getAdminPlanOrders = (filters = {}) => {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();

  return adminJsonRequest(`plan-orders/all${query ? `?${query}` : ""}`);
};

export const getPlanOrderOptions = () => adminJsonRequest("plan-orders/options");

// { user_id, plan_id, amount?, payment_method, payment_reference?, paid_at?, admin_note? }
export const recordPlanPayment = (payload) => adminJsonRequest("plan-orders/add", "POST", payload);

// { payment_method, payment_reference?, paid_at?, admin_note? }
export const markPlanOrderPaid = (id, payload) => adminJsonRequest(`plan-orders/mark-paid/${id}`, "POST", payload);

export const cancelAdminPlanOrder = (id, payload = {}) => adminJsonRequest(`plan-orders/cancel/${id}`, "POST", payload);

// bhumi-admin-featured-agents (home "Top Rated Sellers & Brokers": paid featured slots)
// status: live | scheduled | pending | paused | expired | cancelled
export const getFeaturedAgents = (status = "") =>
  adminJsonRequest(`featured-agents/all${status ? `?status=${encodeURIComponent(status)}` : ""}`);

export const getFeaturedAgentOptions = () => adminJsonRequest("featured-agents/options");

// { agent_key, starts_at, ends_at, amount, sort_order?, admin_note?, payment_received, payment_method?, payment_reference?, paid_at? }
export const addFeaturedAgent = (payload) => adminJsonRequest("featured-agents/add", "POST", payload);

// { starts_at, ends_at, sort_order?, amount? (pending only), admin_note? }
export const updateFeaturedAgent = (id, payload) => adminJsonRequest(`featured-agents/update/${id}`, "POST", payload);

// { payment_method, payment_reference?, paid_at?, admin_note? }
export const markFeaturedAgentPaid = (id, payload) => adminJsonRequest(`featured-agents/mark-paid/${id}`, "POST", payload);

export const cancelFeaturedAgent = (id, payload = {}) => adminJsonRequest(`featured-agents/cancel/${id}`, "POST", payload);

// Pause / resume a paid slot
// Renew a paid booking: { starts_at, ends_at, amount, payment_method, payment_reference?, paid_at?, admin_note? }
export const renewFeaturedAgent = (id, payload) => adminJsonRequest(`featured-agents/renew/${id}`, "POST", payload);

export const toggleFeaturedAgent = (id) => adminJsonRequest(`featured-agents/toggle/${id}`, "POST");

export const deleteFeaturedAgent = (id) => adminJsonRequest(`featured-agents/delete/${id}`, "DELETE");

// { mode: auto | featured_first | featured_only, price_per_month }
export const saveFeaturedAgentSettings = (payload) => adminJsonRequest("featured-agents/settings", "POST", payload);

// Featured Requests (sellers / brokers asking to be featured)
// status: pending | approved | rejected | withdrawn | all
export const getFeaturedRequests = (status = "pending") =>
  adminJsonRequest(`featured-requests/all?status=${encodeURIComponent(status)}`);

// { starts_at, ends_at, amount, sort_order?, admin_note?, payment_received, payment_method?, payment_reference?, paid_at? }
export const approveFeaturedRequest = (id, payload) => adminJsonRequest(`featured-requests/approve/${id}`, "POST", payload);

// { admin_note } (reason, shown to the seller / broker)
export const rejectFeaturedRequest = (id, payload) => adminJsonRequest(`featured-requests/reject/${id}`, "POST", payload);

// Seller / broker panel "Get Featured"
export const getMyFeatured = () => adminJsonRequest("my-featured");

// { starts_at, days: 30 | 90 | 180 | 365, note? }
export const sendFeaturedRequest = (payload) => adminJsonRequest("my-featured/request", "POST", payload);

export const withdrawFeaturedRequest = (id) => adminJsonRequest(`my-featured/withdraw/${id}`, "POST");

// bhumi-admin-property-requests (seller / broker properties waiting for approval)
// status: pending | changes_requested | rejected | approved
export const getPropertyRequests = (status = "pending") =>
  adminJsonRequest(`property-requests/all?status=${encodeURIComponent(status)}`);

export const approvePropertyRequest = (propertyId, note = "") =>
  adminJsonRequest(`property-requests/approve/${propertyId}`, "POST", { note });

export const rejectPropertyRequest = (propertyId, note) =>
  adminJsonRequest(`property-requests/reject/${propertyId}`, "POST", { note });

export const requestPropertyChanges = (propertyId, note) =>
  adminJsonRequest(`property-requests/request-changes/${propertyId}`, "POST", { note });

// Project Requests (seller / broker projects waiting for approval)
export const getProjectRequests = (status = "pending") =>
  adminJsonRequest(`project-requests/all?status=${encodeURIComponent(status)}`);

export const approveProjectRequest = (projectId, note = "") =>
  adminJsonRequest(`project-requests/approve/${projectId}`, "POST", { note });

export const rejectProjectRequest = (projectId, note) =>
  adminJsonRequest(`project-requests/reject/${projectId}`, "POST", { note });

export const requestProjectChanges = (projectId, note) =>
  adminJsonRequest(`project-requests/request-changes/${projectId}`, "POST", { note });

// Event Requests (seller / broker events waiting for approval)
export const getEventRequests = (status = "pending") =>
  adminJsonRequest(`event-requests/all?status=${encodeURIComponent(status)}`);

export const approveEventRequest = (eventId, note = "") =>
  adminJsonRequest(`event-requests/approve/${eventId}`, "POST", { note });

export const rejectEventRequest = (eventId, note) =>
  adminJsonRequest(`event-requests/reject/${eventId}`, "POST", { note });

export const requestEventChanges = (eventId, note) =>
  adminJsonRequest(`event-requests/request-changes/${eventId}`, "POST", { note });

// Blog Requests (seller / broker blogs waiting for approval)
export const getBlogRequests = (status = "pending") =>
  adminJsonRequest(`blog-requests/all?status=${encodeURIComponent(status)}`);

export const approveBlogRequest = (blogId, note = "") =>
  adminJsonRequest(`blog-requests/approve/${blogId}`, "POST", { note });

export const rejectBlogRequest = (blogId, note) =>
  adminJsonRequest(`blog-requests/reject/${blogId}`, "POST", { note });

export const requestBlogChanges = (blogId, note) =>
  adminJsonRequest(`blog-requests/request-changes/${blogId}`, "POST", { note });

// Sidebar badges: { property_requests, project_requests, event_requests, blog_requests } pending counts (null = no access)
export const getApprovalCounts = () => adminJsonRequest("approval-counts");

// bhumi-my-notifications (logged in user: property approved / rejected / changes requested)
const userJsonRequest = async (path, method = "GET") => {
  const token = Cookies.get("accessToken") || Cookies.get("token");

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.status !== true) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
};

export const getMyNotifications = (limit = 20) => userJsonRequest(`notifications?limit=${limit}`);

// bhumi-broadcasts (admin: message + properties to sellers / brokers / buyers / subscribers)
export const getBroadcasts = () => adminJsonRequest("broadcasts/all");

export const searchBroadcastProperties = (search = "") =>
  adminJsonRequest(`broadcasts/properties?search=${encodeURIComponent(search)}`);

export const sendBroadcast = (payload) => adminJsonRequest("broadcasts/send", "POST", payload);

export const sendBroadcastTest = (payload) => adminJsonRequest("broadcasts/test", "POST", payload);

export const deleteBroadcast = (id) => adminJsonRequest(`broadcasts/delete/${id}`, "DELETE");

export const markNotificationRead = (id) => userJsonRequest(`notifications/read/${id}`, "POST");

export const markAllNotificationsRead = () => userJsonRequest("notifications/read-all", "POST");

// bhumi-admin-user-moderation (seller / broker): block (temporary) / ban (permanent) / restore deleted
// blocked_until: "YYYY-MM-DDTHH:mm" India time, empty = until unblocked
export const blockUser = (userId, reason, blockedUntil = "") =>
  adminJsonRequest(`users/block/${userId}`, "POST", { reason, blocked_until: blockedUntil || null });

export const unblockUser = (userId) => adminJsonRequest(`users/unblock/${userId}`, "POST");

export const banUser = (userId, reason) => adminJsonRequest(`users/ban/${userId}`, "POST", { reason });

export const unbanUser = (userId) => adminJsonRequest(`users/unban/${userId}`, "POST");

export const restoreUser = (userId) => adminJsonRequest(`users/restore/${userId}`, "POST");

// bhumi-admin-reviews (buyer ratings of sellers / brokers): status = pending | approved | rejected
export const getAdminReviews = (status = "pending") =>
  adminJsonRequest(`reviews/all?status=${encodeURIComponent(status)}`);

export const approveReview = (reviewId) => adminJsonRequest(`reviews/approve/${reviewId}`, "POST", {});

export const rejectReview = (reviewId, note = "") => adminJsonRequest(`reviews/reject/${reviewId}`, "POST", { note });

export const deleteReview = (reviewId) => adminJsonRequest(`reviews/delete/${reviewId}`, "DELETE");

// bhumi-admin-leads (property / project enquiry + seller / broker "Get Number")
// query: { page, perPage, q + the filters of downloadLeads }
export const getAdminLeads = (query) => adminJsonRequest(`leads/all${pageQuery(query)}`);

export const updateLeadStatus = (leadId, status) => adminJsonRequest(`leads/status/${leadId}`, "POST", { status });

// Every lead the filters match. filters: same as the list, + max_id of the list
export const updateAllLeadStatus = (newStatus, filters) =>
  adminJsonRequest("leads/status-all", "POST", { ...filters, new_status: newStatus });

export const deleteLead = (leadId) => adminJsonRequest(`leads/delete/${leadId}`, "DELETE");

// bhumi-admin-lead-sales (sell leads to sellers / brokers + revenue)
export const getLeadSaleOptions = () => adminJsonRequest("lead-sales/options");

export const saveLeadPrices = (prices) => adminJsonRequest("lead-sales/prices", "POST", { prices });

// payload: { buyer_id, amount, payment_status: "paid" | "pending", payment_method, payment_reference, note }
export const sellLead = (leadId, payload) => adminJsonRequest(`lead-sales/sell/${leadId}`, "POST", payload);

export const getLeadSales = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();

  return adminJsonRequest(`lead-sales/all${query ? `?${query}` : ""}`);
};

export const markLeadSalePaid = (saleId, payload) => adminJsonRequest(`lead-sales/mark-paid/${saleId}`, "POST", payload);

export const cancelLeadSale = (saleId, note = "") => adminJsonRequest(`lead-sales/cancel/${saleId}`, "POST", { note });

// period: daily (year + month) | monthly (year) | yearly
export const getLeadRevenue = ({ period = "daily", year, month } = {}) => {
  const query = new URLSearchParams({ period, ...(year && { year }), ...(month && { month }) }).toString();

  return adminJsonRequest(`lead-sales/revenue?${query}`);
};

// bhumi-admin-lead-sales-export: same filters as the Sales tab
// params: { format: "csv" | "xlsx", status, from, to, q }
export const downloadLeadSales = async (params = {}) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();

  const response = await fetch(`${BASE_URL}admin/lead-sales/export${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: {
      Accept: "text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Download failed. Please try again.");
  }

  const fileName = `lead-sales-${new Date().toISOString().slice(0, 10)}.${params.format === "xlsx" ? "xlsx" : "csv"}`;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return fileName;
};

// bhumi-admin-subscribers-export: CSV / Excel of newsletter subscribers
// params: { format: "csv" | "xlsx", q }
export const downloadSubscribers = async (params = {}) => {
  const token = Cookies.get("accessToken") || Cookies.get("token");
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();

  const response = await fetch(`${BASE_URL}admin/subscribers/export${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: {
      Accept: "text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Download failed. Please try again.");
  }

  const fileName = `subscribers-${new Date().toISOString().slice(0, 10)}.${params.format === "xlsx" ? "xlsx" : "csv"}`;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return fileName;
};

// bhumi-admin-property-trash: restore a deleted property / delete it for good
export const restoreProperty = (propertyId) => adminJsonRequest(`properties/restore/${propertyId}`, "POST");

export const permanentDeleteProperty = (propertyId) => adminJsonRequest(`properties/permanent-delete/${propertyId}`, "DELETE");

// bhumi-admin-leads-export: CSV / Excel with the Leads page filters
// params: { format: "csv" | "xlsx", type, status, period: today|month|year|custom, from, to, q,
//   state, city, category, property_type, listing_type, unique, max_id (newest lead of the list),
//   selling: sold_to_id | sold_to_name, sold_to_phone, sale_amount, sale_note;  export_id = download a sold file again }
// fileLabel: buyer name for the file name
export const downloadLeads = async (params = {}, fileLabel = "") => {
  const token = Cookies.get("accessToken") || Cookies.get("token");
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "" && value !== "all")
  );
  const headers = {
    Accept: "text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json",
    Authorization: `Bearer ${token}`,
  };

  // POST: selling saves a record, and buyer details stay out of the URL
  const response = await fetch(`${BASE_URL}admin/leads/export`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(clean),
    cache: "no-store",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Download failed. Please try again.");
  }

  // Server name when readable (sold file: leads-rahul-estates-LD-20261210-0003.xlsx), else built here
  const serverName = /filename="?([^";]+)"?/i.exec(response.headers.get("Content-Disposition") || "")?.[1];
  const buyerSlug = String(fileLabel || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const fileName =
    serverName ||
    `leads${buyerSlug ? `-${buyerSlug}` : params.period && params.period !== "all" ? `-${params.period}` : ""}-${new Date().toISOString().slice(0, 10)}.${params.format === "xlsx" ? "xlsx" : "csv"}`;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return fileName;
};

// Leads data sold as downloads (who got which leads)
export const getLeadExports = () => adminJsonRequest("leads/exports");

// Delete one "data sold" record (the leads stay)
export const deleteLeadExport = (id) => adminJsonRequest(`leads/exports/${id}`, "DELETE");

// bhumi-admin-property-badges (Card Badge master)
export const getAdminPropertyBadges = () => adminJsonRequest("property-badges/all");

// payload: { name, sort_order?, is_active? }
export const saveAdminPropertyBadge = (payload, id = null) =>
  adminJsonRequest(id ? `property-badges/update/${id}` : "property-badges/add", "POST", payload);

export const deleteAdminPropertyBadge = (id) => adminJsonRequest(`property-badges/delete/${id}`, "DELETE");
