import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const script = readFileSync(new URL('../Code.gs', import.meta.url), 'utf8');

function createSheet(rows) {
  const headers = [
    'id', 'date', 'slots', 'name', 'phone', 'amount', 'status', 'slipUrl', 'note',
    'userEmail', 'createdAt', 'publicName'
  ];
  const data = [headers, ...rows];
  return {
    getLastRow: () => data.length,
    getLastColumn: () => headers.length,
    getDataRange: () => ({ getValues: () => data }),
    getRange(row, column, rowCount = 1, columnCount = 1) {
      return {
        getValues: () => data.slice(row - 1, row - 1 + rowCount)
          .map((values) => values.slice(column - 1, column - 1 + columnCount)),
        setValue(value) {
          data[row - 1][column - 1] = value;
        },
        setValues(values) {
          data[row - 1].splice(column - 1, values[0].length, ...values[0]);
        }
      };
    },
    appendRow(row) {
      data.push(row);
    },
    rows: data
  };
}

function loadScript(bookings) {
  const sheet = createSheet(bookings);
  const cacheValues = new Map();
  const cache = {
    get: (key) => cacheValues.get(key) || null,
    put: (key, value) => cacheValues.set(key, value),
    remove: (key) => cacheValues.delete(key)
  };
  let uuid = 0;
  const toBuffer = (value) => Array.isArray(value)
    ? Buffer.from(value.map((byte) => byte < 0 ? byte + 256 : byte))
    : value;
  const context = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (name) => name === 'Bookings' ? sheet : null })
    },
    CacheService: { getScriptCache: () => cache },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock() {} })
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return { text, setMimeType() { return this; } };
      }
    },
    Utilities: {
      formatDate: () => '2026-03-19',
      Charset: { UTF_8: 'utf8' },
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (algorithm, value) =>
        [...createHash(algorithm).update(value).digest()].map((byte) => byte > 127 ? byte - 256 : byte),
      computeHmacSha256Signature: (value, key) =>
        [...createHmac('sha256', key).update(toBuffer(value)).digest()]
          .map((byte) => byte > 127 ? byte - 256 : byte),
      getUuid: () => `uuid-${++uuid}`
    }
  };
  vm.runInNewContext(script, context);
  return { context, sheet };
}

test('public availability returns only today and allowlisted display fields', () => {
  const { context } = loadScript([
    [
      'b1', '2026-03-19', '["19:00"]', 'Team One', '0812345678', 100, 'approved',
      'https://drive.example/slip', 'private note', 'person@example.com', 'created', 'Team One'
    ],
    [
      'b2', '2026-03-19', '["20:00"]', 'Legacy Person', '0899999999', 100, 'approved',
      'https://drive.example/private', 'old note', 'legacy@example.com', 'created', ''
    ],
    [
      'b3', '2026-03-20', '["21:00"]', 'Tomorrow Team', '0800000000', 100, 'approved',
      '', '', '', 'created', 'Tomorrow Team'
    ]
  ]);

  const result = JSON.parse(context.doGet({ parameter: { action: 'availability' } }).text);

  assert.equal(result.ok, true);
  assert.equal(result.bookings.length, 2);
  assert.deepEqual(Object.keys(result.bookings[0]).sort(), ['date', 'publicName', 'slot', 'status']);
  assert.equal(result.bookings[0].publicName, 'Team One');
  assert.equal(result.bookings[1].publicName, '');
  assert.equal(result.bookings.some((booking) => booking.slot === '21:00'), false);
});

test('unauthenticated mutation is rejected before touching the bookings sheet', () => {
  const { context, sheet } = loadScript([]);

  const result = JSON.parse(context.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'create',
        name: 'Unauthorised Team',
        date: '2026-03-19',
        slots: ['19:00']
      })
    }
  }).text);

  assert.equal(result.ok, false);
  assert.equal(sheet.rows.length, 1);
});

