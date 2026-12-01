#!/usr/bin/env node










const isGlobal = process.env.npm_config_global === 'true' || process.env.npm_config_global_old === 'true';



const disabled = process.env.CI === 'true' || process.env.NAVEGO_NO_INSTALL === '1' || process.env.NAVEGO_NO_INSTALL === '1';

if (!isGlobal || disabled) process.exit(0);

try {
  const { install } = await import('./install.js');
  const report = await install({ print: () => {} });
  if (report.browsers.length > 0) {
    process.stdout.write(`navego: extension registered for ${report.browsers.map((b) => b.id).join(', ')}; restart the browser to use it, then \`navego install\` for the full report.\n`);
  } else {
    process.stdout.write(`navego: ${report.message}\n`);
  }
} catch (error: unknown) {
  process.stdout.write(`navego: postinstall skipped (${String((error as Error)?.message || error)})\n`);
}
process.exit(0);
