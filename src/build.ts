/** The build this page runs (the hashed name of its script), shown in the profile. */
export const BUILD = (typeof document !== 'undefined' && (document.querySelector('script[type="module"][src*="assets/index-"]') as HTMLScriptElement | null)?.src.match(/index-([\w-]+)\.js/)?.[1]) || 'dev';
