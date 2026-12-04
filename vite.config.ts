import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';

function buildIdentity(): Plugin {
  return {
    name: 'orbitwatch-build-identity',
    apply: 'build',
    generateBundle() {
      let gitHead: string | undefined;
      try {
        gitHead = execFileSync('git', ['rev-parse', 'HEAD'], {
          encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
      } catch { /* Source archives may not contain Git metadata. */ }
      const commit = [gitHead, process.env.CF_PAGES_COMMIT_SHA,
        process.env.WORKERS_CI_COMMIT_SHA, process.env.AWS_COMMIT_ID, process.env.GITHUB_SHA]
        .find(value => typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value));
      this.emitFile({
        type: 'asset',
        fileName: 'build-info.json',
        source: JSON.stringify({
          schemaVersion: 1,
          application: 'OrbitWatch',
          sourceCommit: commit?.toLowerCase() ?? null,
          builtAt: new Date().toISOString(),
        }, null, 2) + '\n',
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), buildIdentity()],
  base: './',
  build: { sourcemap: false },
});
