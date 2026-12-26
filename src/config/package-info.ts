import { readFileSync } from 'node:fs';

const metadata: { version: string } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
export const packageVersion = metadata.version;
