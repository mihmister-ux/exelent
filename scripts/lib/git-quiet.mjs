/**
 * git-quiet.mjs — запуск git без pipe.
 *
 * В песочнице Windows spawnSync с pipe падает с EPERM (named pipes запрещены),
 * а с файловым дескриптором работает. Поэтому stdout/stderr пишем во временный
 * файл и читаем его обратно. Имена/содержимое в чат не попадают.
 */
import { spawnSync } from 'node:child_process';
import { openSync, closeSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

let seq = 0;

/** Run git, return stdout. Throws on non-zero exit or spawn error. */
export function git(args) {
  const file = join(tmpdir(), `dsh-git-${process.pid}-${seq++}.txt`);
  const fd = openSync(file, 'w+');
  let res;
  try {
    res = spawnSync('git', args, { stdio: ['ignore', fd, fd] });
  } finally {
    closeSync(fd);
  }
  const out = readFileSync(file, 'utf8');
  rmSync(file, { force: true });
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`git ${args[0]} exited with ${res.status}: ${out.trim()}`);
  return out;
}

/** Run git, never throw. Returns { ok, out }. */
export function gitTry(args) {
  try {
    return { ok: true, out: git(args) };
  } catch {
    return { ok: false, out: '' };
  }
}
