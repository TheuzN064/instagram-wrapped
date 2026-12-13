import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const vendor = 'node_modules/fflate/';
let html = read('src/template.html')
  .replace('/*STYLE*/', read('src/style.css'))
  .replace('/*PREPARED*/', 'null')
  .replace('/*FFLATE*/', '/* fflate 0.8.4\n' + read(vendor + 'LICENSE') + '\n*/\n' + read(vendor + 'umd/index.js'));
for (const [key, name] of Object.entries({CORE:'core.js',IMPORTER:'importer.js',FILES:'files.js',CARD:'card.js',APP:'app.js'})) {
  html = html.replace('/*' + key + '*/', read('src/' + name));
}
if (/\/\*(STYLE|PREPARED|FFLATE|CORE|IMPORTER|FILES|CARD|APP)\*\//.test(html)) throw new Error('Unresolved build placeholder');
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('Built index.html (' + Buffer.byteLength(html) + ' bytes)');
