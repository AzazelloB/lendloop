export const THEME_KEY = "lendloop-theme";

// Runs before first paint: applies the theme, and reads Clerk's sign-in cookie so the static page shows the right view.
export const BOOT_SCRIPT = `(function(){var d=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)");function t(){var s=null;try{s=localStorage.getItem("${THEME_KEY}")}catch(e){}d.classList.toggle("dark",s==="dark"||(s!=="light"&&m.matches))}t();m.addEventListener("change",t);addEventListener("storage",t);addEventListener("${THEME_KEY}",t);if(/(^|; )__client_uat\\w*=[1-9]/.test(document.cookie))d.dataset.viewer="member"})()`;
