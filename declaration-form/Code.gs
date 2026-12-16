// Google Apps Script – receives the signed PDF from the form page and saves it in the Drive folder.
const FOLDER_ID = '1BppFSMyo2rCYFvHBLvOGV6DqBNPAdWkw';   // חתימות גרעין משימה
const MAX_BYTES = 3 * 1024 * 1024;

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const bytes = Utilities.base64Decode(d.pdf);
    if (bytes.length > MAX_BYTES) throw new Error('too large');
    if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') throw new Error('not a pdf');
    const clean = s => String(s || '').replace(/[\\/:*?"<>|\n\r]/g, '').slice(0, 60);
    const stamp = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd HH-mm');
    const blob = Utilities.newBlob(bytes, 'application/pdf', 'תצהיר_' + clean(d.name) + '_' + clean(d.tz) + '_' + stamp + '.pdf');
    DriveApp.getFolderById(FOLDER_ID).createFile(blob);
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('error: ' + err.message);
  }
}
