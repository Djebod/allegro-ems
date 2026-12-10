/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
  // Login Google lewat domain sendiri (10 Des 2026): halaman "to continue to"
  // menampilkan authDomain. Dengan authDomain = ems.allegro-gc.com, jalur
  // /__/auth dan /__/firebase diteruskan ke handler Firebase yang asli.
  async rewrites() {
    return [
      { source: "/__/auth/:path*", destination: "https://allegro-41370.firebaseapp.com/__/auth/:path*" },
      { source: "/__/firebase/:path*", destination: "https://allegro-41370.firebaseapp.com/__/firebase/:path*" },
    ];
  },
  webpack: (config) => {
    // face-api (TensorFlow.js) memuat pustaka node secara dinamis bila ada;
    // di browser cabang itu tidak pernah jalan. Peringatannya saja yang dibungkam.
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      { module: /@vladmandic\/face-api/, message: /Critical dependency/ },
    ];
    return config;
  },
};

export default nextConfig;
