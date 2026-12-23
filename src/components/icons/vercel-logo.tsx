/** Vercel's triangle, as tall as a capital letter and sitting on the baseline. */
export const VercelLogo = ({ className = "" }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={`inline-block h-[1cap] w-auto align-baseline ${className}`}
    viewBox="0 0 75.0548 65"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
  </svg>
);
