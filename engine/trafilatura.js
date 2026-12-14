import {execFile} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

const script = fileURLToPath(new URL('./trafilatura_extract.py', import.meta.url));

export function createTrafilaturaExtractor(executable = process.env.BURSYAR_TRAFILATURA_PYTHON) {
  if (!executable || !isAbsolute(executable)) return undefined;
  return (html, signal) => {
    if (signal?.aborted || Buffer.byteLength(html) > 512 * 1024) return Promise.resolve(null);
    return new Promise(resolve => {
      const child = execFile(executable, ['-I', '-B', script], {
        encoding: 'utf8',
        env: {LANG: 'C.UTF-8'},
        killSignal: 'SIGKILL',
        maxBuffer: 64 * 1024,
        signal,
        timeout: 2000,
      }, (error, stdout) => {
        const text = stdout.trim();
        resolve(!error && text.length >= 30 && text.length <= 12000 ? text : null);
      });
      child.stdin.on('error', () => {});
      child.stdin.end(html, 'utf8');
    });
  };
}
