/* eslint-disable @next/next/no-img-element -- the pictures are already sized; a plain img lets a phone take the small file */
interface Props { alt: string; className?: string; sizes?: string }
const V = `?v=${process.env.SHOTS}`, IMG = "absolute inset-0 h-full w-full";
const files = (src: string, large: number) => `/shots/${src}-sm.webp${V} 900w, /shots/${src}.webp${V} ${large}w`;
export const HERO = { name: "layers/all", sizes: "(max-width: 768px) 70vw, 66vw" };
/**
 * Runs in the page's head, before any picture exists. It asks for the home page's main picture in the theme in use, ahead of everything else,
 * and marks each picture once it has arrived whole, so it fades in and is never seen half drawn.
 */
export const SHOT_SCRIPT = `(function(){var f=function(e){var t=e.target;if(t&&t.tagName==="IMG")t.setAttribute("data-in","")};document.addEventListener("load",f,true);document.addEventListener("error",f,true);if(location.pathname==="/"){var d=document.documentElement.dataset.theme,l=document.createElement("link"),s=${JSON.stringify({ light: files(`${HERO.name}-light`, 2000), dark: files(`${HERO.name}-dark`, 2000) })};l.rel="preload";l.as="image";l.setAttribute("imagesrcset",s[d]||s.light);l.setAttribute("imagesizes",${JSON.stringify(HERO.sizes)});l.setAttribute("fetchpriority","high");document.head.appendChild(l)}})()`;

/** One picture, in a small and a large file made by scripts/shots.mjs. Hidden pictures are never downloaded. */
export function Picture({ src, alt, className = "", sizes = "100vw", large = 2000 }: Props & { src: string; large?: number }) {
  return <>{className.includes("object-cover") && <span aria-hidden className={`${IMG} bg-ink/[.07] ${className}`} />}<img suppressHydrationWarning src={`/shots/${src}.webp${V}`} srcSet={files(src, large)} sizes={sizes} alt={alt} loading="lazy" decoding="async" className={`shot ${IMG} ${className}`} /></>;
}
/** A light and a dark version of every picture, so the page matches the theme you chose. */
export function Shot({ name, alt, className = "", sizes }: Props & { name: string }) {
  return <><Picture src={`${name}-light`} alt={alt} sizes={sizes} className={`dark:hidden ${className}`} /><Picture src={`${name}-dark`} alt="" sizes={sizes} className={`hidden dark:block ${className}`} /></>;
}
