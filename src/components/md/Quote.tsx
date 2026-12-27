interface QuoteProps {
  children: string;
}

// One end of the integral sign: the stem thins out as it curls over and closes in a drop.
const Hook = ({ transform }: { transform?: string }) => (
  <g transform={transform}>
    <path d="M5.25 12C5.25 4.6 6.3 .4 9.1 .4C9.9 .4 10.5 .7 10.9 1.2L10.3 1.7C10 1.3 9.6 1.1 9.1 1.1C7.4 1.1 6.75 5 6.75 12Z" />
    <circle cx="10.1" cy="2" r="1.15" />
  </g>
);

// An integral sign that grows with the quote: the hooks keep their size, only the stem
// between them stretches. It is all one SVG because the browser snaps HTML boxes to whole
// pixels, which would knock a separate stem out of line with the hooks.
const Bar = () => (
  <div className="relative w-3 shrink-0 text-neutral-300">
    <svg
      aria-hidden="true"
      className="absolute -top-0.5 left-0 h-[calc(100%+4px)] w-full fill-current"
    >
      <Hook />
      <rect x="5.25" y="11.5" width="1.5" className="h-[calc(100%-23px)]" />
      <svg aria-hidden="true" y="100%" overflow="visible">
        <Hook transform="translate(12 0) rotate(180)" />
      </svg>
    </svg>
  </div>
);

// Markdown wraps the quote in a paragraph with its own color, so that one is told to
// use the quote's instead.
const Quote = ({ children }: QuoteProps) => {
  return (
    <div className="my-2 flex gap-3">
      <Bar />
      <blockquote className="font-serif font-medium not-italic leading-relaxed tracking-[0.02em] text-neutral-700 [&_p]:text-inherit">
        {children}
      </blockquote>
    </div>
  );
};

export default Quote;
