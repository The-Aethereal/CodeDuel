import type { SiteInfo } from '@codeduel/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

const ISSUES = 'https://github.com/The-Aethereal/CodeDuel/issues';

/** What the owner has set up. Undefined while it is not known, which is not the same as "nothing". It changes only with a deployment. */
export const useSite = () => useQuery({ queryKey: ['site'], queryFn: () => api<SiteInfo>('/site'), staleTime: Infinity }).data;
/** There is always somewhere to write to: the owner's address, or the project's public issues. */
export const contactHref = (site: SiteInfo | undefined) => (site?.contact_email ? `mailto:${site.contact_email}` : ISSUES);
