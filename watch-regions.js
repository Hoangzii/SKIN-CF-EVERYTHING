// Tự động cập nhật weapon/regions.js + regions.json mỗi khi bạn thêm / chép đè file trong
// "ITEMCFT WORLD" (ItemXX.csv) hoặc "BF005 WORLD" (BF005XX.lta).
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
if (!DIRS.length) { console.log('Không thấy thư mục ITEMCFT WORLD / BF005 WORLD cạnh file này.'); process.exit(1); }
DIRS.forEach(d => fs.watch(d, (ev, f) => changed(d, f)));
console.log('Đang theo dõi:\n  ' + DIRS.join('\n  ') + '\nChép đè / thêm file CSV hoặc LTA là tự cập nhật. Đóng cửa sổ này để dừng.');
build('Khởi động');
