// Paste into Extensions > Apps Script while signed in as montagepkoffical@gmail.com.
// Set WEBHOOK_SECRET in Project Settings > Script properties before deployment.
const SPREADSHEET_ID = '1UnR0LlvoGTjUQEaL8KnsggRUXlwwY1zeObKbx_NvCbM';
const TAB_NAME = 'Orders';
const HEADERS = [
  'Order ID', 'Order #', 'Created', 'Channel', 'Status', 'Customer', 'Email',
  'Phone', 'Address line 1', 'Address line 2', 'City', 'Postal code', 'Country',
  'Items', 'Currency', 'Subtotal', 'Discount', 'Total', 'Status updated'
];

function textCell(value) {
  const text = String(value == null ? '' : value);
  // Customer input must stay plain text, even if it starts with a formula character.
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

function respond(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
  if (!secret || !e || !e.parameter || e.parameter.token !== secret) {
    return respond({ ok: false, error: 'Unauthorized' });
  }
  let payload;
  try { payload = JSON.parse(e.postData.contents); }
  catch (_) { return respond({ ok: false, error: 'Invalid JSON' }); }
  if (!['INSERT', 'UPDATE'].includes(payload.type) || payload.schema !== 'public'
      || payload.table !== 'orders' || !payload.record || !payload.record.id) {
    return respond({ ok: false, error: 'Unexpected event' });
  }

  const order = payload.record;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName(TAB_NAME) || spreadsheet.insertSheet(TAB_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    }
    const match = sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, 1)
      .createTextFinder(String(order.id)).matchEntireCell(true).findNext();
    if (match) {
      // Script writes do not run the installable onEdit trigger.
      const previousTime = new Date(sheet.getRange(match.getRow(), 19).getValue()).getTime() || 0;
      const incomingTime = new Date(order.status_updated_at || order.created_at).getTime() || 0;
      if (incomingTime >= previousTime) {
        sheet.getRange(match.getRow(), 5).setValue(textCell(order.status));
        sheet.getRange(match.getRow(), 19).setValue(new Date(incomingTime));
      }
      return respond({ ok: true, updated: true });
    }
    sheet.appendRow([
      textCell(order.id), Number(order.order_number), new Date(order.created_at),
      textCell(order.channel), textCell(order.status), textCell(order.customer_name),
      textCell(order.customer_email), textCell(order.customer_phone),
      textCell(order.address_line1), textCell(order.address_line2),
      textCell(order.city), textCell(order.postal_code), textCell(order.country),
      textCell(order.items_summary), textCell(order.currency),
      Number(order.subtotal_minor) / 100, Number(order.discount_minor) / 100,
      Number(order.total_minor) / 100, new Date(order.status_updated_at || order.created_at)
    ]);
    return respond({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Run once in Apps Script after setting STATUS_SYNC_URL and STATUS_SYNC_SECRET.
function installStatusEditTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === 'onOrderStatusEdit')
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('onOrderStatusEdit')
    .forSpreadsheet(SPREADSHEET_ID).onEdit().create();
}

function onOrderStatusEdit(e) {
  if (!e || !e.range || e.range.getSheet().getName() !== TAB_NAME
      || e.range.getRow() < 2 || e.range.getColumn() !== 5
      || e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1) return;
  const sheet = e.range.getSheet();
  const desired = String(e.value || '').toLowerCase().trim();
  const previous = String(e.oldValue || '').toLowerCase().trim();
  if (!['pending', 'confirmed', 'cancelled', 'fulfilled'].includes(desired)
      || !['pending', 'confirmed', 'cancelled', 'fulfilled'].includes(previous)) {
    e.range.setValue(previous || 'pending');
    e.range.setNote('Change one Status cell from a valid status.');
    return;
  }
  if (desired === previous) return;
  const orderId = String(sheet.getRange(e.range.getRow(), 1).getValue()).trim();
  const properties = PropertiesService.getScriptProperties();
  const url = properties.getProperty('STATUS_SYNC_URL');
  const secret = properties.getProperty('STATUS_SYNC_SECRET');
  if (!url || !secret || !/^[0-9a-f-]{36}$/i.test(orderId)) {
    e.range.setValue(previous);
    e.range.setNote('Status sync is not configured.');
    return;
  }
  try {
    const response = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-sync-secret': secret },
      payload: JSON.stringify({ orderId: orderId, status: desired, expectedStatus: previous })
    });
    const result = JSON.parse(response.getContentText());
    if (response.getResponseCode() !== 200 || result.status !== desired) {
      e.range.setValue(result.status || previous);
      if (result.statusUpdatedAt) sheet.getRange(e.range.getRow(), 19).setValue(new Date(result.statusUpdatedAt));
      e.range.setNote(result.message || 'Status update failed. Check the Supabase order.');
      return;
    }
    if (result.statusUpdatedAt) sheet.getRange(e.range.getRow(), 19).setValue(new Date(result.statusUpdatedAt));
    e.range.clearNote();
  } catch (_) {
    e.range.setValue(previous);
    e.range.setNote('Status sync failed. Try again after checking the website endpoint.');
  }
}
