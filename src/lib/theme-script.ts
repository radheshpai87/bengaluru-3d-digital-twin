/* Not in the theme component: the server writes this text into the page, and from a client component it would only get a reference to it. */
export const THEME_KEY = "naksha-theme";
/** Runs before first paint so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){document.documentElement.dataset.theme="light"}`;
/**
 * Chrome's "Translate this page" and some extensions swap the page's text for their own. When React later removes or moves text that is no longer where it left it,
 * the browser throws and the whole page gives way to the error screen. Asked to remove or insert next to something that has moved, these do nothing instead.
 */
export const TRANSLATE_GUARD = `(function(){var P=Node.prototype,rm=P.removeChild,ins=P.insertBefore;P.removeChild=function(c){if(c&&c.parentNode!==this)return c;return rm.apply(this,arguments)};P.insertBefore=function(n,r){if(r&&r.parentNode!==this)return n;return ins.apply(this,arguments)}})()`;
