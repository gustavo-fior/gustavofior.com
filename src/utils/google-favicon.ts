const FAVICON_URL =
  "https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL";

export const getGoogleFavicon = (link: string) => {
  const url = /^https?:\/\//.test(link) ? link : `https://${link}`;

  // A link to a section (`#history`) gets a smaller, blurry icon.
  return `${FAVICON_URL}&url=${url.split("#")[0]}&size=64`;
};
