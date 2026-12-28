'use client';

import { contactHref, useSite } from '@/lib/site';

export function ContactLine() {
  const site = useSite();
  if (!site) return <p aria-hidden>&nbsp;</p>; // rather than the wrong address for a moment
  return (
    <p>
      {site?.contact_email ? (
        <>
          Write to <a href={contactHref(site)}>{site.contact_email}</a>. A person reads it.
        </>
      ) : (
        <>
          Open an issue on <a href={contactHref(site)}>the project&rsquo;s GitHub page</a>. It is public, so leave personal details out.
        </>
      )}
    </p>
  );
}
