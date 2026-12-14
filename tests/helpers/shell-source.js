import {readFileSync} from 'node:fs';
// The entry shell's markup lives in src/home-shell.js and the hero instrument in
// src/hero-instrument.js so the homepage narrative reads as one unit. Tests that
// assert about the rendered shell read all three sources: behaviour stays in
// main.js, structure and hero interaction are testable on their own.
const files = ['src/main.js', 'src/home-shell.js', 'src/hero-instrument.js'];
export function shellSource() {
 return files.map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
}
export function readSource(file) {
 return readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
}
