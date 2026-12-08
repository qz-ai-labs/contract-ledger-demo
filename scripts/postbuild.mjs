import { copyFile } from 'node:fs/promises';

await copyFile(
  new URL('../src/data/ai-record.json', import.meta.url),
  new URL('../out/fixtures/ai-record.json', import.meta.url),
);
