import { ImageResponse } from "next/og";
import { getSiteConfig } from "@/content/site";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const { productName } = getSiteConfig();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          backgroundColor: "#FAF9F6",
          color: "#1C1F23",
          borderTop: "12px solid #1F5C4D",
        }}
      >
        <div
          style={{
            fontSize: 24,
            fontWeight: 600,
            color: "#1F5C4D",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          {productName}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.12 }}>
            Run your tutorial college without the spreadsheets.
          </div>
          <div style={{ fontSize: 28, color: "#5F6670", lineHeight: 1.4 }}>
            Timetables that cannot clash, fees you can track, teacher salaries worked out for you.
          </div>
        </div>
        <div style={{ fontSize: 20, color: "#5F6670" }}>
          Multi-tenant college management • LKR billing &amp; PDFs
        </div>
      </div>
    ),
    { ...size }
  );
}
