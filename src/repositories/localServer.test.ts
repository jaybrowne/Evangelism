// @vitest-environment node
import { mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { describe, expect, it } from 'vitest';
import { localDataPlugin } from '../../localServer';
import { emptyLocalData } from './localData';

describe('local JSON server', () => {
  it('persists data, rejects stale writes and invalid files, and blocks other origins', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'outreach-test-'));
    const file = join(directory, 'outreach.json');
    const server = await createServer({
      configFile: false, base: '/Evangelism/', plugins: [localDataPlugin(file)],
      server: { host: '127.0.0.1', port: 5173, strictPort: false },
    });
    try {
      await server.listen();
      const address = server.httpServer?.address();
      if (!address || typeof address === 'string') throw new Error('Server did not start.');
      const origin = `http://127.0.0.1:${address.port}`;
      const url = `${origin}/Evangelism/api/data`;
      const original = await (await fetch(url)).json();
      expect(original).toEqual(emptyLocalData());
      const write = (value: unknown, from = origin) => fetch(url, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Origin: from }, body: JSON.stringify(value),
      });
      expect((await write(original, 'http://example.com')).status).toBe(403);
      expect((await write(original)).status).toBe(200);
      expect(JSON.parse(await readFile(file, 'utf8')).revision).toBe(1);
      expect((await write(original)).status).toBe(409);
      expect((await write({ ...original, revision: 1, version: 2 })).status).toBe(400);
      await writeFile(file, '{ invalid json');
      expect((await fetch(url)).status).toBe(500);
      expect(await readFile(file, 'utf8')).toBe('{ invalid json');
    } finally {
      await server.close();
      await rm(file, { force: true });
      await rmdir(directory);
    }
  });
});
