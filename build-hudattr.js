// Đọc BF005 WORLD/BF005xx.lta -> weapon/hudattr.js
//  window.HUD_ATTR = { mã: ["AMMO_AutoFire","AMMO_SingleFire"] }   (GunAttributeIcon: dải AMMO theo chế độ bắn, bấm phím để đổi)
//  window.HUD_GAUGE = { mã: "ChargingGauge" | "ActiveGauge" | "UseFullGauge" }   (súng có thanh charge)
(function(){
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'BF005 WORLD'), OUT = path.join(__dirname, 'weapon', 'hudattr.js');
if (!fs.existsSync(DIR)) { console.log('hudattr: chưa có thư mục BF005 WORLD'); return }
const ORD = ['CN', 'VN', 'WE', 'BR', 'PH'];
const files = fs.readdirSync(DIR).filter(f => /^BF005.*\.lta$/i.test(f))
  .sort((a, b) => { const x = ORD.findIndex(r => a.toUpperCase().includes(r)), y = ORD.findIndex(r => b.toUpperCase().includes(r)); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) });
const attr = {}, gauge = {}, link = {};
for (const f of files) {
  const t = fs.readFileSync(path.join(DIR, f), 'latin1'), A = {};
  for (const b of t.split(/\n\(Weapon\b/)) {
    const m = b.match(/\(BigIconName "([^"]*)"/) || b.match(/\(StandardName "([^"]*)"/); if (!m) continue;
    const k = m[1].toLowerCase(), ix = +((b.match(/\(WeaponIndex (\d+)/) || [])[1] || 0);
    const ic = b.match(/\(GunAttributeIcon\s+\d+\s+"([^"]+)"/i);
    if (ic) (A[k] = A[k] || []).push([ix, ic[1].replace(/\.dtx$/i, '')]);
    const g = b.match(/\((ChargingGauge|ActiveGauge|UseFullGauge)/);
    if (g && !gauge[k]) gauge[k] = g[1];
  }
  for (const [k, l] of Object.entries(A)) if (!attr[k]) attr[k] = [...new Set(l.sort((a, b) => a[0] - b[0]).map(x => x[1]))];
  // Vũ khí chuyển dạng: (LinkWeaponIndex X ...) trỏ sang khối khác => bấm phím đổi sang dạng X (icon + số đạn + dải AMMO của dạng đó)
  const byIx = {}, info = b => { const g = (re) => (b.match(re) || [])[1];
    const m = b.match(/\(BigIconName "([^"]*)"/) || b.match(/\(StandardName "([^"]*)"/);
    return { code: m ? m[1] : '', ix: +(g(/\(WeaponIndex (\d+)/) || -1), lk: +(g(/\(LinkWeaponIndex (\d+)/) || -1),
      mag: +(g(/\(AmmoPerMagazine (\d+)/) || 0), max: +(g(/\(MaxAmmo (\d+)/) || 0),
      bar: (g(/\(GunAttributeIcon\s+\d+\s+"([^"]+)"/i) || '').replace(/\.dtx$/i, ''), key: +(g(/SpecialKeyIconName "[^"]*Key_(\d)\.dtx"/i) || 0) } };
  const all = t.split(/\n\(Weapon\b/).map(info).filter(x => x.code && x.ix >= 0);
  for (const w of all) byIx[w.ix] = w;
  for (const w of all) {
    const k = w.code.toLowerCase(); if (link[k] || w.lk < 0 || w.lk === w.ix) continue;
    const o = byIx[w.lk]; if (!o || o.code.toLowerCase() === k && o.mag === w.mag && o.bar === w.bar) continue;
    link[k] = [[w.code, w.mag, w.max, w.bar], [o.code, o.mag, o.max, o.bar]];
  }
}
fs.writeFileSync(OUT, 'window.HUD_ATTR=' + JSON.stringify(attr) + ';\nwindow.HUD_GAUGE=' + JSON.stringify(gauge) + ';\nwindow.HUD_LINK=' + JSON.stringify(link) + ';');
console.log('hudattr: ' + Object.keys(link).length + ' súng chuyển dạng, ' + Object.keys(attr).length + ' súng đổi chế độ bắn, ' + Object.keys(gauge).length + ' súng có thanh charge -> weapon/hudattr.js');
})();
