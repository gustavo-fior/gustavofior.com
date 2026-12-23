// Full class strings must appear literally so Tailwind doesn't purge them.
const colorClasses: Record<string, string> = {
  pink: "fill-pink-200 text-pink-500",
  emerald: "fill-emerald-200 text-emerald-500",
  orange: "fill-orange-200 text-orange-500",
  sky: "fill-sky-200 text-sky-500",
  amber: "fill-amber-200 text-amber-500",
  red: "fill-red-200 text-red-500",
};

export const BookmarkHeartIcon = ({
  size = 12,
  color = "pink",
  className = "",
}: {
  size?: number;
  color?: string;
  className?: string;
}) => {
  return (
    <svg
      aria-hidden="true"
      className={`${colorClasses[color] ?? colorClasses.pink} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M19 21L12 17L5 21V5C5 4.46957 5.21071 3.96086 5.58579 3.58579C5.96086 3.21071 6.46957 3 7 3H17C17.5304 3 18.0391 3.21071 18.4142 3.58579C18.7893 3.96086 19 4.46957 19 5V21Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 9.62089C9.00001 9.2939 9.10128 8.9746 9.29044 8.70517C9.4796 8.43574 9.74775 8.22885 10.0595 8.11182C10.3712 7.9948 10.7118 7.97314 11.0364 8.04972C11.361 8.12629 11.6542 8.2975 11.8773 8.54072C11.893 8.55718 11.912 8.5703 11.9331 8.57927C11.9542 8.58824 11.977 8.59287 12 8.59287C12.023 8.59287 12.0458 8.58824 12.0669 8.57927C12.088 8.5703 12.107 8.55718 12.1227 8.54072C12.3451 8.29592 12.6384 8.12327 12.9635 8.04577C13.2886 7.96826 13.63 7.98957 13.9424 8.10685C14.2549 8.22414 14.5234 8.43183 14.7123 8.7023C14.9012 8.97277 15.0016 9.29318 15 9.62089C15 10.2938 14.55 10.7963 14.1 11.237L12.4524 12.7982C12.3965 12.8611 12.3276 12.9116 12.2502 12.9464C12.1728 12.9812 12.0888 12.9995 12.0037 13C11.9186 13.0005 11.8343 12.9833 11.7565 12.9495C11.6787 12.9156 11.6091 12.866 11.5524 12.8038L9.9 11.237C9.45 10.7963 9 10.2967 9 9.62089Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
