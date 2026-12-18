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
fs.writeFileSync(OUT, '// Tên skin theo VVIPSkinWeaponShift.nut từng khu vực\nwindow.VVIP_NAME=' + JSON.stringify(names) + ';');
console.log('vvipname: ' + Object.entries(cnt).map(([r, n]) => r + ' ' + n).join(', ') + ' -> skin/vvipname.js (' + Object.keys(names).length + ' mã)');
})();
