/**
 * PokéDo -> Google Spreadsheet
 * Tempel seluruh file ini di Extensions > Apps Script pada spreadsheet Anda.
 * Ganti SECRET, lalu Deploy > New deployment > Web app
 *   Execute as: Me      Who has access: Anyone
 */
const SECRET = 'GANTI_DENGAN_KATA_RAHASIA_PANJANG';

const TASKS = 'Tugas';
const SUMMARY = 'Ringkasan';
const HEAD = ['Pengguna', 'Tanggal', 'To-do', 'Kategori', 'Status', 'Progres', 'Deadline', 'Selesai pada', 'Subtugas', 'Pengulangan', 'Pengingat', 'Catatan', 'ID', 'ID Pengguna'];
const STATUS = ['Belum Mulai', 'On Progress', 'Done', 'Terlewat', 'Batal'];
const COLORS = { 'Belum Mulai': '#e8eaed', 'On Progress': '#d2e3fc', Done: '#ceead6', Terlewat: '#fad2cf', Batal: '#dadce0' };

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (SECRET.indexOf('GANTI_') === 0) return reply({ ok: false, error: 'SECRET di Apps Script belum diganti.' });
    if (data.secret !== SECRET) return reply({ ok: false, error: 'Kata rahasia tidak cocok.' });
    lock.waitLock(20000);

    // Abaikan kiriman lama yang datang terlambat.
    const props = PropertiesService.getScriptProperties();
    const key = 'v_' + data.user.id;
    if (Number(props.getProperty(key) || 0) > data.version) return reply({ ok: true, skipped: true });

    writeTasks(data);
    writeSummary();
    props.setProperty(key, String(data.version));
    return reply({ ok: true, rows: data.rows.length });
  } catch (err) {
    return reply({ ok: false, error: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return reply({ ok: true, app: 'PokéDo' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet(name) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  return book.getSheetByName(name) || book.insertSheet(name);
}

function writeTasks(data) {
  const s = sheet(TASKS);
  const width = HEAD.length;
  const last = s.getLastRow();
  const kept = last > 1 ? s.getRange(2, 1, last - 1, width).getValues().filter(function (r) { return r[width - 1] !== data.user.id; }) : [];
  const mine = data.rows.map(function (r) { return [data.user.name].concat(r, [data.user.id]); });
  const all = kept.concat(mine);

  if (last > 1) s.getRange(2, 1, last - 1, width).clearContent().setBackground(null);
  s.getRange(1, 1, 1, width).setValues([HEAD]).setFontWeight('bold').setBackground('#12879a').setFontColor('#ffffff');
  s.setFrozenRows(1);
  if (!all.length) return;
  // Format teks supaya progres "1/3" tidak berubah menjadi tanggal.
  const range = s.getRange(2, 1, all.length, width);
  range.setNumberFormat('@').setVerticalAlignment('top').setValues(all);
  s.getRange(2, 5, all.length, 1).setBackgrounds(all.map(function (r) { return [COLORS[r[4]] || null]; }));
  s.hideColumns(13, 2);
}

function writeSummary() {
  const tasks = sheet(TASKS);
  const s = sheet(SUMMARY);
  const last = tasks.getLastRow();
  const rows = last > 1 ? tasks.getRange(2, 1, last - 1, HEAD.length).getValues() : [];
  const people = {};
  rows.forEach(function (r) {
    const id = r[HEAD.length - 1];
    if (!people[id]) people[id] = { name: r[0], n: {} };
    people[id].n[r[4]] = (people[id].n[r[4]] || 0) + 1;
  });
  const out = [['Pengguna'].concat(STATUS, ['Total', 'Selesai (%)', 'Diperbarui'])];
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  Object.keys(people).forEach(function (id) {
    const p = people[id];
    const counts = STATUS.map(function (x) { return p.n[x] || 0; });
    const total = counts.reduce(function (a, b) { return a + b; }, 0);
    out.push([p.name].concat(counts, [total, total ? Math.round((counts[2] / total) * 100) : 0, stamp]));
  });
  s.clearContents();
  s.getRange(1, 1, out.length, out[0].length).setValues(out);
  s.getRange(1, 1, 1, out[0].length).setFontWeight('bold').setBackground('#f0a020');
  s.setFrozenRows(1);
}
