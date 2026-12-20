import { ImageResponse } from "next/og";
import { APP_NAME } from "@/lib/utils/app-config";
import { id } from "@/content/id";

export const alt = `${APP_NAME}: ${id.landing.metaTitle}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Hex colors on purpose: the image renderer does not read CSS variables. They match the light theme tokens.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #F3E7D9, #D9BFA8)",
          color: "#684536",
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 600, letterSpacing: -1 }}>{APP_NAME}</div>
        <div style={{ fontSize: 40, marginTop: 24, opacity: 0.8 }}>{id.landing.metaTitle}</div>
      </div>
    ),
    size
  );
}
