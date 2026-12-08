/* eslint-disable @next/next/no-img-element -- the pictures are already sized; a plain img lets a phone take the small file */
interface Props { alt: string; className?: string; priority?: boolean; sizes?: string }
const V = `?v=${process.env.SHOTS}`, IMG = "absolute inset-0 h-full w-full";
/** One picture, in a small and a large file made by scripts/shots.mjs. */
export function Picture({ src, alt, className = "", priority, sizes = "100vw", large = 2000 }: Props & { src: string; large?: number }) {
  return <img src={`/shots/${src}.webp${V}`} srcSet={`/shots/${src}-sm.webp${V} 900w, /shots/${src}.webp${V} ${large}w`} sizes={sizes} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" className={`${IMG} ${className}`} />;
}
/** A light and a dark version of every picture, so the page matches the theme you chose. The hidden one is never downloaded. */
export function Shot({ name, alt, className = "", priority, sizes }: Props & { name: string }) {
  return <><Picture src={`${name}-light`} alt={alt} sizes={sizes} priority={priority} className={`dark:hidden ${className}`} /><Picture src={`${name}-dark`} alt="" sizes={sizes} className={`hidden dark:block ${className}`} /></>;
}
