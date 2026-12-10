import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const lockupSvg = fs.readFileSync(
    path.join(process.cwd(), "public", "brand", "logo-lockup.svg"),
    "utf8"
  );
  const lockupDataUri = `data:image/svg+xml;base64,${Buffer.from(lockupSvg, "utf8").toString(
    "base64"
  )}`;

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
        <div style={{ display: "flex", alignItems: "center" }}>
          <img src={lockupDataUri} alt="BatchBook" width={274} height={64} />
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
          BatchBook • Multi-tenant college management &amp; LKR billing
        </div>
      </div>
    ),
    { ...size }
  );
}
