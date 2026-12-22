import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Every page is rendered per request (CSP nonce, session): no incremental cache needed.
export default defineCloudflareConfig();
