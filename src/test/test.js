import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { spawnSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SCRIPT = join(__dirname, '..', 'cron-parser.js');
console.log(SCRIPT);
debugger;
function runCLI(argString) {
  const res = spawnSync(process.execPath, [SCRIPT, argString], { encoding: 'utf8' });
  return {
    code: res.status,
    stdout: (res.stdout || '').trim().replace(/\r\n/g, '\n'),
    stderr: (res.stderr || '').trim().replace(/\r\n/g, '\n')
  };
}
function normalize(str) { // for removing extra space
  return str.replace(/\s+/g, ' ').trim();
}

// Valid (from assignment)
test('prints expected expansion for the sample cron line', () => {
  const input = '*/15 0 1,15 * 1-5 /usr/bin/find';
  const { code, stdout } = runCLI(input);
  const expected =
    ` minute        0 15 30 45
      hour          0
      day of month  1 15
      month         1 2 3 4 5 6 7 8 9 10 11 12
      day of week   1 2 3 4 5
      command       /usr/bin/find
      `;

  assert.equal(code, 0);
  assert.equal(normalize(stdout), normalize(expected));
});

// Valid (lists + ranges + steps)
test('supports lists, ranges with steps, and single values', () => {
  const input = '0 0 1-3/2 3-4 0 /bin/true';
  const { code, stdout } = runCLI(input);

  const expected = `
      minute        0
      hour          0
      day of month  1 3
      month         3 4
      day of week   0
      command       /bin/true
      `;

  assert.equal(code, 0);
  assert.equal(normalize(stdout), normalize(expected));
});

// Invalid — missing command
test('errors when command is missing (only 5 fields)', () => {
  const input = '* * * * *';
  const { code, stderr } = runCLI(input);
  assert.equal(code, 1);
  assert.match(stderr, /Expected 5 cron fields followed by a command/i);
});

// Invalid — value out of range
test('errors when a value is out of range (minute 60)', () => {
  const input = '60 * * * * echo';
  const { code, stderr } = runCLI(input);
  assert.equal(code, 1);
  assert.match(stderr, /outside valid range \[0-59] for minute/i);
});
