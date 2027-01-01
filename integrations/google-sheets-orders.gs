// Paste into Extensions > Apps Script while signed in as montagepkoffical@gmail.com.
// Set WEBHOOK_SECRET, STATUS_SYNC_URL, and STATUS_SYNC_SECRET in Project Settings > Script properties.
// Then run formatOrdersSheet() and installStatusEditTrigger() once, and Deploy > Manage deployments > Edit > New version.
const SPREADSHEET_ID = '1UnR0LlvoGTjUQEaL8KnsggRUXlwwY1zeObKbx_NvCbM';
const TAB_NAME = 'Orders';
const STATUS_COL = 5;
const STATUS_UPDATED_COL = 19;
const HEADERS = [
  'Order ID', 'Order #', 'Created', 'Channel', 'Status', 'Customer', 'Email',
  'Phone', 'Address line 1', 'Address line 2', 'City', 'Postal code', 'Country',
  'Items', 'Currency', 'Subtotal', 'Discount', 'Total', 'Status updated',
  'Province / Region', 'External ID', 'Click ID (fbc)', 'Browser ID (fbp)',
  'UTM Source', 'UTM Medium', 'UTM Campaign', 'UTM Content', 'UTM Term',
  'UTM Placement', 'Campaign ID', 'Ad Set ID', 'Ad ID', 'Landing Path'
];

const STATUS_META = {
  pending: { label: 'Pending', bg: '#FEF3C7', fg: '#92400E' },
  confirmed: { label: 'Approved', bg: '#DBEAFE', fg: '#1D4ED8' },
  fulfilled: { label: 'Fulfilled', bg: '#DCFCE7', fg: '#166534' },
  cancelled: { label: 'Rejected', bg: '#FEE2E2', fg: '#B91C1C' },
};

const STATUS_ALIASES = {
  pending: 'pending',
  'pending confirmation': 'pending',
  confirmed: 'confirmed',
  approved: 'confirmed',
  'confirmation approved': 'confirmed',
  fulfilled: 'fulfilled',
  delivered: 'fulfilled',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  rejected: 'cancelled',
};

function normalizeStatus_(value) {
  return STATUS_ALIASES[String(value == null ? '' : value).trim().toLowerCase()] || '';
}

function displayLabel_(canonicalStatus) {
  const meta = STATUS_META[canonicalStatus];
  return meta ? meta.label : String(canonicalStatus || 'Pending');
}

function applyStatusStyle_(range, canonicalStatus) {
  const meta = STATUS_META[canonicalStatus];
  if (!meta) return;
  range.setBackground(meta.bg).setFontColor(meta.fg).setFontWeight('bold');
}

function buildStatusValidation_() {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(['Pending', 'Approved', 'Fulfilled', 'Rejected'], true)
    .setAllowInvalid(false)
    .build();
}

function ensureHeadersAndFormatting_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  } else {
    const existingCols = sheet.getLastColumn();
    if (existingCols < HEADERS.length) {
      sheet.getRange(1, existingCols + 1, 1, HEADERS.length - existingCols)
        .setValues([HEADERS.slice(existingCols)]);
    }
  }
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');

  const maxRows = Math.max(sheet.getMaxRows() - 1, 999);
  const statusRange = sheet.getRange(2, STATUS_COL, maxRows, 1);
  statusRange.setDataValidation(buildStatusValidation_());

  const rules = Object.keys(STATUS_META).map(key => {
    const meta = STATUS_META[key];
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(meta.label)
      .setBackground(meta.bg)
      .setFontColor(meta.fg)
      .setBold(true)
      .setRanges([statusRange])
      .build();
  });
  sheet.setConditionalFormatRules(rules);
}

