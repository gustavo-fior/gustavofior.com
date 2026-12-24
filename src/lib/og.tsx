import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

const MAX_TITLE_LENGTH = 60;

const loadFont = () =>
  fs.readFile(path.join(process.cwd(), "assets", "Caveat-Regular.ttf"));

const render = async (element: React.ReactElement) =>
  new ImageResponse(element, {
    width: 1200,
    height: 630,
    fonts: [
      {
        name: "Caveat",
        data: await loadFont(),
        style: "normal",
        weight: 400,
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
          fontSize: 128,
          fontFamily: "Caveat",
          fontWeight: 400,
          color: "#000000",
          lineHeight: 1.4,
        }}
      >
        Gustavo Fior
      </div>
    </div>,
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
          fontSize: 128,
          fontFamily: "Caveat",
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
  );
