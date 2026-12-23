import { renderSiteImage } from "~/lib/og";

export const dynamic = "force-static";

export const GET = () => renderSiteImage();
