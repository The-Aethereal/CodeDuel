/**
 * Browser-facing API address, inlined at build time. An empty string is valid and means "same origin
 * as the page", which is how one prebuilt image serves any domain behind a reverse proxy.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
/** Absolute form, for links that leave the app and for the socket. Browser only. */
export const apiOrigin = () => API_URL || window.location.origin;
