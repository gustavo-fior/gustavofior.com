interface QuoteProps {
  children: string;
}

const Quote = ({ children }: QuoteProps) => {
  return (
    <div className="my-2 flex gap-4">
      <div className={`w-px rounded-full bg-neutral-300/80`} />
      <blockquote className="font-serif font-medium not-italic leading-relaxed text-neutral-900">
        {children}
      </blockquote>
    </div>
  );
};

export default Quote;
