const fs = require('node:fs'), assert = require('node:assert/strict'), vm = require('node:vm');
const html = fs.readFileSync(__dirname + '/public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1); const script = scripts[0][1]; new Function(script);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length);
for (const m of html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) assert(ids.includes(m[1]), 'Missing label target ' + m[1]);
for (const m of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) for (const id of m[1].split(' ')) assert(ids.includes(id));
assert.match(html, /<title>Waking Wonder Clock<\/title>/);
assert.match(html, /apple-mobile-web-app-title" content="Waking Wonder Clock"/);
assert.match(html, /prefers-reduced-motion/); assert.match(html, /@media \(max-width:/);
assert.match(html, /min-height: 44px/); assert.match(html, /width: 44px; height: 44px/);
assert.match(html, /<dialog[^>]+aria-labelledby=/); assert.match(html, /<form[^>]+novalidate/);
assert.doesNotMatch(html, /<(?:script|link)[^>]+(?:src|href)=/);
assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|sendBeacon|watchPosition)\s*\(/);
assert.doesNotMatch(script, /console\./);
assert.match(html, /Copyright \(c\) 2010-2015 Maxim Novikov/);
assert.match(fs.readFileSync(__dirname + '/public/LICENSE-thirdparty.txt', 'utf8'), /The MIT License/);
const core = html.split('/* CORE_START */')[1].split('/* CORE_END */')[0];
const C = new Function(core + ';return WakeCore;')();
const lookup = html.split('/* LOOKUP_START */')[1].split('/* LOOKUP_END */')[0];
const lookupZone = new Function(lookup + ';return WakeLocationLookup;')();
let assertions = 0;
const eq = (a, b) => { assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b))); assertions++; };
const defaults = { version: 1, night: '20:00', morning: '07:00', timezone: 'Australia/Sydney', sunrise: true };
eq(C.DEFAULTS, defaults);
const cases = [
 [0, 'red', [110,0,0]], [404.99,'red',[110,0,0]],
 [405,'red-to-yellow',[110,0,0]], [407.5,'red-to-yellow',[130,75,0]],
 [410,'yellow',[150,150,0]], [417.99,'yellow',[150,150,0]],
 [418,'yellow-to-green',[150,150,0]], [419,'yellow-to-green',[75,145,20]],
 [420,'green',[0,140,40]], [1199.99,'green',[0,140,40]], [1200,'red',[110,0,0]]
];
for (const [m, phase, rgb] of cases) eq(C.stateAt(m), { phase, rgb });
for (const iso of ['2026-12-03T20:00:00Z','2026-06-30T21:00:00Z']) eq(C.sydneyMinutes(new Date(iso)), 420);
for (const [iso, expected] of [['2026-10-03T15:59:00Z',119],['2026-10-03T16:00:00Z',180],['2026-04-04T15:59:00Z',179],['2026-04-04T16:00:00Z',120]]) eq(C.minutesAt(new Date(iso)), expected);
for (const [iso, expected] of [['2026-03-08T06:59:00Z',119],['2026-03-08T07:00:00Z',180],['2026-11-01T05:59:00Z',119],['2026-11-01T06:00:00Z',60]]) eq(C.minutesAt(new Date(iso), 'America/New_York'), expected);
eq(C.minutesAt(new Date('2026-12-03T00:00:30Z'), 'UTC'), 0.5);
eq(C.minutesAt(new Date('2026-12-03T00:00:00Z'), 'Asia/Kathmandu'), 345);
for (const bad of [null, {}, {...defaults,version:2}, {...defaults,night:'7:00'}, {...defaults,morning:'24:00'}, {...defaults,morning:'20:00'}, {...defaults,sunrise:1}, {...defaults,timezone:''}, {...defaults,timezone:'Mars/Olympus'}, {...defaults,night:'23:55',morning:'00:09'}]) assert(C.validate(bad).error);
eq(C.validate({...defaults,night:'23:55',morning:'00:10'}).value.morning, '00:10');
assert(C.validate({...defaults,night:'23:55',morning:'00:09',sunrise:false}).value);
const cleaned = C.validate({...defaults,timezone:' UTC ',latitude:42,longitude:42}).value;
eq(cleaned, {...defaults,timezone:'UTC'});
for (const bad of ['', '7:00', '00:60', '24:00', null, 700, '07:00x']) eq(C.parseTime(bad), null);
const wrap = {...defaults, night:'18:00',morning:'00:05'};
for (const [m, phase] of [[1079,'green'],[1080,'red'],[1429,'red'],[1430,'red-to-yellow'],[1435,'yellow'],[2,'yellow'],[3,'yellow-to-green'],[4,'yellow-to-green'],[5,'green']]) eq(C.stateAt(m,wrap).phase, phase);
const daySleep = {...defaults, night:'08:00',morning:'16:00'};
for (const [m,phase] of [[479,'green'],[480,'red'],[945,'red-to-yellow'],[950,'yellow'],[958,'yellow-to-green'],[960,'green'],[0,'green']]) eq(C.stateAt(m,daySleep).phase, phase);
for (const cfg of [defaults, wrap, daySleep, {...defaults,sunrise:false}, {...wrap,sunrise:false}]) {
  const n = C.parseTime(cfg.night), w = C.parseTime(cfg.morning), duration = (w-n+1440)%1440;
  for (let m=0;m<1440;m+=1/60) {
    const state = C.stateAt(m,cfg); for (const v of state.rgb) assert(v>=0 && v<=150);
    if (!cfg.sunrise) eq(state.phase, ((m-n+1440)%1440) < duration ? 'red' : 'green');
  }
}
// Synthetic city fixtures only; no device coordinates are collected by verification.
for (const [lat,lon,zone] of [[-33.9,151.2,'Australia/Sydney'],[51.5,-0.1,'Europe/London'],[40.7,-74,'America/New_York'],[35.7,139.7,'Asia/Tokyo']]) eq(lookupZone(lat,lon), zone);
for (const coords of [[NaN,0],[0,Infinity],[91,0],[0,-181],['1',0]]) assert.throws(() => lookupZone(...coords));
for (const coords of [[-90,-180],[90,180],[0,0]]) assert.equal(typeof lookupZone(...coords), 'string');

