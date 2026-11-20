import type { NextConfig } from "next";
import { PYME_A_SLUG } from "./src/data/seo/pymes";

const DOMINIO = "https://vantrust.com.co";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Encabezados de seguridad en todo el sitio: nadie puede meter el sitio ni
  // el panel dentro de otra página (clickjacking), el navegador no adivina
  // tipos de archivo y solo se usa HTTPS.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      // El panel es privado: que ningún proxy ni el navegador lo guarden en caché.
      { source: "/panel/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async redirects() {
    return [
      // La política de tratamiento de datos (Ley 1581) vive en una sola página.
      { source: "/politica-de-datos", destination: "/politica-privacidad", permanent: true },

      // Atajos al panel: /admin y /panel/admin (esta última solo tiene acciones).
      { source: "/admin", destination: "/panel", permanent: false },
      { source: "/panel/admin", destination: "/panel", permanent: false },

      // SEO: el dominio de Vercel no debe competir con el dominio final.
      // Solo el host de producción exacto; los previews (*-git-*.vercel.app) siguen funcionando.
      {
        source: "/:path*",
        has: [{ type: "host", value: "vantrust.vercel.app" }],
        destination: `${DOMINIO}/:path*`,
        statusCode: 301 as const,
      },
      // www → raíz, para que exista un solo host canónico.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.vantrust.com.co" }],
        destination: `${DOMINIO}/:path*`,
        statusCode: 301 as const,
      },

      // Productos empresariales que ahora viven en /pymes/* (evita contenido duplicado).
      ...Object.entries(PYME_A_SLUG).map(([poliza, slug]) => ({
        source: `/seguros/${slug}`,
        destination: `/pymes/${poliza}`,
        statusCode: 301 as const,
      })),
    ];
  },
};

export default nextConfig;
