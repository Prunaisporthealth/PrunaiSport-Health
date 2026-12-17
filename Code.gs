const SHEET_BOOKINGS = 'Bookings';
const SHEET_USERS = 'Users';
const TIME_ZONE = 'Asia/Bangkok';
const SESSION_TTL_SECONDS = 3600;
const PASSWORD_HASH_ITERATIONS = 100000;
const BOOKING_HEADERS = [
  'id', 'date', 'slots', 'name', 'phone', 'amount', 'status', 'slipUrl', 'note', 'userEmail',
  'createdAt', 'publicName'
];
const USER_HEADERS = [
  'id', 'name', 'email', 'phone', 'passwordHash', 'provider', 'role', 'status', 'createdAt',
  'lastLoginAt', 'lastActiveAt'
];
const SLOT_IDS = ['19:00', '20:00', '21:00', '22:00', '23:00'];

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action && action !== 'availability') return jsonOut({ ok: false, error: 'Unknown action' });

  try {
    const today = Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');
    const date = String((e && e.parameter && e.parameter.date) || today);
    if (!isValidDate(date) || date < today) {
      return jsonOut({ ok: false, error: 'วันที่ที่เลือกไม่ถูกต้อง' });
    }
    const bookings = readBookings()
      .filter(b => b.date === date && String(b.status || '').trim().toLowerCase() !== 'cancelled')
      .flatMap(b => b.slots.map(slot => ({
        date: b.date,
        slot: slot,
        status: 'booked',
        publicName: b.publicName
      })));

    return jsonOut({
      ok: true,
      date: date,
      updatedAt: new Date().toISOString(),
      bookings: bookings
    });
  } catch (error) {
    console.error(error);
    return jsonOut({ ok: false, error: 'โหลดตารางสนามไม่สำเร็จ กรุณาลองอีกครั้ง' });
  }
}

