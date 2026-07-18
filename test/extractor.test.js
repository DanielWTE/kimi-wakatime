import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { extractFilePath } from '../src/extractor.js';

const cwd = '/Users/test/project';

test('extracts absolute path as-is', () => {
  assert.equal(
    extractFilePath({ path: '/Users/test/project/src/a.ts' }, cwd),
    '/Users/test/project/src/a.ts',
  );
});

test('resolves relative path against cwd', () => {
  assert.equal(
    extractFilePath({ path: 'src/a.ts' }, cwd),
    resolve(cwd, 'src/a.ts'),
  );
});

test('supports alternative field names', () => {
  assert.equal(extractFilePath({ file_path: 'a.ts' }, cwd), resolve(cwd, 'a.ts'));
  assert.equal(extractFilePath({ filePath: 'b.ts' }, cwd), resolve(cwd, 'b.ts'));
});

test('returns null when no path is present', () => {
  assert.equal(extractFilePath({ command: 'ls' }, cwd), null);
  assert.equal(extractFilePath({}, cwd), null);
  assert.equal(extractFilePath(null, cwd), null);
  assert.equal(extractFilePath(undefined, cwd), null);
});
