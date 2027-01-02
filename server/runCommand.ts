import { spawn } from 'node:child_process';

/**
 * Like execFile, but a timeout also stops the programs the command started. LibreOffice and
 * OCRmyPDF do their work in child processes, which otherwise keep running and hold memory.
 * Rejects with { code, killed } as execFile does, and never puts the arguments (which can
 * include a password) in the error.
 */
export function runCommand(
  file: string,
  args: string[],
  options: { timeout: number; maxBuffer?: number; env?: NodeJS.ProcessEnv }
): Promise<{ stdout: string; stderr: string }> {
  const maxBuffer = options.maxBuffer ?? 4 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    // On Linux and macOS a detached child leads its own process group, which can be stopped whole.
    const ownGroup = process.platform !== 'win32';
    const child = spawn(file, args, {
      detached: ownGroup,
      windowsHide: true,
      env: options.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let size = 0;
    let killed = false;

    const stop = () => {
      killed = true;
      try {
        if (ownGroup && child.pid) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch {
        // Already finished
      }
    };
    const timer = setTimeout(stop, options.timeout);
    const collect = (into: Buffer[]) => (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBuffer) stop();
      else into.push(chunk);
    };
    child.stdout.on('data', collect(out));
    child.stderr.on('data', collect(err));
    child.once('error', (cause: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(Object.assign(new Error('Could not start a converter.'), { code: cause.code, killed }));
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      const result = { stdout: Buffer.concat(out).toString(), stderr: Buffer.concat(err).toString() };
      if (code === 0 && !killed) return resolve(result);
      const reason = killed ? 'was stopped' : `exited with ${code ?? signal}`;
      reject(Object.assign(new Error(`A converter ${reason}.`), { code: code ?? signal, killed, ...result }));
    });
  });
}
