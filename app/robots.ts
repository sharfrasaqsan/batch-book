import type { MetadataRoute } from "next";
import { getSiteConfig } from "../content/site";

export default function robots(): MetadataRoute.Robots {
  const { siteUrl } = getSiteConfig();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/si", "/ta", "/terms", "/privacy"],
        disallow: [
          "/dashboard",
          "/owner",
          "/teacher",
          "/platform",
          "/api",
          "/auth",
          "/choose-college",
          "/reset-password",
          "/login",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
