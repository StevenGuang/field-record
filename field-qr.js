// 僅編入設計位置，換機或改名後沿用原標籤。所有影像在本機處理。
function fieldLabel(o) {
  if (!o.designUid) return '<p class="note">要使用 QR 定位，請從新版工程重新匯出現場包。</p>';
  try {
    const qr = qrcode(0, 'M');
    qr.addData('PP1:' + encodeURIComponent(o.designUid));
    qr.make();
    const src = qr.createDataURL(6, 24);
    return `<details><summary>位置 QR Code</summary><div style="text-align:center">
      <img style="max-width:100%" src="${src}" alt="位置 QR Code"><br>
      <a download="${esc(o.code || o.name || '位置')}.gif" href="${src}">下載標籤</a>
      <p class="note">標籤跟著設計位置。從搜尋拍攝標籤即可回到這裡。</p></div></details>`;
  } catch { return '<p class="note">無法產生標籤，請核對工程識別碼。</p>'; }
}

function fieldTarget(data, current) {
  if (!data.startsWith('PP1:')) throw Error('這不是本工具的位置標籤。');
  const uid = decodeURIComponent(data.slice(4));
  const project = uid.split('/')[0];
  if (!current?.id?.startsWith('v4:')) throw Error('請匯入新版工程的現場包。');
  if (!project || !current.id.startsWith('v4:' + project + ':')) throw Error('標籤屬於其他工程，請切換現場包。');
  const matches = [];
  let supported = false;
  for (const [kind, list] of [['p',current.panels],['d',current.devices],['m',current.modules]]) {
    for (const o of list || []) {
      if (o.designUid) supported = true;
      if (o.designUid === uid) matches.push([kind,o.id]);
    }
  }
  if (!supported) throw Error('缺少位置識別碼，請重新匯出現場包。');
  if (matches.length !== 1) throw Error('位置已移除或識別碼重複，請核對最新現場包。');
  return matches[0];
}

async function readFieldLabel(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d'), { width, height } = canvas;
    ctx.drawImage(img, 0, 0, width, height);
    const result = jsQR(ctx.getImageData(0, 0, width, height).data, width, height);
    if (!result) throw Error();
    return result.data;
  } finally { URL.revokeObjectURL(url); }
}

document.addEventListener('change', async e => {
  if (!e.target.matches('input[data-field-qr]')) return;
  const file = e.target.files[0], current = pack;
  e.target.value = '';
  if (!file || !current) return;
  try {
    const data = await readFieldLabel(file);
    if (current === pack) goTo(...fieldTarget(data, current));
  } catch (err) {
    toast(err.constructor === Error && err.message || '無法辨識，請對準完整標籤並靠近重拍。', true);
  }
});
