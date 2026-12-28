import type { SiteInfo } from '@codeduel/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

const ISSUES = 'https://github.com/The-Aethereal/CodeDuel/issues';

const NOTHING: SiteInfo = { password_reset: false, contact_email: null };
/** What the owner has set up. Undefined until it is known; nothing extra when it cannot be read. It changes only with a deployment. */
export const useSite = () => useQuery({ queryKey: ['site'], queryFn: () => api<SiteInfo>('/site').catch(() => NOTHING), staleTime: Infinity }).data;
/** There is always somewhere to write to: the owner's address, or the project's public issues. */
export const contactHref = (site: SiteInfo | undefined) => (site?.contact_email ? `mailto:${site.contact_email}` : ISSUES);
