/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
      remotePatterns: [
        {
          protocol: "https",
          hostname: "encrypted-tbn0.gstatic.com",
        },
      ],
    },

    // Contact Us moved to /web/contactUs: old links, emails and Google results still work
    async redirects() {
      return [{ source: "/user/cms/contactUs", destination: "/web/contactUs", permanent: true }];
    },

    // Admin panel URL by logged in role (same /admin pages):
    // /seller/dashboard, /broker/blog/blogList, /staff/... -> /admin/...
    async rewrites() {
      return {
        beforeFiles: ["seller", "broker", "staff"].flatMap((prefix) => [
          { source: `/${prefix}`, destination: "/admin/dashboard" },
          { source: `/${prefix}/:path*`, destination: "/admin/:path*" },
        ]),
      };
    },
  };

  module.exports = nextConfig;
