export function getActionErrorMessage(error, fallback = 'เชื่อมต่อระบบไม่สำเร็จ') {
  if (error === 'Unknown action') return 'ระบบจองยังไม่ได้อัปเดต กรุณาติดต่อเจ้าหน้าที่';
  return error || fallback;
}
