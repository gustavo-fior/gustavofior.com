import { caveat } from "~/styles/fonts";

interface PostHeaderProps {
  title: string;
  date: string;
  emoji: string;
}

const PostHeader = ({ title, date, emoji }: PostHeaderProps) => {
  return (
    // Pulled up on desktop so the title is centered on the back button.
    <div className="flex flex-row items-center justify-between gap-4 pb-6 align-middle md:-mt-1 md:pb-8">
      <div>
        <h1 className={`${caveat.className} pb-2.25 text-[1.7rem] leading-7`}>
          {title}
        </h1>
        <h3 className="whitespace-pre text-sm  text-neutral-400">{date}</h3>
      </div>
      <h1 className="mr-1 hidden text-xl md:text-2xl">{emoji}</h1>
    </div>
  );
};

export default PostHeader;
