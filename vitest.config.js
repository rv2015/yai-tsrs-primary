import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.jsonc' }, remoteBindings: false,
    miniflare: { bindings: { AUTH_SECRET: 'test-secret-test-secret-test-secret-1', PLAID_CLIENT_ID: 'id', PLAID_SECRET: 'secret', AI_API_KEY: 'k', AI_BASE_URL: 'https://ai.test/v1' } },
  })],
  test: { include: ['test/worker/*.js'] },
});
