import type { MetadataRoute } from "next";
import { getSiteConfig } from "../content/site";

export default function robots(): MetadataRoute.Robots {
  const { siteUrl } = getSiteConfig();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/features",
          "/pricing",
          "/guide",
          "/security",
          "/demo",
          "/contact",
          "/terms",
          "/privacy",
        ],
        disallow: [
          "/dashboard",
          "/owner",
          "/teacher",
          "/platform",
          "/api",
          "/auth",
          "/choose-college",
          "/design",
          "/reset-password",
          "/login",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