test('public booking reserves an available slot and keeps phone private', () => {
  const { context, sheet } = loadScript([]);
  const post = (body) => context.doPost({ postData: { contents: JSON.stringify(body) } });

  const invalidPhone = JSON.parse(post({
    action: 'publicCreate',
    name: 'Team Two',
    phone: 'not a phone',
    date: '2026-03-20',
    slots: ['20:00']
  }).text);
  assert.equal(invalidPhone.ok, false);
  assert.equal(sheet.rows.length, 1);

  const result = JSON.parse(post({
    action: 'publicCreate',
    name: 'Team Two',
    phone: '081-234-5678',
    date: '2026-03-20',
    slots: ['20:00']
  }).text);

  assert.equal(result.ok, true);
  assert.equal(sheet.rows.length, 2);
  assert.equal(sheet.rows[1][4], '0812345678');

  const conflict = JSON.parse(post({
    action: 'publicCreate',
    name: 'Another Team',
    phone: '0899999999',
    date: '2026-03-20',
    slots: ['20:00']
  }).text);
  assert.equal(conflict.ok, false);
  assert.equal(sheet.rows.length, 2);

  const publicResult = JSON.parse(context.doGet({
    parameter: { action: 'availability', date: '2026-03-20' }
  }).text);
  assert.equal(publicResult.bookings[0].publicName, 'Team Two');
  assert.equal('phone' in publicResult.bookings[0], false);
});

test('team names beginning with formula characters are stored as text', () => {
  const formulaName = '=IMPORTXML("https://example.com/data","//data")';
  const { context, sheet } = loadScript([]);
  const result = JSON.parse(context.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'publicCreate',
        name: formulaName,
        phone: '0812345678',
        date: '2026-03-20',
        slots: ['20:00']
      })
    }
  }).text);

  assert.equal(result.ok, true);
  assert.equal(sheet.rows[1][3], `'${formulaName}`);
  assert.equal(sheet.rows[1][11], `'${formulaName}`);
  for (const prefix of ['=', '+', '-', '@']) {
    assert.equal(context.escapeSheetText(`${prefix}team`), `'${prefix}team`);
  }

  const publicResult = JSON.parse(context.doGet({
    parameter: { action: 'availability', date: '2026-03-20' }
  }).text);
  assert.equal(publicResult.bookings[0].publicName, formulaName);
});

test('admin updates store formula-like public names as text', () => {
  const formulaName = '=HYPERLINK("https://example.com")';
  const { context, sheet } = loadScript([[
    'booking-1', '2026-03-19', '["19:00"]', 'Old Team', '', '', 'booked', '', '', '', 'created',
    'Old Team'
  ]]);

  const result = JSON.parse(context.mutateBooking({
    action: 'update',
    id: 'booking-1',
    name: formulaName,
    date: '2026-03-20',
    slots: ['20:00']
  }).text);

  assert.equal(result.ok, true);
  assert.equal(sheet.rows[1][11], `'${formulaName}`);
  const publicResult = JSON.parse(context.doGet({
    parameter: { action: 'availability', date: '2026-03-20' }
  }).text);
  assert.equal(publicResult.bookings[0].publicName, formulaName);
});

test('public bookings are limited per phone number', () => {
  const { context, sheet } = loadScript([]);
  const post = (date) => JSON.parse(context.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'publicCreate',
        name: 'Team',
        phone: '0812345678',
        date,
        slots: ['19:00']
      })
    }
  }).text);

  ['2026-03-20', '2026-03-21', '2026-03-22', '2026-03-23', '2026-03-24']
    .forEach((date) => assert.equal(post(date).ok, true));

  assert.equal(post('2026-03-25').ok, false);
  assert.equal(sheet.rows.length, 6);
});

test('admin password hashes verify and legacy hashes are upgraded', () => {
  const { context } = loadScript([]);
  const password = 'a-long-admin-password';
  const passwordHash = context.hashAdminPassword(password);

  assert.match(passwordHash, /^pbkdf2-sha256\$100000\$/);
  assert.equal(context.verifyAdminPassword(password, passwordHash).ok, true);
  assert.equal(context.verifyAdminPassword('incorrect-password', passwordHash).ok, false);

  const legacyHash = createHash('sha256').update(password).digest('hex');
  const upgraded = context.verifyAdminPassword(password, legacyHash);
  assert.equal(upgraded.ok, true);
  assert.equal(context.verifyAdminPassword(password, upgraded.upgradedHash).ok, true);
});
