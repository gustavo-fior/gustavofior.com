import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

const MAX_TITLE_LENGTH = 60;

const loadFont = (file: string) =>
  fs.readFile(path.join(process.cwd(), "assets", file));

const render = async (
  element: React.ReactElement,
  fontFile: string,
  weight: 400 | 500,
) =>
  new ImageResponse(element, {
    width: 1200,
    height: 630,
    fonts: [
      {
        name: "Gelasio",
        data: await loadFont(fontFile),
        style: "normal",
        weight,
      },
    ],
  });

export const renderSiteImage = () =>
  render(
    <div
      style={{
        background: "#f5f5f5",
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          marginLeft: 96,
          marginTop: 280,
          fontSize: 96,
          fontFamily: "Gelasio",
          fontWeight: 500,
          color: "#000000",
          lineHeight: 1.4,
        }}
      >
        Gustavo Fior
      </div>
    </div>,
    "Gelasio-Medium.ttf",
    500,
  );

export const renderPostImage = (title: string) =>
  render(
    <div
      style={{
        background: "#f5f5f5",
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "flex-end",
        padding: 96,
      }}
    >
      <div
        style={{
          width: "100%",
          fontSize: 96,
          fontFamily: "Gelasio",
          fontWeight: 400,
          color: "#000000",
          lineHeight: 1.05,
          whiteSpace: "pre-wrap",
        }}
      >
        {title.length > MAX_TITLE_LENGTH
          ? `${title.slice(0, MAX_TITLE_LENGTH)}...`
          : title}
      </div>
    </div>,
    "Gelasio-Regular.ttf",
    400,
  );
