import type { Metadata } from "next";
import { SITE_NAME } from "~/lib/metadata";
import { caveat } from "~/styles/fonts";

export const metadata: Metadata = { title: `Not found | ${SITE_NAME}` };

export default function NotFound() {
  return (
    <h1 className={`${caveat.className} text-[1.7rem] leading-7`}>
      There's nothing here.
    </h1>
  );
}
