// Tên skin 5 khu vực lấy từ VVIPSkinWeaponShift.nut (WeaponName theo StandardName)
// Đặt file vào "skin/VVIPSkinWeaponShift_WORLD": VVIPSkinWeaponShift_<khu vực>.nut.txt (CN, VN, BR, WE, PH)  ->  skin/vvipname.js
// Chạy: node build-vvipname.js   (hoặc tự chạy cùng build-regions.js)
(function(){
const fs = require('fs'), path = require('path');
const DIR = [path.join(__dirname, 'skin', 'VVIPSkinWeaponShift_WORLD'), path.join(__dirname, 'VVIP WORLD')].find(d => fs.existsSync(d)), OUT = path.join(__dirname, 'skin', 'vvipname.js');
if (!DIR) { console.log('vvipname: chưa có thư mục skin/VVIPSkinWeaponShift_WORLD'); return }
const ENC = { CN: 'gb18030', VN: 'windows-1258', BR: 'windows-1252', WE: 'windows-1252', PH: 'windows-1252' };
const dec = (buf, reg) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch (e) {
  if (buf.includes(Buffer.from([0xEF, 0xBF, 0xBD]))) return new TextDecoder('utf-8').decode(buf);   // file UTF-8 có sẵn ký tự hỏng (vd BR "�urea")
  return new TextDecoder(ENC[reg] || 'windows-1252').decode(buf) } };
const BRFIX = { 'Para\uFFFDso': 'Paraíso', 'T\uFFFDticas': 'Táticas', '\uFFFDurea': 'Áurea', 'Drag\uFFFDo': 'Dragão', 'Unic\uFFFDrnio': 'Unicórnio', 'N\uFFFDbula': 'Nébula',
  'Divis\uFFFDo': 'Divisão', 'Rob\uFFFDtica': 'Robótica', 'El\uFFFDtrico': 'Elétrico', '\uFFFDgua': 'Água', 'Sat\uFFFDlite': 'Satélite' };
const names = {}, cnt = {};
// file có số RF (vd _VN088.nut.txt) được ưu tiên hơn file cũ không số
for (const f of fs.readdirSync(DIR).sort((a, b) => (/_[A-Z]{2}\d+\./i.test(b) - /_[A-Z]{2}\d+\./i.test(a)) || a.localeCompare(b))) {
  const m = f.match(/_(CN|VN|BR|WE|PH)\d*\.nut(\.txt|\.enc)?$/i); if (!m) continue;   // vd VVIPSkinWeaponShift_VN088.nut.txt
  let buf = fs.readFileSync(path.join(DIR, f));
  // file .nut.ENC lấy thẳng từ re-zip: XOR 0xF4 rồi base64
  if (/\.enc$/i.test(f)) buf = Buffer.from(Buffer.from(buf.map(x => x ^ 0xF4)).toString('latin1'), 'base64');
  const reg = m[1].toUpperCase();let t = dec(buf, reg);
  // file BR bị mất dấu sẵn (ký tự �): trả lại chữ Bồ Đào Nha đúng
  if (reg === 'BR') t = t.replace(/[\wÀ-ÿ]*\uFFFD[\wÀ-ÿ]*/g, w => BRFIX[w] || w);
  cnt[reg] = 0;
  for (const b of t.split(/\n(?=VVIPSkinWeaponShift_ScriptIndex_\d+\s*<-)/)) {
    const w = b.match(/WeaponName\s*=\s*"([^"]*)"/), s = b.match(/StandardName\s*=\s*"([^"]*)"/);
    if (!w || !s) continue;
    const k = s[1].toLowerCase(), o = names[k] || (names[k] = {});
    if (!o[reg]) { o[reg] = w[1].trim(); cnt[reg]++ }
  }
}
// ---- dự phòng: Skin Mark / skin không có trong .nut -> tên _SHORT_NAME trong ITEMCFT WORLD/ItemXX.csv theo mã _NAME (món _ITEM_TYPE = W) ----
// (vd PartyDoggy_QBZ03_SKIN -> QBZ03-嘉年华柯基). Lưu gọn: mã -> [CN, VN, BR, WE, PH]
const RG = ['CN', 'VN', 'BR', 'WE', 'PH'], items = {}, icnt = {};
const IDIR = path.join(__dirname, 'ITEMCFT WORLD');
const csvRows = t => { const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = '' } else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = '' } else f += c }
  if (f || row.length) { row.push(f); rows.push(row) } return rows };
const cl = s => String(s || '').replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').trim();
if (fs.existsSync(IDIR)) for (const f of fs.readdirSync(IDIR)) {
  const m = f.match(/^Item(CN|VN|BR|WE|PH)\.csv$/i); if (!m) continue;
  const ri = RG.indexOf(m[1].toUpperCase()), rows = csvRows(fs.readFileSync(path.join(IDIR, f), 'utf8').replace(/^\uFEFF/, ''));
  const h = rows[0].map(x => x.trim()), I = {}; h.forEach((k, i) => I[k] = i);
  if (!('_NAME' in I) || !('_SHORT_NAME' in I) || !('_ITEM_TYPE' in I)) continue;
  icnt[RG[ri]] = 0;
  for (let r = 1; r < rows.length; r++) { const v = rows[r];
    if (!v || (v[I._ITEM_TYPE] || '').trim() !== 'W') continue;
    const cd = cl(v[I._NAME]).replace(/\s*\d+\s*(days?|ngày|dias?)$/i, '').trim(), sn = cl(v[I._SHORT_NAME]);
    if (!/_/.test(cd) || !/^[\w\- ]+$/.test(cd) || !sn || sn === '-') continue;
    const k = cd.toLowerCase(), a = items[k] || (items[k] = []);
    if (!a[ri]) { a[ri] = sn; icnt[RG[ri]]++ }
  }
}
for (const k in items) { const a = items[k]; for (let i = 0; i < 5; i++) if (a[i] == null) a[i] = 0; while (a.length && !a[a.length - 1]) a.pop() }
fs.writeFileSync(OUT, '// Tên skin theo VVIPSkinWeaponShift.nut từng khu vực (VVIP_NAME); dự phòng theo ItemXX.csv (VVIP_ITEM: mã -> [CN,VN,BR,WE,PH])\nwindow.VVIP_NAME=' + JSON.stringify(names) + ';\nwindow.VVIP_ITEM=' + JSON.stringify(items) + ';');
console.log('vvipname: ItemXX.csv ' + Object.entries(icnt).map(([r, n]) => r + ' ' + n).join(', '));
console.log('vvipname: ' + Object.entries(cnt).map(([r, n]) => r + ' ' + n).join(', ') + ' -> skin/vvipname.js (' + Object.keys(names).length + ' mã)');
})();
