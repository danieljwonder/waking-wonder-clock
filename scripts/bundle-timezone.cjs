// Build-time only. No npm install or package scripts are needed.
// Usage: node scripts/bundle-timezone.cjs <extracted tzlookup@1.4.0 package directory>
// Obtain with npm pack tzlookup@1.4.0 --ignore-scripts and inspect the archive first.
// npm integrity: sha512-JIsOUO5HqtJ73KOee87Ui7UunYHq0AXxW2BhqyIZlkxRrBH1bscyVPnO/GspFUJHPBhkml/mTUAZzcBMBNLdQQ==
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const source = process.argv[2];
if (!source) throw new Error('Provide the extracted tzlookup@1.4.0 package directory.');
const pkg = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'));
assert.equal(pkg.name, 'tzlookup'); assert.equal(pkg.version, '1.4.0'); assert.equal(pkg.license, 'MIT');
const data = fs.readFileSync(path.join(source, 'data/array'));
assert.equal(data.length, 6485401 * 2);
const names = JSON.parse(fs.readFileSync(path.join(source, 'data/names.json'), 'utf8'));
const license = fs.readFileSync(path.join(source, 'LICENSE'), 'utf8');
const packed = [];
function number(n) { while (n > 127) { packed.push((n & 127) | 128); n >>>= 7; } packed.push(n); }
let runs = 0;
for (let i = 0; i < data.length;) {
  const value = data.readUInt16LE(i); let end = i + 2;
  while (end < data.length && data.readUInt16LE(end) === value) end += 2;
  number((end - i) / 2); number(value); runs++; i = end;
}
const base64 = Buffer.from(packed).toString('base64');
// Prove that the lossless adaptation reproduces every supplied grid cell.
let offset = 0, cell = 0;
function unpackNumber() { let n = 0, shift = 0, b; do { b = packed[offset++]; n |= (b & 127) << shift; shift += 7; } while (b & 128); return n; }
while (offset < packed.length) {
  const count = unpackNumber(), value = unpackNumber(); assert(value < names.length);
  for (let j = 0; j < count; j++) assert.equal(data.readUInt16LE(cell++ * 2), value);
}
assert.equal(cell, data.length / 2);
const bundle = `/* LOOKUP_START */
/* tzlookup 1.4.0, MIT. Browser adaptation: varint run-length encoding, binary search.
Original grid: 0.1 degrees, historical timezone boundaries; approximate, not a live map.
${license}*/
const WakeLocationLookup = (() => {
  const names = ${JSON.stringify(names)};
  const packed = '${base64}';
  let ends, zones;
  function unpack() {
    const bytes = atob(packed); let offset = 0, total = 0;
    function number() { let n = 0, shift = 0, b; do { b = bytes.charCodeAt(offset++); n |= (b & 127) << shift; shift += 7; } while (b & 128); return n; }
    ends = new Uint32Array(${runs}); zones = new Uint16Array(${runs});
    for (let i = 0; i < ends.length; i++) { total += number(); ends[i] = total; zones[i] = number(); }
  }
  return function timezoneAt(latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) throw new RangeError('Invalid coordinates');
    if (!ends) unpack();
    const index = 3242700 - 3601 * Math.floor(latitude * 10 + 0.5) - Math.floor(longitude * 10 + 0.5);
    let lo = 0, hi = ends.length - 1;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (ends[mid] <= index) lo = mid + 1; else hi = mid; }
    return names[zones[lo]];
  };
})();
/* LOOKUP_END */`;
const target = path.join(__dirname, '../public/index.html');
let html = fs.readFileSync(target, 'utf8');
const marker = /\/\* LOOKUP_START \*\/[\s\S]*?\/\* LOOKUP_END \*\//;
assert(html.includes('/* LOOKUP_BUNDLE */') || marker.test(html));
html = html.includes('/* LOOKUP_BUNDLE */') ? html.replace('/* LOOKUP_BUNDLE */', () => bundle) : html.replace(marker, () => bundle);
fs.writeFileSync(target, html);
fs.writeFileSync(path.join(__dirname, '../public/LICENSE-thirdparty.txt'), 'tzlookup 1.4.0\nOffline timezone lookup, browser adaptation using lossless run-length encoding.\nBoundary data supplied by tzlookup: historical efele timezone world map (public domain).\nThe map has 0.1-degree resolution and is approximate; verify timezone manually.\nPackage integrity: sha512-JIsOUO5HqtJ73KOee87Ui7UunYHq0AXxW2BhqyIZlkxRrBH1bscyVPnO/GspFUJHPBhkml/mTUAZzcBMBNLdQQ==\n\n' + license);
console.log(`Bundled ${runs} runs, ${packed.length} binary bytes, ${base64.length} base64 characters.`);
