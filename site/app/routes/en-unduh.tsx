// @last-edited: 2026-11-29 UTC+7.
// @title: English install - the exact command and the exact cost of the policy it writes.
// @dependencies: seoMeta, site header and footer, CopyCommand, funnel recorder, install command.

import { Link } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { CopyCommand } from '../components/CopyCommand';
import { recordInstallCopy } from '../lib/funnel';
import { WINDOWS_INSTALL_COMMAND } from '../lib/install-command';

export function meta() {
  return seoMeta({
    title: 'Download — Navego',
    description: 'Windows: one PowerShell command. macOS and Linux: download the zip. No Node required, no Chrome Web Store, no card needed to try.',
    path: '/en/unduh',
    locale: 'en_US'
  });
}

export default function EnglishDownload() {
  return (
    <>
      <SiteHeader current="/en/unduh" />
      <main lang="en">
        <section className="page-hero">
          <div className="wrap">
            <h1>Start with your own Chrome.</h1>
            <p className="lede">On Windows, one command installs the extension without Node or the Chrome Web Store. On macOS and Linux, download a zip. No card needed to try.</p>
            <CopyCommand
              id="english-install"
              label="PowerShell"
              command={WINDOWS_INSTALL_COMMAND}
              buttonLabel="Copy command"
              successMessage="Command copied. Run it in PowerShell."
              onCopied={() => recordInstallCopy('download')}
            />
            <p className="note">This command writes an HKCU policy: the browser reports itself as managed and the extension cannot be removed until the policy value is removed. The policy key is shown in the command, so the undo path is public. An administrator-managed machine keeps the administrator's policy.</p>
          </div>
        </section>

        <section className="band">
          <div className="wrap">
            <h2 className="section-title">After installing</h2>
            <p>Run <code>npx -y navego doctor</code>. On a fresh machine it reports <code>degraded</code> until you sign in and pair the browser; afterwards it shows the plan and quota.</p>
            <div className="hero-cta mt-2">
              <Link className="btn btn-solid" to="/en/harga">See pricing</Link>
              <Link className="btn btn-ghost" to="/docs">Read the docs</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
