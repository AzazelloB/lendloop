export function Avatar({
  name,
  imageUrl,
  className = "h-6 w-6",
}: {
  name: string;
  imageUrl?: string;
  className?: string;
}) {
  if (imageUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: External Clerk avatar URL
      <img
        src={imageUrl}
        alt=""
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-control text-xs font-semibold text-ink-secondary`}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
