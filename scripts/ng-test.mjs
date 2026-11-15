// `npm test`: runs `ng test` from a path with an upper-case drive letter.
//
// On Windows, Vitest 4 (used by Angular 21) loads itself twice when the drive
// letter is lower case (VS Code opens folders as d:\...), and every suite fails
// with "Vitest failed to find the runner". Other platforms are unaffected.
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const cwd = process.cwd().replace(/^[a-z](?=:)/, (drive) => drive.toUpperCase());
const ng = join(cwd, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');

const child = spawn(process.execPath, [ng, 'test', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
