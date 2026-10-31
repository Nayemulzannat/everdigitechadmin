/** @type {import("next").NextConfig} */
const nextConfig = {
  // The admin panel is private: keep every page out of Google (public/robots.txt says the same).
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
};

export default nextConfig;
