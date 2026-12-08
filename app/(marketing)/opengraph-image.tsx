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
          backgroundColor: "#FAF8F3",
          color: "#1B1D2A",
          borderTop: "12px solid #28307A",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="10"
              y="10"
              width="44"
              height="44"
              rx="9"
              stroke="#28307A"
              strokeWidth="4.5"
            />
            <line
              x1="20"
              y1="22"
              x2="44"
              y2="22"
              stroke="#28307A"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <line
              x1="20"
              y1="31.5"
              x2="44"
              y2="31.5"
              stroke="#28307A"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M20 41.5L26 46.5L44 37.5"
              stroke="#B87A0A"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div
            style={{
              fontSize: 26,
              fontWeight: 600,
              color: "#28307A",
              letterSpacing: "0.02em",
            }}
          >
            {productName}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.12 }}>
            Run your tutorial college without the spreadsheets.
          </div>
          <div style={{ fontSize: 28, color: "#5E6070", lineHeight: 1.4 }}>
            Timetables that cannot clash, fees you can track, teacher salaries worked out for you.
          </div>
        </div>
        <div style={{ fontSize: 20, color: "#5E6070" }}>
          Multi-tenant college management • LKR billing &amp; PDFs
        </div>
      </div>
    ),
    { ...size }
  );
}