function doPost(e) {
  let data;
  try {
    const body = e && e.postData && e.postData.contents;
    if (!body || body.length > 20000) throw new Error('Invalid request');
    data = JSON.parse(body);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid request');
  } catch (error) {
    return jsonOut({ ok: false, error: 'Invalid request' });
  }

  if (data.action === 'adminLogin') return adminLogin(data);
  if (data.action === 'adminLogout') return adminLogout(data);
  if (data.action === 'publicCreate') return mutateBooking(data, true);

  const email = getAdminSessionEmail(data.sessionToken);
  if (!email) return jsonOut({ ok: false, error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' });

  if (data.action === 'listAdmin') {
    const bookings = readBookings().map(b => ({
      id: b.id,
      date: b.date,
      slots: b.slots,
      name: b.name || '',
      phone: b.phone || '',
      publicName: b.publicName || '',
      status: b.status || 'booked',
      createdAt: b.createdAt || ''
    }));
    return jsonOut({ ok: true, bookings: bookings });
  }

  if (data.action === 'create' || data.action === 'update' || data.action === 'cancel') {
    return mutateBooking(data);
  }

  return jsonOut({ ok: false, error: 'Unknown action' });
}

function adminLogin(data) {
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 256) {
    return jsonOut({ ok: false, error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  }

  const cache = CacheService.getScriptCache();
  const attemptKey = 'login-fail:' + sha256(email);
  if (Number(cache.get(attemptKey) || 0) >= 5) {
    return jsonOut({ ok: false, error: 'เข้าสู่ระบบไม่สำเร็จหลายครั้ง กรุณาลองใหม่ภายหลัง' });
  }

  const users = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_USERS, USER_HEADERS);
  const headers = getHeaders(users);
  const rows = users.getDataRange().getValues();
  let userRow = -1;
  let user = null;
  for (let i = 1; i < rows.length; i++) {
    const candidate = rowToObject(headers, rows[i]);
    if (String(candidate.email || '').trim().toLowerCase() === email) {
      userRow = i + 1;
      user = candidate;
      break;
    }
  }

  const passwordResult = user && verifyAdminPassword(password, String(user.passwordHash || ''));
  if (!isActiveAdmin(user) || !passwordResult.ok) {
    cache.put(attemptKey, String(Number(cache.get(attemptKey) || 0) + 1), 900);
    return jsonOut({ ok: false, error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  }

  if (passwordResult.upgradedHash) {
    users.getRange(userRow, headers.indexOf('passwordHash') + 1).setValue(passwordResult.upgradedHash);
  }
  cache.remove(attemptKey);

  const token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('admin-session:' + sha256(token), email, SESSION_TTL_SECONDS);
  users.getRange(userRow, headers.indexOf('lastLoginAt') + 1).setValue(new Date().toISOString());
  return jsonOut({ ok: true, sessionToken: token, email: email });
}

function adminLogout(data) {
  const token = String(data.sessionToken || '');
  if (token) CacheService.getScriptCache().remove('admin-session:' + sha256(token));
  return jsonOut({ ok: true });
}

function getAdminSessionEmail(token) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) return '';
  const cache = CacheService.getScriptCache();
  const key = 'admin-session:' + sha256(token);
  const email = cache.get(key);
  if (!email) return '';

  const sheet = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_USERS, USER_HEADERS);
  const headers = getHeaders(sheet);
  const rows = sheet.getDataRange().getValues();
  const isAdmin = rows.slice(1).some(row => {
    const user = rowToObject(headers, row);
    return String(user.email || '').trim().toLowerCase() === email && isActiveAdmin(user);
  });
  if (!isAdmin) {
    cache.remove(key);
    return '';
  }
  return email;
}

function mutateBooking(data, publicRequest) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return jsonOut({ ok: false, error: 'ระบบกำลังบันทึกข้อมูล กรุณาลองอีกครั้ง' });

  try {
    const action = publicRequest ? 'create' : data.action;
    const sheet = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_BOOKINGS, BOOKING_HEADERS);
    const headers = getHeaders(sheet);
    const rows = sheet.getDataRange().getValues();
    const bookings = rows.slice(1).map((row, i) => ({
      rowNumber: i + 2,
      booking: rowToObject(headers, row)
    }));

    if (action === 'cancel') {
      const current = bookings.find(item => String(item.booking.id) === String(data.id));
      if (!current) return jsonOut({ ok: false, error: 'ไม่พบรายการจอง' });
      setCell(sheet, current.rowNumber, headers, 'status', 'cancelled');
      return jsonOut({ ok: true });
    }

    const name = String(data.name || '').trim();
    const date = String(data.date || '');
    const slots = normalizeSlots(data.slots);
    const phone = publicRequest ? normalizeThaiPhone(data.phone) : '';
    if (!isValidDate(date) || name.length < 2 || name.length > 80 || /[\u0000-\u001f]/.test(name)) {
      return jsonOut({ ok: false, error: 'กรุณาตรวจสอบวันที่และชื่อทีม' });
    }
    if (publicRequest && !phone) {
      return jsonOut({ ok: false, error: 'กรุณาระบุเบอร์โทรศัพท์ที่ถูกต้อง' });
    }
    if (action === 'create' && date < Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd')) {
      return jsonOut({ ok: false, error: 'ไม่สามารถเพิ่มรายการจองย้อนหลังได้' });
    }
    if (!slots.length) return jsonOut({ ok: false, error: 'กรุณาเลือกช่วงเวลาอย่างน้อย 1 รอบ' });

    const id = String(data.id || '');
    if (action === 'update' && !bookings.some(item => String(item.booking.id) === id)) {
      return jsonOut({ ok: false, error: 'ไม่พบรายการจอง' });
    }

    const hasConflict = bookings.some(item => {
      const booking = item.booking;
      return String(booking.id) !== id &&
        formatDateYMD(booking.date) === date &&
        String(booking.status || '').trim().toLowerCase() !== 'cancelled' &&
        booking.slots.some(slot => slots.indexOf(slot) !== -1);
    });
    if (hasConflict) return jsonOut({ ok: false, error: 'ช่วงเวลานี้มีผู้จองแล้ว กรุณาอัปเดตตารางใหม่' });

    if (action === 'create') {
      if (publicRequest) {
        const cache = CacheService.getScriptCache();
        const rateKey = 'public-booking:' + sha256(phone);
        const count = Number(cache.get(rateKey) || 0);
        if (count >= 5) {
          return jsonOut({ ok: false, error: 'ส่งคำขอจองบ่อยเกินไป กรุณาลองใหม่ภายหลัง' });
        }
        // shortcut: per-phone cache limits repeated bookings, not distributed spam; add CAPTCHA if abuse appears.
        cache.put(rateKey, String(count + 1), 3600);
      }
      const booking = {
        id: Utilities.getUuid(),
        date: date,
        slots: JSON.stringify(slots),
        name: escapeSheetText(name),
        phone: phone,
        status: 'booked',
        createdAt: new Date().toISOString(),
        publicName: escapeSheetText(name)
      };
      sheet.appendRow(headers.map(header => booking[header] === undefined ? '' : booking[header]));
      return jsonOut({ ok: true });
    }

    const current = bookings.find(item => String(item.booking.id) === id);
    setCell(sheet, current.rowNumber, headers, 'date', "'" + date);
    setCell(sheet, current.rowNumber, headers, 'slots', JSON.stringify(slots));
    setCell(sheet, current.rowNumber, headers, 'publicName', escapeSheetText(name));
    setCell(sheet, current.rowNumber, headers, 'status', 'booked');
    return jsonOut({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonOut({ ok: false, error: 'บันทึกรายการไม่สำเร็จ กรุณาลองอีกครั้ง' });
  } finally {
    lock.releaseLock();
  }
}

function setupAdminAccount() {
  const ui = SpreadsheetApp.getUi();
  const emailInput = ui.prompt('ตั้งค่าผู้ดูแลระบบ', 'อีเมลแอดมิน', ui.ButtonSet.OK_CANCEL);
  if (emailInput.getSelectedButton() !== ui.Button.OK) return;
  const email = emailInput.getResponseText().trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('รูปแบบอีเมลไม่ถูกต้อง');

  const passwordInput = ui.prompt('ตั้งค่าผู้ดูแลระบบ', 'รหัสผ่านอย่างน้อย 12 ตัวอักษร', ui.ButtonSet.OK_CANCEL);
  if (passwordInput.getSelectedButton() !== ui.Button.OK) return;
  const password = passwordInput.getResponseText();
  if (password.length < 12 || password.length > 256) throw new Error('รหัสผ่านต้องมี 12-256 ตัวอักษร');

  const sheet = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_USERS, USER_HEADERS);
  const headers = getHeaders(sheet);
  const rows = sheet.getDataRange().getValues();
  const existingIndex = rows.slice(1).findIndex(row =>
    String(row[headers.indexOf('email')] || '').trim().toLowerCase() === email
  );
  const now = new Date().toISOString();
  const values = {
    id: 'admin-' + Utilities.getUuid(),
    name: email,
    email: email,
    phone: '',
    passwordHash: hashAdminPassword(password),
    provider: 'local',
    role: 'admin',
    status: 'active',
    createdAt: now,
    lastLoginAt: '',
    lastActiveAt: ''
  };

  if (existingIndex < 0) {
    sheet.appendRow(headers.map(header => values[header] || ''));
  } else {
    const rowNumber = existingIndex + 2;
    ['name', 'passwordHash', 'role', 'status'].forEach(header =>
      setCell(sheet, rowNumber, headers, header, values[header])
    );
  }
  ui.alert('ตั้งค่าบัญชีแอดมินเรียบร้อย');
}

