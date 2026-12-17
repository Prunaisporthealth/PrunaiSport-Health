import assert from 'node:assert/strict';
import test from 'node:test';
import { getActionErrorMessage } from '../src/action-error.mjs';

test('translates unknown backend actions into Thai guidance', () => {
  assert.equal(
    getActionErrorMessage('Unknown action'),
    'ระบบจองยังไม่ได้อัปเดต กรุณาติดต่อเจ้าหน้าที่'
  );
});

test('preserves other backend errors', () => {
  assert.equal(getActionErrorMessage('เซิร์ฟเวอร์ไม่พร้อม'), 'เซิร์ฟเวอร์ไม่พร้อม');
});

test('uses the screen-specific fallback when the backend has no error', () => {
  assert.equal(getActionErrorMessage('', 'โหลดตารางสนามไม่สำเร็จ'), 'โหลดตารางสนามไม่สำเร็จ');
});