// Run once from Apps Script to convert existing rows, append new header columns, and add dropdowns + colors immediately.
function formatOrdersSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(TAB_NAME);
  if (!sheet) return;
  ensureHeadersAndFormatting_(sheet);

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const existingRange = sheet.getRange(2, STATUS_COL, lastRow - 1, 1);
    const values = existingRange.getValues();
    for (let i = 0; i < values.length; i++) {
      const canonical = normalizeStatus_(values[i][0]);
      if (canonical) {
        const cell = sheet.getRange(i + 2, STATUS_COL);
        const label = displayLabel_(canonical);
        if (String(values[i][0]).trim() !== label) {
          cell.setValue(label);
        }
        applyStatusStyle_(cell, canonical);
      }
    }
  }
}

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
  const matchData = payload.match_data || {};
  const canonical = normalizeStatus_(order.status) || 'pending';
  const statusLabel = displayLabel_(canonical);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = spreadsheet.getSheetByName(TAB_NAME);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(TAB_NAME);
    }
    if (sheet.getLastRow() === 0 || sheet.getLastColumn() < HEADERS.length) {
      ensureHeadersAndFormatting_(sheet);
    }
    const match = sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, 1)
      .createTextFinder(String(order.id)).matchEntireCell(true).findNext();
    if (match) {
      // Script writes do not run the installable onEdit trigger.
      const rowNum = match.getRow();
      const prevCellVal = sheet.getRange(rowNum, STATUS_UPDATED_COL).getValue();
      const previousTime = prevCellVal ? (new Date(prevCellVal).getTime() || 0) : 0;
      const incomingTime = new Date(order.status_updated_at || order.created_at).getTime() || 0;
      if (incomingTime + 1000 >= previousTime) {
        const statusCell = sheet.getRange(rowNum, STATUS_COL);
        statusCell.setDataValidation(buildStatusValidation_());
        statusCell.setValue(textCell(statusLabel));
        applyStatusStyle_(statusCell, canonical);
        sheet.getRange(rowNum, STATUS_UPDATED_COL).setValue(new Date(incomingTime));
      }
      if (order.province || matchData.external_id || matchData.fbc || matchData.fbclid || matchData.fbp) {
        sheet.getRange(rowNum, 20, 1, 4).setValues([[
          textCell(order.province || ''),
          textCell(matchData.external_id || ''),
          textCell(matchData.fbc || matchData.fbclid || ''),
          textCell(matchData.fbp || '')
        ]]);
      }
      if (order.utm_source || order.utm_campaign || order.utm_content || order.utm_term || order.utm_placement || order.ad_campaign_id || order.adset_id || order.ad_id || order.landing_path) {
        sheet.getRange(rowNum, 24, 1, 10).setValues([[
          textCell(order.utm_source || ''),
          textCell(order.utm_medium || ''),
          textCell(order.utm_campaign || ''),
          textCell(order.utm_content || ''),
          textCell(order.utm_term || ''),
          textCell(order.utm_placement || ''),
          textCell(order.ad_campaign_id || ''),
          textCell(order.adset_id || ''),
          textCell(order.ad_id || ''),
          textCell(order.landing_path || '')
        ]]);
      }
      return respond({ ok: true, updated: true });
    }
    sheet.appendRow([
      textCell(order.id), Number(order.order_number), new Date(order.created_at),
      textCell(order.channel), textCell(statusLabel), textCell(order.customer_name),
      textCell(order.customer_email), textCell(order.customer_phone),
      textCell(order.address_line1), textCell(order.address_line2),
      textCell(order.city), textCell(order.postal_code), textCell(order.country),
      textCell(order.items_summary), textCell(order.currency),
      Number(order.subtotal_minor) / 100, Number(order.discount_minor) / 100,
      Number(order.total_minor) / 100, new Date(order.status_updated_at || order.created_at),
      textCell(order.province || ''),
      textCell(matchData.external_id || ''),
      textCell(matchData.fbc || matchData.fbclid || ''),
      textCell(matchData.fbp || ''),
      textCell(order.utm_source || ''),
      textCell(order.utm_medium || ''),
      textCell(order.utm_campaign || ''),
      textCell(order.utm_content || ''),
      textCell(order.utm_term || ''),
      textCell(order.utm_placement || ''),
      textCell(order.ad_campaign_id || ''),
      textCell(order.adset_id || ''),
      textCell(order.ad_id || ''),
      textCell(order.landing_path || '')
    ]);
    const newStatusCell = sheet.getRange(sheet.getLastRow(), STATUS_COL);
    newStatusCell.setDataValidation(buildStatusValidation_());
    applyStatusStyle_(newStatusCell, canonical);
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
  formatOrdersSheet();
}

function onOrderStatusEdit(e) {
  if (!e || !e.range || e.range.getSheet().getName() !== TAB_NAME
      || e.range.getRow() < 2 || e.range.getColumn() !== STATUS_COL
      || e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1) return;
  const sheet = e.range.getSheet();
  const rawNew = e.value !== undefined ? e.value : e.range.getValue();
  const desired = normalizeStatus_(rawNew);
  const previous = normalizeStatus_(e.oldValue);
  if (!desired) {
    const fallback = previous || 'pending';
    e.range.setValue(displayLabel_(fallback));
    applyStatusStyle_(e.range, fallback);
    e.range.setNote('Choose Pending, Approved, Fulfilled, or Rejected from the Status dropdown.');
    return;
  }
  if (previous && desired === previous) {
    e.range.setValue(displayLabel_(desired));
    applyStatusStyle_(e.range, desired);
    return;
  }
  const orderId = String(sheet.getRange(e.range.getRow(), 1).getValue()).replace(/^'+/, '').trim();
  const properties = PropertiesService.getScriptProperties();
  const url = properties.getProperty('STATUS_SYNC_URL');
  const secret = properties.getProperty('STATUS_SYNC_SECRET');
  if (!url || !secret || !/^[0-9a-f-]{36}$/i.test(orderId)) {
    if (previous) {
      e.range.setValue(displayLabel_(previous));
      applyStatusStyle_(e.range, previous);
    }
    e.range.setNote('Status sync is not configured.');
    return;
  }
  try {
    const payload = { orderId: orderId, status: desired };
    if (previous) payload.expectedStatus = previous;
    const response = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-sync-secret': secret },
      payload: JSON.stringify(payload)
    });
    const result = JSON.parse(response.getContentText());
    const resultCanonical = normalizeStatus_(result.status) || previous || 'pending';
    if (response.getResponseCode() !== 200 || resultCanonical !== desired) {
      e.range.setValue(displayLabel_(resultCanonical));
      applyStatusStyle_(e.range, resultCanonical);
      if (result.statusUpdatedAt) sheet.getRange(e.range.getRow(), STATUS_UPDATED_COL).setValue(new Date(result.statusUpdatedAt));
      e.range.setNote(result.message || 'Status update failed. Check the Supabase order.');
      return;
    }
    e.range.setValue(displayLabel_(desired));
    applyStatusStyle_(e.range, desired);
    if (result.statusUpdatedAt) sheet.getRange(e.range.getRow(), STATUS_UPDATED_COL).setValue(new Date(result.statusUpdatedAt));
    e.range.clearNote();
  } catch (_) {
    if (previous) {
      e.range.setValue(displayLabel_(previous));
      applyStatusStyle_(e.range, previous);
    }
    e.range.setNote('Status sync failed. Try again after checking the website endpoint.');
  }
}