function verifyAdminPassword(password, storedHash) {
  const parts = storedHash.split('$');
  if (parts.length === 4 && parts[0] === 'pbkdf2-sha256') {
    if (Number(parts[1]) !== PASSWORD_HASH_ITERATIONS || !/^[a-f0-9]{64}$/.test(parts[3])) {
      return { ok: false };
    }
    return { ok: constantTimeEqual(storedHash, hashAdminPassword(password, parts[2])) };
  }
  const legacyHash = sha256(password);
  if (constantTimeEqual(storedHash, legacyHash)) {
    return { ok: true, upgradedHash: hashAdminPassword(password) };
  }
  return { ok: false };
}

function hashAdminPassword(password, salt) {
  const passwordBytes = String(password);
  const saltValue = salt || Utilities.getUuid() + Utilities.getUuid();
  let block = Utilities.computeHmacSha256Signature(
    saltValue + '\x00\x00\x00\x01', passwordBytes, Utilities.Charset.UTF_8
  );
  const derivedKey = block.slice();
  for (let iteration = 1; iteration < PASSWORD_HASH_ITERATIONS; iteration++) {
    block = Utilities.computeHmacSha256Signature(block, passwordBytes);
    for (let index = 0; index < derivedKey.length; index++) {
      derivedKey[index] ^= block[index];
    }
  }
  return 'pbkdf2-sha256$' + PASSWORD_HASH_ITERATIONS + '$' + saltValue + '$' + bytesToHex(derivedKey);
}

