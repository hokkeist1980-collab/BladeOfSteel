import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const src = path.join(root, 'game');
const dst = path.join(root, 'dist');
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log('Built web to dist/');
