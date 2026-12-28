// decisions.json -> site-install-cta-01, site-install-cta-02



import { SITE_ORIGIN } from './environment.ts';

export const WINDOWS_INSTALL_COMMAND = `irm ${SITE_ORIGIN}/install.ps1 | iex`;
