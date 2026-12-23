interface PostHeaderProps {
  title: string;
  date: string;
  emoji: string;
}

const PostHeader = ({ title, date, emoji }: PostHeaderProps) => {
  return (
    <div className="flex flex-row items-center justify-between gap-4 pb-6 align-middle md:pb-8">
      <div>
        <h1 className="pb-1.5 font-serif text-xl font-normal">{title}</h1>
        <h3 className="whitespace-pre text-sm  text-neutral-400">{date}</h3>
      </div>
      <h1 className="mr-1 hidden text-xl md:text-2xl">{emoji}</h1>
    </div>
  );
};

export default PostHeader;
