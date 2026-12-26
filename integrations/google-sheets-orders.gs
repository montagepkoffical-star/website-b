// Paste into Extensions > Apps Script while signed in as montagepkoffical@gmail.com.
// Set WEBHOOK_SECRET in Project Settings > Script properties before deployment.
const SPREADSHEET_ID = '1UnR0LlvoGTjUQEaL8KnsggRUXlwwY1zeObKbx_NvCbM';
const TAB_NAME = 'Orders';
const HEADERS = [
  'Order ID', 'Order #', 'Created', 'Channel', 'Status', 'Customer', 'Email',
  'Phone', 'Address line 1', 'Address line 2', 'City', 'Postal code', 'Country',
  'Items', 'Currency', 'Subtotal', 'Discount', 'Total'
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
  if (payload.type !== 'INSERT' || payload.schema !== 'public'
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
    if (sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, 1)
      .createTextFinder(String(order.id)).matchEntireCell(true).findNext()) {
      return respond({ ok: true, duplicate: true });
    }
    sheet.appendRow([
      textCell(order.id), Number(order.order_number), new Date(order.created_at),
      textCell(order.channel), textCell(order.status), textCell(order.customer_name),
      textCell(order.customer_email), textCell(order.customer_phone),
      textCell(order.address_line1), textCell(order.address_line2),
      textCell(order.city), textCell(order.postal_code), textCell(order.country),
      textCell(order.items_summary), textCell(order.currency),
      Number(order.subtotal_minor) / 100, Number(order.discount_minor) / 100,
      Number(order.total_minor) / 100
    ]);
    return respond({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
