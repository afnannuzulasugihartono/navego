



import { sleep } from './utils.js';
import { codedError } from './capture.js';

const sleepMs = sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

export async function waitForDownloadByFilename(filename: string, timeoutMs = 20000) {
  const started = Date.now();

  for (;;) {
    const [item] = await chrome.downloads.search({ query: [filename], limit: 1, orderBy: ['-startTime'] });

    if (item && item.state === 'complete') return item;

    if (item && item.state === 'interrupted') {
      throw codedError('DOWNLOAD_FAILED', item.error || 'The file could not be written.', { filename });
    }

    if (Date.now() - started > timeoutMs) {
      throw codedError('DOWNLOAD_TIMEOUT', 'The file did not appear in Downloads in time.', { filename });
    }

    await sleepMs(200);
  }
}