class Element {
  constructor(id) { this.id=id; this.value=''; this.checked=false; this.disabled=false; this.hidden=false; this.textContent=''; this.open=false; this.events={}; this.attributes={}; this.dataset={}; this.style={ setProperty:(k,v)=>this.style[k]=v }; this.classList={ add:()=>{}, remove:()=>{} }; }
  addEventListener(name, handler) { (this.events[name] ||= []).push(handler); }
  emit(name) { const event={preventDefault(){}, target:this}; for (const h of this.events[name] || []) h(event); }
  click() { if (!this.disabled) this.emit('click'); }
  focus() { this.focused=true; }
  setAttribute(k,v) { this.attributes[k]=v; }
  showModal() { this.open=true; }
  close() { this.open=false; this.emit('close'); }
}
const KEY = 'wake-light.preferences.v1';
function boot({search='',storage=new Map(),denyRead=false,denyWrite=false,geo=true}={}) {
  const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
  const document=new Element('document'); document.body=new Element('body'); document.documentElement=new Element('html'); document.getElementById=id=>elements[id];
  const calls={reads:0,writes:0,locks:0,location:[]};
  const navigator={wakeLock:{request:()=>{calls.locks++; return Promise.resolve(new Element('lock'));}}};
  if (geo) navigator.geolocation={getCurrentPosition:(ok,fail,options)=>calls.location.push({ok,fail,options})};
  const localStorage={getItem:k=>{calls.reads++; if(denyRead) throw new Error('denied'); return storage.get(k)??null;},setItem:(k,v)=>{calls.writes++; if(denyWrite) throw new Error('denied'); storage.set(k,v);}};
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : ['2026-12-03T20:00:00Z'])); } }
  const context={document,navigator,localStorage,location:{search},URLSearchParams,Intl,Date:Clock,window:{},setInterval:()=>{},setTimeout:()=>1,clearTimeout:()=>{},atob:s=>Buffer.from(s,'base64').toString('binary')};
  vm.runInNewContext(script,context);
  return {el:elements,calls,storage,document,open:()=>elements.settings.click(),save:()=>elements['settings-form'].emit('submit')};
}
const a=boot(); eq(a.calls.location.length,0); eq(a.calls.reads,1); eq(a.calls.writes,0); eq(a.el.info.textContent,'Australia/Sydney 07:00');
a.open(); eq(a.el.night.value,'20:00'); eq(a.el.morning.value,'07:00'); eq(a.el.sunrise.checked,true);
a.el.timezone.value='UTC'; a.el.night.value='19:00'; a.el.cancel.click(); a.open(); eq(a.el.timezone.value,'Australia/Sydney'); eq(a.el.night.value,'20:00');
a.el.timezone.value='UTC'; a.el.sunrise.checked=false; a.save(); eq(a.el['settings-dialog'].open,false); eq(a.el.info.textContent,'UTC 20:00'); eq(a.calls.writes,1);
eq(JSON.parse(a.storage.get(KEY)),{...defaults,timezone:'UTC',sunrise:false});
const reload=boot({storage:a.storage}); eq(reload.el.info.textContent,'UTC 20:00'); reload.open(); eq(reload.el.sunrise.checked,false);
reload.el.reset.click(); eq(reload.el.night.value,'20:00'); eq(reload.el.timezone.value,'Australia/Sydney'); eq(reload.el.info.textContent,'UTC 20:00'); reload.el.cancel.click(); reload.open(); eq(reload.el.timezone.value,'UTC');
reload.el.reset.click(); reload.save(); eq(reload.el.info.textContent,'Australia/Sydney 07:00'); eq(JSON.parse(a.storage.get(KEY)),defaults);
a.open(); a.el.morning.value=a.el.night.value; a.save(); eq(a.el['settings-dialog'].open,true); assert.match(a.el.status.textContent,/different/); eq(a.calls.writes,1); a.el.cancel.click();
const denied=boot({denyRead:true,denyWrite:true}); assert.match(denied.el.notice.textContent,/unavailable/); denied.open(); denied.el.timezone.value='UTC'; denied.save(); eq(denied.el.info.textContent,'UTC 20:00'); assert.match(denied.el.notice.textContent,/visit only/);
for (const raw of ['broken',JSON.stringify({...defaults,version:99}),JSON.stringify({...defaults,morning:'oops'})]) { const corrupt=boot({storage:new Map([[KEY,raw]])}); eq(corrupt.el.info.textContent,'Australia/Sydney 07:00'); assert.match(corrupt.el.notice.textContent,/could not be read/); }
const preview=boot({search:'?t=6:50',storage:a.storage}); eq(preview.el.info.textContent,'Australia/Sydney 06:50 (preview)'); eq(preview.calls.reads,0); eq(preview.calls.locks,0); eq(preview.document.documentElement.dataset.phase,'yellow'); preview.open(); preview.el.locate.click(); eq(preview.calls.location.length,0); preview.el.timezone.value='UTC'; preview.save(); eq(preview.calls.writes,0);
for (const q of ['24:00','7:60','nope','06:50x']) { const invalid=boot({search:'?t='+q}); eq(invalid.calls.reads,1); assert.doesNotMatch(invalid.el.info.textContent,/preview/); }
const loc=boot(); loc.open(); loc.el.locate.click(); eq(loc.calls.location.length,1); eq(loc.calls.location[0].options,{enableHighAccuracy:false,timeout:10000,maximumAge:0});
loc.calls.location[0].ok({coords:{latitude:40.7,longitude:-74}}); eq(loc.el.timezone.value,'America/New_York'); eq(loc.el.info.textContent,'Australia/Sydney 07:00'); eq(loc.calls.writes,0); loc.save(); eq(JSON.parse(loc.storage.get(KEY)).timezone,'America/New_York'); assert(!/latitude|longitude|coords/.test(loc.storage.get(KEY)));
loc.open(); loc.el.locate.click(); loc.el.cancel.click(); loc.open(); const old=loc.el.timezone.value; loc.calls.location[1].ok({coords:{latitude:35.7,longitude:139.7}}); eq(loc.el.timezone.value,old); eq(loc.el.status.textContent,'');
loc.el.locate.click(); loc.el.reset.click(); loc.calls.location[2].ok({coords:{latitude:35.7,longitude:139.7}}); eq(loc.el.timezone.value,'Australia/Sydney');
for (const [code,word] of [[1,'denied'],[2,'unavailable'],[3,'timed out']]) { loc.el.locate.click(); loc.calls.location.at(-1).fail({code}); assert.match(loc.el.status.textContent,new RegExp(word)); eq(loc.el.timezone.value,'Australia/Sydney'); eq(loc.el.locate.disabled,false); }
loc.el.locate.click(); loc.el.timezone.value='UTC'; loc.el.timezone.emit('input'); loc.calls.location.at(-1).ok({coords:{latitude:35.7,longitude:139.7}}); eq(loc.el.timezone.value,'UTC');
loc.el.locate.click(); loc.el['settings-dialog'].emit('cancel'); eq(loc.el['settings-dialog'].open,false); loc.calls.location.at(-1).ok({coords:{latitude:35.7,longitude:139.7}}); eq(loc.el.timezone.value,'UTC');
const noGeo=boot({geo:false}); noGeo.open(); noGeo.el.locate.click(); assert.match(noGeo.el.status.textContent,/unavailable/);
const device=boot(); device.open(); device.el['device-zone'].click(); assert(C.validate({...defaults,timezone:device.el.timezone.value}).value); eq(device.calls.writes,0); assert.match(device.el.status.textContent,/draft/);
console.log(`PASS: ${assertions} equality assertions plus structure/syntax/labels/licensing, RGB range sweeps, midnight/general schedules, DST transitions, preferences validation, Save/Cancel/Reset, reload/storage denial, preview isolation, offline city fixtures, location failures and stale callbacks. Browser geometry/visual/accessibility-tree checks are separate.`);
