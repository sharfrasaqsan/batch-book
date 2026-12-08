export interface SiteConfig {
  siteUrl: string;
  productName: string;
  contactWhatsapp: string;
  contactPhone: string;
  contactEmail: string;
  supabaseRegion: string;
}

export function getSiteConfig(): SiteConfig {
  const rawUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tutorial-college-manager.vercel.app").trim();
  const siteUrl = rawUrl.replace(/\/+$/, "");

  return {
    siteUrl,
    productName: (process.env.NEXT_PUBLIC_PRODUCT_NAME || "Tutorial College Manager").trim(),
    contactWhatsapp: (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || "94751230001").trim(),
    contactPhone: (process.env.NEXT_PUBLIC_CONTACT_PHONE || "0751230001").trim(),
    contactEmail: (process.env.NEXT_PUBLIC_CONTACT_EMAIL || "sharfrasaqsan@gmail.com").trim(),
    supabaseRegion: (process.env.NEXT_PUBLIC_SUPABASE_REGION || "Asia Pacific (Singapore / Mumbai)").trim(),
  };
}

export function getDemoWhatsAppUrl(config: SiteConfig = getSiteConfig()): string | null {
  const digits = config.contactWhatsapp.replace(/[^\d]/g, "");
  if (!digits) return null;
  const text = `Hi, I would like a demo of ${config.productName} for my tutorial college.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