function sha256(value) {
  return bytesToHex(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8
  ));
}

function bytesToHex(bytes) {
  return bytes.map(byte => ('0' + ((byte + 256) % 256).toString(16)).slice(-2)).join('');
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

function readBookings() {
  const sheet = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_BOOKINGS, BOOKING_HEADERS);
  const headers = getHeaders(sheet);
  return sheet.getDataRange().getValues().slice(1).map(row => rowToObject(headers, row));
}

function rowToObject(headers, row) {
  const item = {};
  headers.forEach((header, index) => {
    if (header) item[header] = row[index];
  });
  item.date = formatDateYMD(item.date);
  item.name = unescapeSheetText(item.name);
  item.publicName = unescapeSheetText(item.publicName);
  if (Array.isArray(item.slots)) {
    item.slots = item.slots.map(String);
  } else if (typeof item.slots === 'string') {
    const parsed = item.slots ? JSON.parse(item.slots) : [];
    if (!Array.isArray(parsed)) throw new Error('Invalid booking slots');
    item.slots = parsed.map(String);
  } else {
    item.slots = [];
  }
  return item;
}

function escapeSheetText(value) {
  const text = String(value || '');
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function unescapeSheetText(value) {
  const text = String(value || '');
  return /^'[=+\-@]/.test(text) ? text.slice(1) : text;
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    return sheet;
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    return sheet;
  }
  const existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const missing = headers.filter(header => existing.indexOf(header) === -1);
  if (missing.length) {
    sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function getHeaders(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
}

function setCell(sheet, row, headers, header, value) {
  const column = headers.indexOf(header);
  if (column < 0) throw new Error('Missing column');
  sheet.getRange(row, column + 1).setValue(value);
}

function normalizeSlots(value) {
  if (!Array.isArray(value) || value.length > SLOT_IDS.length) return [];
  const slots = [...new Set(value.map(String))];
  if (slots.some(slot => SLOT_IDS.indexOf(slot) === -1)) return [];
  return slots.sort((a, b) => SLOT_IDS.indexOf(a) - SLOT_IDS.indexOf(b));
}

function normalizeThaiPhone(value) {
  const phone = String(value || '').replace(/[\s-]/g, '');
  return /^0\d{8,9}$/.test(phone) ? phone : '';
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function formatDateYMD(value) {
  if (!value) return '';
  if (value instanceof Date) return Utilities.formatDate(value, TIME_ZONE, 'yyyy-MM-dd');
  const text = String(value).trim().replace(/^'/, '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? text.slice(0, 10) :
    Utilities.formatDate(parsed, TIME_ZONE, 'yyyy-MM-dd');
}

function isActiveAdmin(user) {
  if (!user || String(user.role || '').trim().toLowerCase() !== 'admin') return false;
  const status = String(user.status || '').trim().toLowerCase();
  return status === 'active';
}

function jsonOut(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
