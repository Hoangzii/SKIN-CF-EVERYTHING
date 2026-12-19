// Tự động cập nhật weapon/regions.js + regions.json mỗi khi bạn thêm / chép đè file trong
// "ITEMCFT WORLD" (ItemXX.csv) hoặc "BF005 WORLD" (BF005XX.lta), tự cập nhật tên skin khi thay file .nut trong skin\\VVIPSkinWeaponShift_WORLD,
// và tự tạo icon HUD (PNG) mỗi khi thêm / chép đè file DTX vào skin\HUD\AMMOICON_* hoặc weapon\HUD\AMMOICON_*.
// Cách dùng: bấm đúp "TU DONG CAP NHAT KHU VUC.bat" và để cửa sổ đó mở. Đóng cửa sổ = dừng theo dõi.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = __dirname;
const DIRS = ['ITEMCFT WORLD', 'BF005 WORLD'].map(d => path.join(ROOT, d)).filter(d => fs.existsSync(d));
const stamp = () => new Date().toLocaleTimeString('vi-VN');
let timer = null, running = false, again = false;
function build(reason) {
  if (running) { again = true; return; }
  running = true;
  console.log(`\n[${stamp()}] ${reason} -> đang cập nhật tên khu vực...`);
  const p = spawn(process.execPath, [path.join(ROOT, 'build-regions.js')], { cwd: ROOT, stdio: 'inherit' });
  p.on('exit', code => {
    running = false;
    console.log(code === 0 ? `[${stamp()}] Xong. Mở trang Weapon / Sets rồi bấm Ctrl + F5.` : `[${stamp()}] Lỗi (mã ${code}).`);
    if (again) { again = false; build('Có file đổi trong lúc cập nhật'); }
  });
}
function changed(dir, file) {
  if (!file || !/\.(csv|lta)$/i.test(file)) return;
  clearTimeout(timer);                                   // chờ chép xong (file lớn) rồi mới chạy
  timer = setTimeout(() => build('Phát hiện thay đổi: ' + path.basename(dir) + '\\' + file), 4000);
}
// ---- icon HUD: DTX -> PNG ----
let hTimer = null, hRun = false, hAgain = false;
function buildHud(reason) {
  if (hRun) { hAgain = true; return; }
  hRun = true;
  console.log(`\n[${stamp()}] ${reason} -> đang tạo icon HUD (DTX -> PNG)...`);
  const p = spawn(process.execPath, [path.join(ROOT, 'build-hud.js')], { cwd: ROOT, stdio: 'inherit' });
  p.on('exit', code => {
    hRun = false;
    console.log(code === 0 ? `[${stamp()}] Xong icon HUD. Bấm Ctrl + F5 trang Skin / Weapon.` : `[${stamp()}] Lỗi icon HUD (mã ${code}).`);
    if (hAgain) { hAgain = false; buildHud('Có DTX đổi trong lúc tạo'); }
  });
}
// ---- tên skin 5 khu vực: skin\VVIPSkinWeaponShift_WORLD\*.nut.txt -> skin/vvipname.js ----
const NUTDIR = path.join(ROOT, 'skin', 'VVIPSkinWeaponShift_WORLD');
let nTimer = null;
function buildNut(reason) {
  console.log(`\n[${stamp()}] ${reason} -> đang cập nhật tên skin (.nut)...`);
  const p = spawn(process.execPath, [path.join(ROOT, 'build-vvipname.js')], { cwd: ROOT, stdio: 'inherit' });
  p.on('exit', code => console.log(code === 0 ? `[${stamp()}] Xong tên skin. Bấm Ctrl + F5 trang Skin.` : `[${stamp()}] Lỗi (mã ${code}).`));
}
if (fs.existsSync(NUTDIR)) {
  fs.watch(NUTDIR, (ev, f) => { if (!f || !/\.nut(\.txt|\.enc)?$/i.test(f)) return; clearTimeout(nTimer); nTimer = setTimeout(() => buildNut('Phát hiện file .nut: ' + f), 3000) });
  console.log('Đang theo dõi tên skin:\n  ' + NUTDIR);
}
const HUDS = ['skin', 'weapon'].map(d => path.join(ROOT, d, 'HUD')).filter(d => fs.existsSync(d));
HUDS.forEach(d => { try { fs.watch(d, { recursive: true }, (ev, f) => {
  if (!f || !/^AMMOICON_[^\\/]*[\\/].+\.dtx$/i.test(f)) return;
  clearTimeout(hTimer); hTimer = setTimeout(() => buildHud('Phát hiện DTX: ' + path.basename(path.dirname(d)) + '\\HUD\\' + f), 4000);
}) } catch (e) { console.log('Không theo dõi được ' + d + ': ' + e.message) } });
if (HUDS.length) console.log('Đang theo dõi icon HUD:\n  ' + HUDS.map(d => d + '\\AMMOICON_*').join('\n  '));

if (!DIRS.length) { console.log('Không thấy thư mục ITEMCFT WORLD / BF005 WORLD cạnh file này.'); process.exit(1); }
DIRS.forEach(d => fs.watch(d, (ev, f) => changed(d, f)));
console.log('Đang theo dõi:\n  ' + DIRS.join('\n  ') + '\nChép đè / thêm file CSV hoặc LTA là tự cập nhật. Đóng cửa sổ này để dừng.');
build('Khởi động');
