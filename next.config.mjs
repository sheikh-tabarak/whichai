import { createRequire } from "module";

const require = createRequire(import.meta.url);
const nextMajor = parseInt(require("next/package.json").version.split(".")[0], 10);
const externalPackages = ["mongodb", "mongoose", "sharp"];

/** @type {import('next').NextConfig} */
const nextConfig = {
    ...(nextMajor >= 15
        ? { serverExternalPackages: externalPackages }
        : { experimental: { serverComponentsExternalPackages: externalPackages } }),
    async redirects() {
        return [{ source: "/newtool", destination: "/submit-a-new-tool", permanent: true }];
    },
    async headers() {
        return [
            {
                source: "/api/:path*",
                headers: [
                    { key: "Access-Control-Allow-Credentials", value: "true" },
                    { key: "Access-Control-Allow-Origin", value: "*" },
                    { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT,OPTIONS" },
                    { key: "Access-Control-Allow-Headers", value: "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, x-admin-api-key, Authorization" },
                ]
            }
        ];
    }
};

export default nextConfig;
