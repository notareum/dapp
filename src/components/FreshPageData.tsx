'use client';

/**
 * Makes the browser check page data with the server before using a stored copy.
 *
 * Next.js loads a page's data from `<page>/index.txt?_rsc=…` when a link is followed. The server used
 * to let browsers keep those files for 30 days. After a release a kept copy belongs to the previous
 * build, and the router answers the mismatch with a full page load on every click. `.htaccess` no
 * longer allows that, but copies stored before it changed (2026-12-30) are still used without asking.
 *
 * Patched when the module loads, which is before any link starts to prefetch.
 */
if (process.env.NODE_ENV === 'production' && typeof window !== 'undefined') {
  const browserFetch = window.fetch;
  window.fetch = (input, init) => {
    const isPageData = input instanceof URL && input.searchParams.has('_rsc');
    return browserFetch.call(window, input, isPageData ? { ...init, cache: 'no-cache' } : init);
  };
}

export default function FreshPageData() {
  return null;
}
