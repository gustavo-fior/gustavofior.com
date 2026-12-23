/** Vercel's triangle, as tall as a capital letter and sitting on the baseline. */
export const VercelLogo = () => (
  <>
    <svg
      aria-hidden="true"
      className="mx-px inline-block h-[1cap] w-auto overflow-visible align-baseline opacity-75"
      viewBox="0 0 75.0548 65"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
    </svg>
    {/* Invisible, so copying, search and screen readers still get the name. */}
    <span className="text-[0px] tracking-normal">Vercel</span>
  </>
);
