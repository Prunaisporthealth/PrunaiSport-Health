import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  Clock,
  Calendar,
  ClipboardCheck,
  CheckCircle2,
  ShieldCheck,
  X,
  LogOut,
  FileImage,
  Trash2,
  Edit3,
  Check,
  Copy,
  Database,
  Plus,
  Mail,
  XCircle,
  RefreshCw,
  ExternalLink,
  Menu
} from 'lucide-react';

const PRICE_PER_HOUR = 100;
const PRODUCTION_GAS_URL =
  'https://script.google.com/macros/s/AKfycbylrgMXD_bIZ6DGqFTeMlDPyKR4BFbTxXOsG7kHfZK1StqubWG9t36qtihqrR4bZYC5/exec';
const PRODUCTION_CLIENT_ID = '662835571801-ujtcdnid1cj12l13df5b8ucp7p3i6pf4.apps.googleusercontent.com';

const TIME_SLOTS = [
  { id: '19:00', label: '19:00 - 20:00 น.' },
  { id: '20:00', label: '20:00 - 21:00 น.' },
  { id: '21:00', label: '21:00 - 22:00 น.' },
  { id: '22:00', label: '22:00 - 23:00 น.' },
  { id: '23:00', label: '23:00 - 00:00 น.' }
];

const GAS_TEMPLATE_CODE = `// วางโค้ดนี้ใน Google Apps Script (Extensions > Apps Script)
const SHEET_BOOKINGS = 'Bookings';
const DRIVE_FOLDER_NAME = 'Prunai_Football_Slips';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'list';
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (action === 'list') {
    const sheet = getOrCreateSheet(ss, SHEET_BOOKINGS, [
      'id', 'date', 'slots', 'name', 'phone', 'amount', 'status', 'slipUrl', 'note', 'userEmail', 'createdAt'
    ]);
    return jsonOut({ ok: true, bookings: sheetToObjects(sheet) });
  }
  return jsonOut({ ok: false, error: 'Unknown action' });
}

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheet(ss, SHEET_BOOKINGS, [
    'id', 'date', 'slots', 'name', 'phone', 'amount', 'status', 'slipUrl', 'note', 'userEmail', 'createdAt'
  ]);

  if (data.action === 'create') {
    let slipUrl = '';
    if (data.slipBase64) {
      slipUrl = saveSlipToDrive(data.slipBase64, data.id);
    }
    sheet.appendRow([
      data.id, data.date, JSON.stringify(data.slots), data.name,
      data.phone, data.amount, data.status || 'pending', slipUrl,
      data.note || '', data.userEmail || '', new Date().toISOString()
    ]);
    return jsonOut({ ok: true, slipUrl: slipUrl });
  }

  if (data.action === 'update') {
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === data.id) {
        const prevStatus = rows[i][6];
        const targetEmail = data.userEmail || rows[i][9];
        sheet.getRange(i + 1, 2).setValue(data.date);
        sheet.getRange(i + 1, 3).setValue(JSON.stringify(data.slots));
        sheet.getRange(i + 1, 4).setValue(data.name);
        sheet.getRange(i + 1, 5).setValue(data.phone);
        sheet.getRange(i + 1, 6).setValue(data.amount);
        sheet.getRange(i + 1, 7).setValue(data.status);
        sheet.getRange(i + 1, 9).setValue(data.note || '');
        if ((data.notifyEmail || prevStatus !== data.status) && targetEmail && (data.status === 'approved' || data.status === 'cancelled')) {
          sendStatusEmail(targetEmail, data.name, data.date, data.slots, data.amount, data.status, data.note || '');
        }
        return jsonOut({ ok: true, emailed: Boolean(targetEmail) });
      }
    }
  }

  if (data.action === 'delete') {
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === data.id) {
        sheet.deleteRow(i + 1);
        return jsonOut({ ok: true });
      }
    }
  }
  return jsonOut({ ok: false, error: 'Action failed' });
}

function saveSlipToDrive(base64Data, fileId) {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(DRIVE_FOLDER_NAME);
  const match = base64Data.match(/^data:(image\\/[a-zA-Z0-9+.-]+);base64,/);
  const mimeType = match ? match[1] : 'image/jpeg';
  const ext = mimeType === 'image/webp' ? '.webp' : mimeType === 'image/png' ? '.png' : '.jpg';
  const cleanBase64 = base64Data.split(',')[1] || base64Data;
  const blob = Utilities.newBlob(Utilities.base64Decode(cleanBase64), mimeType, fileId + ext);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function sendStatusEmail(toEmail, name, date, slots, amount, status, note) {
  const isApproved = status === 'approved';
  const subject = isApproved
    ? '[Prunai sportcenter&health] ยืนยันการอนุมัติจองสนามฟุตบอล (' + date + ')'
    : '[Prunai sportcenter&health] แจ้งผลการจองสนามฟุตบอล: ปฏิเสธ/ยกเลิก (' + date + ')';
  const slotText = Array.isArray(slots) ? slots.join(', ') : String(slots);
  const body =
    'เรียน คุณ' + name + '\\n\\n' +
    (isApproved
      ? 'การจองสนามฟุตบอลหญ้าเทียม เทศบาลตำบลพรุใน ของท่านได้รับการอนุมัติเรียบร้อยแล้ว\\n'
      : 'ขออภัย การจองสนามฟุตบอลหญ้าเทียม เทศบาลตำบลพรุใน ของท่านไม่ได้รับการอนุมัติ/ถูกยกเลิก\\n') +
    'วันที่: ' + date + '\\n' +
    'ช่วงเวลา: ' + slotText + '\\n' +
    'ยอดชำระ: ' + amount + ' บาท\\n' +
    (note ? 'หมายเหตุจากเจ้าหน้าที่: ' + note + '\\n' : '') +
    '\\nขอบคุณที่ใช้บริการ Prunai sportcenter&health';
  MailApp.sendEmail(toEmail, subject, body);
}

function getOrCreateSheet(ss, name, headers) {
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.appendRow(headers);
  }
  return s;
}

function sheetToObjects(sheet) {
  const rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = r[idx]);
    if (typeof obj.slots === 'string') {
      try { obj.slots = JSON.parse(obj.slots); } catch(e) { obj.slots = []; }
    }
    return obj;
  });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;

const DEFAULT_ADMIN_USERS = [
  {
    id: 'u-admin',
    name: 'เจ้าหน้าที่เทศบาลตำบลพรุใน',
    email: 'admin@prunai.go.th',
    phone: '076-599-100',
    password: 'admin1234',
    role: 'admin',
    provider: 'local'
  }
];

function getTodayDateString() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

function formatDateThai(dateStr) {
  if (!dateStr) return '-';
  const normalized = String(dateStr).slice(0, 10);
  const parts = normalized.split('-');
  if (parts.length !== 3) return dateStr;
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const y = parseInt(parts[0], 10) + 543;
  const m = months[parseInt(parts[1], 10) - 1] || parts[1];
  const d = parseInt(parts[2], 10);
  return `${d} ${m} ${y}`;
}

function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function slotLabel(slotId) {
  const found = TIME_SLOTS.find((s) => s.id === slotId);
  return found ? found.label : slotId;
}

function decodeJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const THAI_PHONE_REGEX = /^0\d{8,9}$/;

function normalizePhone(raw) {
  return String(raw || '').replace(/[^0-9]/g, '');
}

function isValidEmail(val) {
  return EMAIL_REGEX.test(String(val || '').trim());
}

function isValidThaiPhone(val) {
  return THAI_PHONE_REGEX.test(normalizePhone(val));
}

function isValidName(val) {
  const s = String(val || '').trim();
  return s.length >= 2 && s.length <= 80 && !/^\d+$/.test(s);
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-rose-700 font-medium">{message}</p>;
}

function StatusBadge({ status }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 border border-emerald-700/30 bg-emerald-50 text-emerald-900 text-xs font-semibold rounded">
        อนุมัติแล้ว
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 border border-amber-700/30 bg-amber-50 text-amber-900 text-xs font-semibold rounded">
        รอตรวจสอบ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 border border-rose-700/30 bg-rose-50 text-rose-900 text-xs font-semibold rounded">
      ปฏิเสธ / ยกเลิก
    </span>
  );
}

function compressSlipImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.onload = (evt) => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไม่สามารถโหลดรูปภาพได้'));
      img.onload = () => {
        const MAX_SIDE = 900;
        let { width, height } = img;
        if (width > MAX_SIDE || height > MAX_SIDE) {
          if (width >= height) {
            height = Math.round((height * MAX_SIDE) / width);
            width = MAX_SIDE;
          } else {
            width = Math.round((width * MAX_SIDE) / height);
            height = MAX_SIDE;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', 0.65);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({
          dataUrl,
          originalKB: Math.max(1, Math.round(file.size / 1024)),
          compressedKB: Math.max(1, Math.round(approxBytes / 1024))
        });
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const todayStr = useMemo(() => getTodayDateString(), []);

  const [currentView, setCurrentView] = useState('booking');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminTab, setAdminTab] = useState('bookings');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [currentUser, setCurrentUser] = useState(() => loadStorage('prunai_current_user', null));
  const [users, setUsers] = useState(() => loadStorage('prunai_users', DEFAULT_ADMIN_USERS));
  const [bookings, setBookings] = useState(() => loadStorage('prunai_bookings', []));
  const [backendConfig, setBackendConfig] = useState(() => {
    const saved = loadStorage('prunai_backend_config', {});
    return {
      gasUrl: saved.gasUrl || PRODUCTION_GAS_URL,
      clientId: saved.clientId || PRODUCTION_CLIENT_ID
    };
  });

  // Booking form state
  const [bookerName, setBookerName] = useState('');
  const [bookerPhone, setBookerPhone] = useState('');
  const [bookerNote, setBookerNote] = useState('');
  const [slipData, setSlipData] = useState('');
  const [slipSizeInfo, setSlipSizeInfo] = useState(null);

  // Auth modal state
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Admin login & filter state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminFilterDate, setAdminFilterDate] = useState('');
  const [adminFilterStatus, setAdminFilterStatus] = useState('all');

  // Backend form state
  const [gasUrlInput, setGasUrlInput] = useState(backendConfig.gasUrl || '');
  const [clientIdInput, setClientIdInput] = useState(backendConfig.clientId || '');

  // Modals: Slip, Edit, Delete Confirm
  const [slipModalBooking, setSlipModalBooking] = useState(null);
  const [editBooking, setEditBooking] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);

  // Email Logs & Toasts
  const [emailLogs, setEmailLogs] = useState(() => loadStorage('prunai_email_logs', []));
  const [bookingErrors, setBookingErrors] = useState({});
  const [authErrors, setAuthErrors] = useState({});
  const [adminLoginErrors, setAdminLoginErrors] = useState({});
  const [editErrors, setEditErrors] = useState({});
  const [backendErrors, setBackendErrors] = useState({});
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const fetchBookingsFromSheet = useCallback(async () => {
    if (!backendConfig.gasUrl) return;
    setIsLoadingBookings(true);
    try {
      const sep = backendConfig.gasUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${backendConfig.gasUrl}${sep}action=list`);
      const json = await res.json();
      if (json && json.ok && Array.isArray(json.bookings)) {
        const normalized = json.bookings
          .map((b) => ({
            ...b,
            date: String(b.date || '').slice(0, 10),
            slots: Array.isArray(b.slots) ? b.slots : [],
            amount: Number(b.amount || 0)
          }))
          .reverse();
        setBookings(normalized);
      }
    } catch {
      notify('โหลดข้อมูลจาก Google Sheet ไม่สำเร็จ กำลังแสดงข้อมูลล่าสุดในเครื่อง', 'error');
    } finally {
      setIsLoadingBookings(false);
    }
  }, [backendConfig.gasUrl, notify]);

  useEffect(() => {
    const styleId = 'prunai-fullscreen-override';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent =
        'html, body, body > div { width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important; border: none !important; text-align: left !important; }';
      document.head.appendChild(style);
    }
  }, []);

  useEffect(() => {
    fetchBookingsFromSheet();
  }, [fetchBookingsFromSheet]);

  useEffect(() => {
    saveStorage('prunai_current_user', currentUser);
    if (currentUser) {
      if (!bookerName) setBookerName(currentUser.name || '');
      if (!bookerPhone && currentUser.phone) setBookerPhone(currentUser.phone);
    }
  }, [currentUser]);

  useEffect(() => {
    saveStorage('prunai_users', users);
  }, [users]);

  useEffect(() => {
    saveStorage('prunai_bookings', bookings);
  }, [bookings]);

  useEffect(() => {
    saveStorage('prunai_backend_config', backendConfig);
  }, [backendConfig]);

  useEffect(() => {
    saveStorage('prunai_email_logs', emailLogs);
  }, [emailLogs]);

  // Google Identity Services button rendering when clientId is configured
  useEffect(() => {
    if (!showAuthModal || authTab !== 'login' || !backendConfig.clientId) return;

    const initGoogle = () => {
      const container = document.getElementById('google-signin-btn');
      if (!container || !window.google?.accounts?.id) return;
      container.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: backendConfig.clientId,
        callback: (response) => {
          const payload = decodeJwtPayload(response.credential);
          if (!payload || !payload.email) {
            notify('ไม่สามารถอ่านข้อมูลบัญชี Google ได้', 'error');
            return;
          }
          const gUser = {
            id: 'u-google-' + payload.sub,
            name: payload.name || payload.email,
            email: payload.email,
            phone: '',
            role: 'user',
            provider: 'google'
          };
          setCurrentUser(gUser);
          setShowAuthModal(false);
          notify(`เข้าสู่ระบบด้วย Google (${gUser.email}) สำเร็จ`, 'success');
        }
      });
      window.google.accounts.id.renderButton(container, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'signin_with',
        locale: 'th'
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [showAuthModal, authTab, backendConfig.clientId, notify]);

  const syncToBackend = async (action, payload) => {
    if (!backendConfig.gasUrl) return null;
    try {
      const res = await fetch(backendConfig.gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, ...payload })
      });
      return await res.json();
    } catch {
      notify('การเชื่อมต่อ Google Sheet ขัดข้อง กรุณาลองใหม่อีกครั้ง', 'error');
      return null;
    }
  };

  const getSlotStatus = (date, slotId) => {
    const match = bookings.find(
      (b) => b.date === date && b.status !== 'cancelled' && b.slots.includes(slotId)
    );
    return match ? match.status : 'available';
  };

  const toggleSlot = (slotId) => {
    setSelectedSlots((prev) =>
      prev.includes(slotId) ? prev.filter((s) => s !== slotId) : [...prev, slotId]
    );
  };

  const handleSlipUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setBookingErrors((prev) => ({ ...prev, slip: 'รองรับเฉพาะไฟล์รูปภาพ (.jpg, .png, .webp) เท่านั้น' }));
      e.target.value = '';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setBookingErrors((prev) => ({ ...prev, slip: 'ไฟล์รูปต้องมีขนาดไม่เกิน 15 MB' }));
      e.target.value = '';
      return;
    }
    try {
      const result = await compressSlipImage(file);
      setSlipData(result.dataUrl);
      setSlipSizeInfo({
        originalKB: result.originalKB,
        compressedKB: result.compressedKB
      });
      setBookingErrors((prev) => ({ ...prev, slip: '' }));
      notify(`ย่อขนาดสลิปเหลือ ${result.compressedKB} KB เรียบร้อย`, 'success');
    } catch {
      setBookingErrors((prev) => ({ ...prev, slip: 'ไม่สามารถอ่านไฟล์รูปภาพได้ กรุณาลองไฟล์อื่น' }));
      notify('ไม่สามารถประมวลผลรูปสลิปได้ กรุณาลองไฟล์อื่น', 'error');
    }
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      notify('กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนยืนยันการจอง', 'info');
      setShowAuthModal(true);
      setAuthTab('login');
      return;
    }

    const errs = {};
    if (!selectedDate || selectedDate < todayStr) {
      errs.date = 'ไม่สามารถจองวันที่ย้อนหลังได้ กรุณาเลือกตั้งแต่วันนี้เป็นต้นไป';
    }
    if (selectedSlots.length === 0) {
      errs.slots = 'กรุณาเลือกช่วงเวลาที่ต้องการจองอย่างน้อย 1 ชั่วโมง';
    } else if (selectedSlots.some((slotId) => getSlotStatus(selectedDate, slotId) !== 'available')) {
      errs.slots = 'มีช่วงเวลาที่เลือกถูกจองไปแล้ว กรุณาเลือกใหม่';
    }
    if (!isValidName(bookerName)) {
      errs.name = 'กรุณากรอกชื่อผู้จอง/ชื่อทีม 2-80 ตัวอักษร (ห้ามเป็นตัวเลขล้วน)';
    }
    if (!isValidThaiPhone(bookerPhone)) {
      errs.phone = 'กรุณากรอกเบอร์โทรศัพท์ไทย 9-10 หลัก ขึ้นต้นด้วย 0 (เช่น 0812345678)';
    }
    if (bookerNote.trim().length > 200) {
      errs.note = 'หมายเหตุต้องมีความยาวไม่เกิน 200 ตัวอักษร';
    }
    if (!slipData) {
      errs.slip = 'กรุณาแนบรูปสลิปการโอนเงินก่อนยืนยันการจอง';
    }

    setBookingErrors(errs);
    if (Object.keys(errs).length > 0) {
      notify('กรุณาตรวจสอบข้อมูลในช่องที่มีข้อความแจ้งเตือนสีแดง', 'error');
      return;
    }

    setIsSubmitting(true);
    const sortedSlots = [...selectedSlots].sort();
    const newBooking = {
      id: 'BK-' + Date.now(),
      date: selectedDate,
      slots: sortedSlots,
      name: bookerName.trim(),
      phone: normalizePhone(bookerPhone),
      amount: sortedSlots.length * PRICE_PER_HOUR,
      status: 'pending',
      slipData,
      slipUrl: '',
      note: bookerNote.trim(),
      userEmail: currentUser.email,
      createdAt: new Date().toISOString()
    };

    if (backendConfig.gasUrl) {
      const result = await syncToBackend('create', { ...newBooking, slipBase64: slipData });
      if (result && result.slipUrl) {
        newBooking.slipUrl = result.slipUrl;
      }
    }

    setBookings((prev) => [newBooking, ...prev]);
    setSelectedSlots([]);
    setSlipData('');
    setSlipSizeInfo(null);
    setBookerNote('');
    setBookingErrors({});
    setIsSubmitting(false);
    notify('ส่งคำขอจองสนามเรียบร้อย รอเจ้าหน้าที่ตรวจสอบสลิป', 'success');
  };

  const handleLocalLogin = (e) => {
    e.preventDefault();
    const identifier = loginIdentifier.trim();
    const errs = {};
    if (!identifier || (!isValidEmail(identifier) && !isValidThaiPhone(identifier))) {
      errs.loginId = 'กรุณากรอกอีเมล หรือเบอร์โทรศัพท์ไทย 9-10 หลักให้ถูกต้อง';
    }
    if (!loginPassword || loginPassword.length < 4) {
      errs.loginPw = 'กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร';
    }
    setAuthErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const normalizedId = isValidThaiPhone(identifier) ? normalizePhone(identifier) : identifier.toLowerCase();
    const found = users.find(
      (u) =>
        (String(u.email || '').toLowerCase() === normalizedId || normalizePhone(u.phone) === normalizedId) &&
        u.password === loginPassword
    );
    if (!found) {
      setAuthErrors({ loginGeneral: 'อีเมล/เบอร์โทร หรือรหัสผ่านไม่ถูกต้อง' });
      notify('อีเมล/เบอร์โทร หรือรหัสผ่านไม่ถูกต้อง', 'error');
      return;
    }
    setAuthErrors({});
    setCurrentUser(found);
    setShowAuthModal(false);
    setLoginIdentifier('');
    setLoginPassword('');
    notify(`ยินดีต้อนรับ ${found.name}`, 'success');
  };

  const handleRegister = (e) => {
    e.preventDefault();
    const email = regEmail.trim().toLowerCase();
    const phone = normalizePhone(regPhone);
    const errs = {};

    if (!isValidName(regName)) {
      errs.regName = 'กรุณากรอกชื่อ-นามสกุล 2-80 ตัวอักษร (ห้ามเป็นตัวเลขล้วน)';
    }
    if (!isValidThaiPhone(phone)) {
      errs.regPhone = 'กรุณากรอกเบอร์โทรศัพท์ไทย 9-10 หลัก ขึ้นต้นด้วย 0';
    }
    if (!isValidEmail(email)) {
      errs.regEmail = 'รูปแบบอีเมลไม่ถูกต้อง (เช่น name@example.com)';
    }
    if (!regPassword || regPassword.length < 6 || /\s/.test(regPassword)) {
      errs.regPw = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร และห้ามมีช่องว่าง';
    }
    if (Object.keys(errs).length === 0) {
      if (users.some((u) => String(u.email || '').toLowerCase() === email)) {
        errs.regEmail = 'อีเมลนี้ถูกลงทะเบียนใช้งานแล้ว';
      }
      if (users.some((u) => normalizePhone(u.phone) === phone)) {
        errs.regPhone = 'เบอร์โทรศัพท์นี้ถูกลงทะเบียนใช้งานแล้ว';
      }
    }

    setAuthErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const newUser = {
      id: 'u-' + Date.now(),
      name: regName.trim(),
      phone,
      email,
      password: regPassword,
      role: 'user',
      provider: 'local'
    };
    setAuthErrors({});
    setUsers((prev) => [...prev, newUser]);
    setCurrentUser(newUser);
    setShowAuthModal(false);
    setRegName('');
    setRegPhone('');
    setRegEmail('');
    setRegPassword('');
    notify('สมัครสมาชิกและเข้าสู่ระบบสำเร็จ', 'success');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    if (currentView === 'admin') setCurrentView('booking');
    notify('ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    const errs = {};
    if (!isValidEmail(adminEmail)) {
      errs.email = 'รูปแบบอีเมลไม่ถูกต้อง';
    }
    if (!adminPassword || adminPassword.length < 4) {
      errs.password = 'กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร';
    }
    setAdminLoginErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const admin = users.find(
      (u) => u.email.toLowerCase() === adminEmail.trim().toLowerCase() && u.password === adminPassword && u.role === 'admin'
    );
    if (!admin) {
      setAdminLoginErrors({ general: 'อีเมลหรือรหัสผ่านแอดมินไม่ถูกต้อง' });
      notify('อีเมลหรือรหัสผ่านแอดมินไม่ถูกต้อง', 'error');
      return;
    }
    setAdminLoginErrors({});
    setCurrentUser(admin);
    setAdminEmail('');
    setAdminPassword('');
    notify('เข้าสู่ระบบแอดมินสำเร็จ', 'success');
  };

  const recordEmailNotification = (booking, nextStatus) => {
    if (!booking.userEmail || (nextStatus !== 'approved' && nextStatus !== 'cancelled')) return;
    const label = nextStatus === 'approved' ? 'อนุมัติการจอง' : 'ปฏิเสธ/ยกเลิกการจอง';
    const entry = {
      id: 'EM-' + Date.now(),
      to: booking.userEmail,
      name: booking.name,
      date: booking.date,
      status: nextStatus,
      subject: `[Prunai sportcenter&health] ${label} (${formatDateThai(booking.date)})`,
      sentAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    };
    setEmailLogs((prev) => [entry, ...prev].slice(0, 15));
    notify(`ส่งอีเมลแจ้งเตือน (${label}) ไปยัง ${booking.userEmail} แล้ว`, 'success');
  };

  const handleQuickApprove = async (booking) => {
    const updated = { ...booking, status: 'approved', notifyEmail: true };
    setBookings((prev) => prev.map((b) => (b.id === booking.id ? updated : b)));
    if (backendConfig.gasUrl) await syncToBackend('update', updated);
    recordEmailNotification(updated, 'approved');
  };

  const handleQuickReject = async (booking) => {
    const updated = { ...booking, status: 'cancelled', notifyEmail: true };
    setBookings((prev) => prev.map((b) => (b.id === booking.id ? updated : b)));
    if (backendConfig.gasUrl) await syncToBackend('update', updated);
    recordEmailNotification(updated, 'cancelled');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editBooking) return;
    const errs = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(editBooking.date || ''))) {
      errs.date = 'กรุณาเลือกวันที่ให้ถูกต้อง';
    }
    if (!editBooking.slots || editBooking.slots.length === 0) {
      errs.slots = 'กรุณาเลือกช่วงเวลาอย่างน้อย 1 ชั่วโมง';
    } else if (editBooking.status !== 'cancelled') {
      const conflict = bookings.find(
        (b) =>
          b.id !== editBooking.id &&
          b.date === editBooking.date &&
          b.status !== 'cancelled' &&
          b.slots.some((s) => editBooking.slots.includes(s))
      );
      if (conflict) {
        errs.slots = `ช่วงเวลาที่เลือกชนกับการจองของคุณ ${conflict.name}`;
      }
    }
    if (!isValidName(editBooking.name)) {
      errs.name = 'กรุณากรอกชื่อผู้จอง 2-80 ตัวอักษร';
    }
    if (!isValidThaiPhone(editBooking.phone)) {
      errs.phone = 'กรุณากรอกเบอร์โทรศัพท์ไทย 9-10 หลัก ขึ้นต้นด้วย 0';
    }
    if (String(editBooking.note || '').trim().length > 200) {
      errs.note = 'หมายเหตุต้องไม่เกิน 200 ตัวอักษร';
    }

    setEditErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const prevBooking = bookings.find((b) => b.id === editBooking.id);
    const statusChanged = prevBooking && prevBooking.status !== editBooking.status;
    const updated = {
      ...editBooking,
      name: editBooking.name.trim(),
      phone: normalizePhone(editBooking.phone),
      note: String(editBooking.note || '').trim(),
      amount: editBooking.slots.length * PRICE_PER_HOUR,
      notifyEmail: Boolean(statusChanged)
    };
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    if (backendConfig.gasUrl) await syncToBackend('update', updated);
    setEditBooking(null);
    notify('บันทึกการแก้ไขเรียบร้อยแล้ว', 'success');
    if (statusChanged && (updated.status === 'approved' || updated.status === 'cancelled')) {
      recordEmailNotification(updated, updated.status);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    setBookings((prev) => prev.filter((b) => b.id !== deleteTargetId));
    if (backendConfig.gasUrl) await syncToBackend('delete', { id: deleteTargetId });
    setDeleteTargetId(null);
    notify('ลบรายการจองแล้ว');
  };

  const handleCopyGas = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(GAS_TEMPLATE_CODE)
        .then(() => notify('คัดลอกโค้ด Code.gs แล้ว', 'success'))
        .catch(() => fallbackCopy(GAS_TEMPLATE_CODE));
    } else {
      fallbackCopy(GAS_TEMPLATE_CODE);
    }
  };

  const fallbackCopy = (text) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    notify('คัดลอกโค้ด Code.gs แล้ว', 'success');
  };

  const myBookings = useMemo(() => {
    if (!currentUser) return [];
    return bookings.filter(
      (b) => b.userEmail === currentUser.email || (currentUser.phone && b.phone === currentUser.phone)
    );
  }, [bookings, currentUser]);

  const filteredAdminBookings = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (adminFilterDate && b.date !== adminFilterDate) return false;
      if (adminFilterStatus !== 'all' && b.status !== adminFilterStatus) return false;
      if (q && !b.name.toLowerCase().includes(q) && !String(b.phone).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bookings, adminSearch, adminFilterDate, adminFilterStatus]);

  const adminStats = useMemo(() => {
    return {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      revenue: bookings
        .filter((b) => b.status === 'approved')
        .reduce((sum, b) => sum + Number(b.amount || 0), 0)
    };
  }, [bookings]);

  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-[#f5f3ee] text-stone-900 text-left">
      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded border shadow-md text-sm font-medium pointer-events-auto ${
              t.type === 'success'
                ? 'bg-emerald-800 border-emerald-900 text-white'
                : t.type === 'error'
                ? 'bg-rose-800 border-rose-900 text-white'
                : 'bg-stone-800 border-stone-900 text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Mobile Top Navbar */}
      <header className="md:hidden w-full bg-white border-b-2 border-stone-300 sticky top-0 z-30">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded border border-emerald-900 bg-emerald-800 text-white flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-sm font-bold text-stone-900 truncate">Prunai sportcenter&amp;health</div>
              <div className="text-[11px] text-stone-500 truncate">เทศบาลตำบลพรุใน</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="เปิดเมนู"
            className="p-2 border border-stone-300 rounded text-stone-700 hover:bg-stone-100 shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-3 space-y-2">
            {[
              { id: 'booking', label: 'จองสนาม' },
              { id: 'my-bookings', label: 'การจองของฉัน' },
              { id: 'admin', label: 'เจ้าหน้าที่ / แอดมิน' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded text-sm font-semibold ${
                  currentView === item.id
                    ? 'bg-emerald-800 text-white'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-stone-200">
              {currentUser ? (
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-stone-900">{currentUser.name}</div>
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="text-xs border border-stone-400 px-3 py-1.5 rounded font-medium"
                  >
                    ออกจากระบบ
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setShowAuthModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-sm bg-stone-900 text-white py-2 rounded font-medium"
                >
                  เข้าสู่ระบบ / สมัครสมาชิก
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Desktop Left Sidebar Navbar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 bg-white border-r-2 border-stone-300 flex-col justify-between sticky top-0 h-screen">
        <div>
          {/* Brand */}
          <div className="p-5 border-b border-stone-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded border border-emerald-900 bg-emerald-800 text-white flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold text-stone-900 leading-tight">
                Prunai sportcenter&amp;health
              </div>
              <div className="text-xs text-stone-500 mt-0.5">
                สนามฟุตบอลหญ้าเทียม<br />เทศบาลตำบลพรุใน
              </div>
            </div>
          </div>

          {/* Left Nav Menu */}
          <nav className="p-3 space-y-1.5">
            {[
              { id: 'booking', label: 'จองสนาม', icon: Calendar },
              { id: 'my-bookings', label: 'การจองของฉัน', icon: ClipboardCheck },
              { id: 'admin', label: 'เจ้าหน้าที่ / แอดมิน', icon: ShieldCheck }
            ].map((item) => {
              const Icon = item.icon;
              const active = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentView(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-sm font-semibold transition border ${
                    active
                      ? 'bg-emerald-800 text-white border-emerald-900 shadow-sm'
                      : 'bg-white text-stone-700 border-transparent hover:bg-stone-100 hover:border-stone-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: User Auth */}
        <div className="p-4 border-t border-stone-200 bg-stone-50">
          {currentUser ? (
            <div className="space-y-2.5">
              <div>
                <div className="text-xs font-bold text-stone-900 truncate">{currentUser.name}</div>
                <div className="text-[11px] text-stone-500 truncate">
                  {currentUser.role === 'admin'
                    ? 'เจ้าหน้าที่ผู้ดูแลระบบ'
                    : currentUser.provider === 'google'
                    ? `Google (${currentUser.email})`
                    : currentUser.email}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-xs border border-stone-400 bg-white hover:bg-stone-100 text-stone-800 py-2 rounded font-medium inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> ออกจากระบบ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setShowAuthModal(true);
              }}
              className="w-full text-sm bg-stone-900 hover:bg-stone-800 text-white py-2.5 px-3 rounded font-semibold"
            >
              เข้าสู่ระบบ / สมัครสมาชิก
            </button>
          )}
        </div>
      </aside>

      {/* Right Side Content + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 w-full px-4 sm:px-8 lg:px-10 py-6">
        {/* View 1: Booking */}
        {currentView === 'booking' && (
          <div className="space-y-5">
            {/* Classic Ledger Notice Bar */}
            <div className="bg-white border border-stone-300 rounded p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-700/30 px-2.5 py-1 rounded">
                  <Clock className="w-3.5 h-3.5" /> เปิดให้บริการจองทุกวัน ตั้งแต่เวลา 19:00 - 00:00 น.
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                  สมุดตารางจองสนามฟุตบอลหญ้าเทียม
                </h2>
                <p className="text-sm text-stone-600">
                  ขั้นตอน: 1. เลือกวันที่ → 2. เลือกช่วงเวลาที่ว่าง → 3. โอนเงินและแนบสลิปเพื่อส่งคำขอจอง
                </p>
              </div>
              <div className="flex items-center gap-4 border-t sm:border-t-0 sm:border-l border-stone-200 pt-3 sm:pt-0 sm:pl-6 shrink-0">
                <div>
                  <div className="text-xs text-stone-500">อัตราค่าบำรุงสนาม</div>
                  <div className="text-2xl font-bold text-emerald-800">
                    100 บาท <span className="text-sm font-normal text-stone-600">/ ชั่วโมง</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={fetchBookingsFromSheet}
                  disabled={isLoadingBookings}
                  title="อัปเดตตารางล่าสุด"
                  className="p-2 border border-stone-300 rounded hover:bg-stone-100 text-stone-700"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingBookings ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Classic Analog Slot Sheet */}
              <div className="lg:col-span-7 bg-white border border-stone-300 rounded p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                  <label
                    htmlFor="booking-date"
                    className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2"
                  >
                    <Calendar className="w-4 h-4 text-emerald-800" /> วันที่ต้องการจอง:{' '}
                    <span className="text-emerald-800">{formatDateThai(selectedDate)}</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(todayStr);
                        setSelectedSlots([]);
                      }}
                      className={`text-xs px-3 py-1.5 rounded border font-medium ${
                        selectedDate === todayStr
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'border-stone-300 hover:bg-stone-100 text-stone-700'
                      }`}
                    >
                      วันนี้
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(addDays(todayStr, 1));
                        setSelectedSlots([]);
                      }}
                      className={`text-xs px-3 py-1.5 rounded border font-medium ${
                        selectedDate === addDays(todayStr, 1)
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'border-stone-300 hover:bg-stone-100 text-stone-700'
                      }`}
                    >
                      พรุ่งนี้
                    </button>
                    <input
                      id="booking-date"
                      type="date"
                      min={todayStr}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          setSelectedDate(e.target.value);
                          setSelectedSlots([]);
                        }
                      }}
                      className="text-sm border border-stone-400 rounded px-3 py-1.5 bg-white focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-stone-800">
                      เลือกรอบเวลา (เปิดตั้งแต่ 19:00 น. เป็นต้นไป)
                    </span>
                    <span className="text-xs text-stone-500">ติ๊กเลือกได้มากกว่า 1 รอบ</span>
                  </div>

                  <FieldError message={bookingErrors.date || bookingErrors.slots} />
                  {/* Classic Table-Style Analog Slot List */}
                  <div className="divide-y divide-stone-200 border border-stone-300 rounded overflow-hidden">
                    {TIME_SLOTS.map((slot, idx) => {
                      const status = getSlotStatus(selectedDate, slot.id);
                      const isSelected = selectedSlots.includes(slot.id);
                      const isAvailable = status === 'available';

                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => isAvailable && toggleSlot(slot.id)}
                          className={`w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 transition ${
                            !isAvailable
                              ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                              : isSelected
                              ? 'bg-emerald-50 text-stone-900 cursor-pointer'
                              : 'bg-white hover:bg-stone-50 text-stone-900 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-5 h-5 rounded border flex items-center justify-center text-xs font-bold ${
                                !isAvailable
                                  ? 'border-stone-300 bg-stone-200 text-stone-400'
                                  : isSelected
                                  ? 'border-emerald-800 bg-emerald-800 text-white'
                                  : 'border-stone-400 bg-white'
                              }`}
                            >
                              {isSelected ? '✓' : idx + 1}
                            </span>
                            <div>
                              <div className="text-sm sm:text-base font-bold">{slot.label}</div>
                              <div className="text-xs text-stone-500">รอบละ 1 ชั่วโมง • 100 บาท</div>
                            </div>
                          </div>

                          <div>
                            {!isAvailable ? (
                              status === 'approved' ? (
                                <span className="text-xs font-semibold px-2.5 py-1 rounded border border-rose-300 bg-rose-50 text-rose-800">
                                  มีผู้จองแล้ว
                                </span>
                              ) : (
                                <span className="text-xs font-semibold px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-800">
                                  รอตรวจสอบ
                                </span>
                              )
                            ) : isSelected ? (
                              <span className="text-xs font-bold px-2.5 py-1 rounded bg-emerald-800 text-white">
                                เลือกไว้แล้ว
                              </span>
                            ) : (
                              <span className="text-xs font-semibold px-2.5 py-1 rounded border border-emerald-700/40 bg-emerald-50 text-emerald-900">
                                ว่าง (กดเพื่อเลือก)
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Booking Slip / Ticket Form */}
              <div className="lg:col-span-5 bg-white border border-stone-300 rounded p-4 sm:p-6 space-y-4">
                <h3 className="text-base font-bold text-stone-900 pb-2 border-b border-stone-200 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-emerald-800" /> ใบสรุปรายการจองสนาม
                </h3>

                <div className="bg-[#faf8f4] border border-stone-300 rounded p-3.5 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-stone-600">วันที่จอง:</span>
                    <span className="font-bold text-stone-900">{formatDateThai(selectedDate)}</span>
                  </div>
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-stone-600 shrink-0">ช่วงเวลา:</span>
                    <span className="font-bold text-stone-900 text-right">
                      {selectedSlots.length
                        ? [...selectedSlots].sort().map(slotLabel).join(', ')
                        : 'ยังไม่ได้เลือก'}
                    </span>
                  </div>
                  <div className="border-t border-dashed border-stone-300 pt-2 flex justify-between items-center">
                    <span className="text-stone-800 font-bold">ยอดชำระรวม:</span>
                    <span className="text-xl font-bold text-emerald-800">
                      {selectedSlots.length * PRICE_PER_HOUR} บาท
                    </span>
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-800/30 rounded p-3.5 text-sm space-y-1">
                  <div className="font-bold text-emerald-950">บัญชีรับโอนค่าบริการสนาม</div>
                  <div className="text-emerald-900">
                    ธนาคารกรุงไทย • เลขที่บัญชี: <span className="font-mono font-bold">987-6-54321-0</span>
                  </div>
                  <div className="text-emerald-900 text-xs">
                    ชื่อบัญชี: เทศบาลตำบลพรุใน (Prunai sportcenter&amp;health)
                  </div>
                </div>

                <form onSubmit={handleBookingSubmit} noValidate className="space-y-3">
                  <div>
                    <label htmlFor="booker-name" className="block text-sm font-semibold text-stone-800 mb-1">
                      ชื่อผู้จอง / ชื่อทีม *
                    </label>
                    <input
                      id="booker-name"
                      type="text"
                      required
                      value={bookerName}
                      onChange={(e) => setBookerName(e.target.value)}
                      maxLength={80}
                      placeholder="เช่น สมชาย ใจดี (ทีมพรุใน)"
                      className={`w-full text-sm border rounded px-3 py-2 bg-white focus:outline-none ${bookingErrors.name ? 'border-rose-600' : 'border-stone-400 focus:border-emerald-800'}`}
                    />
                    <FieldError message={bookingErrors.name} />
                  </div>
                  <div>
                    <label htmlFor="booker-phone" className="block text-sm font-semibold text-stone-800 mb-1">
                      เบอร์โทรศัพท์ติดต่อ *
                    </label>
                    <input
                      id="booker-phone"
                      type="tel"
                      required
                      value={bookerPhone}
                      onChange={(e) => setBookerPhone(e.target.value)}
                      maxLength={12}
                      placeholder="08X-XXX-XXXX"
                      className={`w-full text-sm border rounded px-3 py-2 bg-white focus:outline-none ${bookingErrors.phone ? 'border-rose-600' : 'border-stone-400 focus:border-emerald-800'}`}
                    />
                    <FieldError message={bookingErrors.phone} />
                  </div>
                  <div>
                    <label htmlFor="booker-note" className="block text-sm font-semibold text-stone-800 mb-1">
                      หมายเหตุ (ถ้ามี)
                    </label>
                    <input
                      id="booker-note"
                      type="text"
                      value={bookerNote}
                      onChange={(e) => setBookerNote(e.target.value)}
                      maxLength={200}
                      placeholder="ระบุเพิ่มเติม (ถ้ามี)"
                      className={`w-full text-sm border rounded px-3 py-2 bg-white focus:outline-none ${bookingErrors.note ? 'border-rose-600' : 'border-stone-400 focus:border-emerald-800'}`}
                    />
                    <FieldError message={bookingErrors.note} />
                  </div>
                  <div>
                    <label htmlFor="slip-input" className="block text-sm font-semibold text-stone-800 mb-1">
                      แนบสลิปการโอนเงิน (ย่อไฟล์อัตโนมัติลง Google Drive) *
                    </label>
                    <input
                      id="slip-input"
                      type="file"
                      accept="image/*"
                      onChange={handleSlipUpload}
                      className={`w-full text-sm text-stone-700 file:mr-3 file:py-2 file:px-3 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-stone-200 file:text-stone-800 hover:file:bg-stone-300 border rounded bg-white ${bookingErrors.slip ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={bookingErrors.slip} />
                    {slipData && (
                      <div className="mt-2 border border-stone-300 rounded p-2 bg-stone-50 space-y-1.5">
                        <img
                          src={slipData}
                          alt="ตัวอย่างสลิป"
                          className="max-h-44 mx-auto rounded object-contain"
                        />
                        {slipSizeInfo && (
                          <div className="text-[11px] text-center text-emerald-800 font-semibold">
                            ย่อไฟล์อัตโนมัติ: {slipSizeInfo.originalKB} KB → {slipSizeInfo.compressedKB} KB
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSlipData('');
                            setSlipSizeInfo(null);
                          }}
                          className="w-full text-xs text-rose-700 hover:underline font-medium"
                        >
                          ลบรูปสลิป
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded transition flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />{' '}
                    {isSubmitting ? 'กำลังบันทึกข้อมูล...' : 'ยืนยันการจองสนาม'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* View 2: My Bookings */}
        {currentView === 'my-bookings' && (
          <div className="space-y-4">
            <div className="bg-white border border-stone-300 rounded p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">ประวัติการจองของฉัน</h2>
                <p className="text-sm text-stone-600">ตรวจสอบสถานะการอนุมัติและหลักฐานการโอนเงิน</p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentView('booking')}
                className="text-sm bg-emerald-800 hover:bg-emerald-900 text-white px-4 py-2 rounded font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> จองสนามเพิ่ม
              </button>
            </div>

            {!currentUser ? (
              <div className="bg-white border border-stone-300 rounded p-8 text-center space-y-3">
                <p className="text-sm text-stone-600">กรุณาเข้าสู่ระบบเพื่อดูประวัติการจองของคุณ</p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setShowAuthModal(true);
                  }}
                  className="bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-4 py-2 rounded"
                >
                  เข้าสู่ระบบ / สมัครสมาชิก
                </button>
              </div>
            ) : myBookings.length === 0 ? (
              <div className="bg-white border border-stone-300 rounded p-8 text-center text-sm text-stone-500">
                ยังไม่มีรายการจองสนามในบัญชีนี้
              </div>
            ) : (
              <div className="space-y-3">
                {myBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-white border border-stone-300 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-900">{formatDateThai(b.date)}</span>
                        <StatusBadge status={b.status} />
                      </div>
                      <div className="text-sm text-stone-700">
                        เวลา: {b.slots.map(slotLabel).join(', ')}
                      </div>
                      <div className="text-xs text-stone-500">
                        ผู้จอง: {b.name} • เบอร์โทร: {b.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs text-stone-500">ยอดชำระ</div>
                        <div className="font-bold text-emerald-800">{b.amount} บาท</div>
                      </div>
                      {(b.slipData || b.slipUrl) && (
                        <button
                          type="button"
                          onClick={() => setSlipModalBooking(b)}
                          className="text-xs border border-stone-400 hover:bg-stone-100 px-3 py-1.5 rounded font-medium inline-flex items-center gap-1"
                        >
                          <FileImage className="w-3.5 h-3.5" /> ดูสลิป
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* View 3: Admin */}
        {currentView === 'admin' && (
          <div className="space-y-5">
            {!isAdmin ? (
              <div className="bg-white border border-stone-300 rounded p-6 max-w-md mx-auto space-y-4 text-center">
                <div className="w-12 h-12 rounded-full bg-stone-100 border border-stone-300 text-stone-800 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-900">เข้าสู่ระบบเจ้าหน้าที่ / แอดมิน</h2>
                  <p className="text-sm text-stone-600 mt-1">
                    กรุณากรอกบัญชีเจ้าหน้าที่เพื่อตรวจสอบสลิปและจัดการการจอง
                  </p>
                </div>
                <form onSubmit={handleAdminLogin} noValidate className="space-y-3 text-left">
                  <div>
                    <label htmlFor="admin-email" className="block text-sm font-semibold text-stone-800 mb-1">
                      อีเมลเจ้าหน้าที่
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@prunai.go.th"
                      className={`w-full text-sm border rounded px-3 py-2 ${adminLoginErrors.email ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={adminLoginErrors.email} />
                  </div>
                  <div>
                    <label htmlFor="admin-password" className="block text-sm font-semibold text-stone-800 mb-1">
                      รหัสผ่าน
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`w-full text-sm border rounded px-3 py-2 ${adminLoginErrors.password ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={adminLoginErrors.password || adminLoginErrors.general} />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-2.5 rounded text-sm"
                  >
                    เข้าสู่ระบบแอดมิน
                  </button>
                </form>
              </div>
            ) : (
              <>
                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-stone-300 rounded p-4">
                    <div className="text-xs text-stone-500">รายการจองทั้งหมด</div>
                    <div className="text-2xl font-bold text-stone-900 mt-1">{adminStats.total} รายการ</div>
                  </div>
                  <div className="bg-white border border-stone-300 rounded p-4">
                    <div className="text-xs text-stone-500">รอตรวจสอบสลิป</div>
                    <div className="text-2xl font-bold text-amber-700 mt-1">{adminStats.pending} รายการ</div>
                  </div>
                  <div className="bg-white border border-stone-300 rounded p-4">
                    <div className="text-xs text-stone-500">ยอดเงินที่อนุมัติแล้ว</div>
                    <div className="text-2xl font-bold text-emerald-800 mt-1">
                      {adminStats.revenue.toLocaleString()} บาท
                    </div>
                  </div>
                </div>

                {/* Admin Subtabs */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex gap-2 bg-stone-200 p-1 rounded text-sm">
                    <button
                      type="button"
                      onClick={() => setAdminTab('bookings')}
                      className={`px-3 py-1.5 rounded font-medium ${
                        adminTab === 'bookings' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-700'
                      }`}
                    >
                      จัดการรายการจอง
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTab('backend')}
                      className={`px-3 py-1.5 rounded font-medium inline-flex items-center gap-1.5 ${
                        adminTab === 'backend' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-700'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" /> เชื่อมต่อ Google Sheet &amp; Drive
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={fetchBookingsFromSheet}
                      className="text-xs border border-stone-400 bg-white hover:bg-stone-100 px-3 py-1.5 rounded font-medium inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingBookings ? 'animate-spin' : ''}`} /> ซิงค์ข้อมูลล่าสุด
                    </button>
                    <div
                      className={`text-xs px-2.5 py-1.5 rounded border font-medium ${
                        backendConfig.gasUrl
                          ? 'bg-emerald-50 border-emerald-700/30 text-emerald-900'
                          : 'bg-stone-100 border-stone-300 text-stone-600'
                      }`}
                    >
                      {backendConfig.gasUrl ? 'เชื่อมต่อ Google Sheet & Drive แล้ว' : 'ยังไม่ได้ใส่ URL หลังบ้าน'}
                    </div>
                  </div>
                </div>

                {/* Admin Tab 1: Bookings */}
                {adminTab === 'bookings' && (
                  <div className="bg-white border border-stone-300 rounded p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder="ค้นหาชื่อผู้จอง / เบอร์โทร..."
                        className="flex-1 min-w-[200px] text-sm border border-stone-400 rounded px-3 py-2"
                      />
                      <input
                        type="date"
                        value={adminFilterDate}
                        onChange={(e) => setAdminFilterDate(e.target.value)}
                        className="text-sm border border-stone-400 rounded px-3 py-2"
                      />
                      <select
                        value={adminFilterStatus}
                        onChange={(e) => setAdminFilterStatus(e.target.value)}
                        className="text-sm border border-stone-400 rounded px-3 py-2"
                      >
                        <option value="all">ทุกสถานะ</option>
                        <option value="pending">รอตรวจสอบ</option>
                        <option value="approved">อนุมัติแล้ว</option>
                        <option value="cancelled">ปฏิเสธ / ยกเลิก</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setAdminSearch('');
                          setAdminFilterDate('');
                          setAdminFilterStatus('all');
                        }}
                        className="text-xs text-stone-700 hover:bg-stone-100 px-3 py-2 border border-stone-300 rounded"
                      >
                        ล้างตัวกรอง
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-stone-300 text-stone-600 text-xs uppercase bg-stone-50">
                            <th className="py-2.5 px-3">วันที่ / เวลา</th>
                            <th className="py-2.5 px-3">ผู้จอง</th>
                            <th className="py-2.5 px-3">ยอดเงิน</th>
                            <th className="py-2.5 px-3">สลิป</th>
                            <th className="py-2.5 px-3">สถานะ</th>
                            <th className="py-2.5 px-3 text-right">จัดการ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {filteredAdminBookings.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-stone-500">
                                ยังไม่มีรายการจองในระบบ
                              </td>
                            </tr>
                          ) : (
                            filteredAdminBookings.map((b) => (
                              <tr key={b.id} className="hover:bg-stone-50">
                                <td className="py-3 px-3 align-top">
                                  <div className="font-bold text-stone-900">{formatDateThai(b.date)}</div>
                                  <div className="text-xs text-stone-600">{b.slots.map(slotLabel).join(', ')}</div>
                                </td>
                                <td className="py-3 px-3 align-top">
                                  <div className="font-semibold text-stone-900">{b.name}</div>
                                  <div className="text-xs text-stone-600">{b.phone}</div>
                                  {b.userEmail && (
                                    <div className="text-[11px] text-stone-500">{b.userEmail}</div>
                                  )}
                                  {b.note && (
                                    <div className="text-xs text-stone-500 mt-0.5">หมายเหตุ: {b.note}</div>
                                  )}
                                </td>
                                <td className="py-3 px-3 align-top font-bold text-stone-900">{b.amount} ฿</td>
                                <td className="py-3 px-3 align-top">
                                  {b.slipData || b.slipUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => setSlipModalBooking(b)}
                                      className="text-xs text-emerald-800 hover:underline font-semibold"
                                    >
                                      ดูสลิป
                                    </button>
                                  ) : (
                                    <span className="text-xs text-stone-400">ไม่มี</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 align-top">
                                  <StatusBadge status={b.status} />
                                </td>
                                <td className="py-3 px-3 align-top text-right space-x-1 whitespace-nowrap">
                                  {b.status === 'pending' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleQuickApprove(b)}
                                        className="text-xs bg-emerald-800 hover:bg-emerald-900 text-white px-2.5 py-1 rounded font-medium inline-flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" /> อนุมัติ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleQuickReject(b)}
                                        className="text-xs bg-rose-700 hover:bg-rose-800 text-white px-2.5 py-1 rounded font-medium inline-flex items-center gap-1"
                                      >
                                        <XCircle className="w-3 h-3" /> ปฏิเสธ
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setEditBooking({ ...b, slots: [...b.slots] })}
                                    className="text-xs border border-stone-400 hover:bg-stone-100 text-stone-800 px-2.5 py-1 rounded font-medium inline-flex items-center gap-1"
                                  >
                                    <Edit3 className="w-3 h-3" /> แก้ไข
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTargetId(b.id)}
                                    className="text-xs border border-rose-300 hover:bg-rose-50 text-rose-700 px-2.5 py-1 rounded font-medium inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3 h-3" /> ลบ
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {emailLogs.length > 0 && (
                      <div className="border-t border-stone-200 pt-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-emerald-800" /> ประวัติการส่งอีเมลแจ้งเตือนล่าสุด
                          </h4>
                          <button
                            type="button"
                            onClick={() => setEmailLogs([])}
                            className="text-[11px] text-stone-500 hover:text-stone-800"
                          >
                            ล้างประวัติ
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {emailLogs.slice(0, 5).map((log) => (
                            <div
                              key={log.id}
                              className="text-xs bg-stone-50 border border-stone-200 rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <span className="font-semibold text-stone-800">{log.to}</span>
                                <span className="text-stone-600 ml-2">{log.subject}</span>
                              </div>
                              <span className="text-[11px] text-stone-500">ส่งเมื่อ {log.sentAt}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Admin Tab 2: Google Sheet & Drive Setup */}
                {adminTab === 'backend' && (
                  <div className="bg-white border border-stone-300 rounded p-4 sm:p-5 space-y-5">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">
                        ตั้งค่าหลังบ้าน Google Sheet และ Google Drive
                      </h3>
                      <p className="text-sm text-stone-600 mt-1">
                        ระบบเชื่อมต่อกับ Google Apps Script เพื่อบันทึกข้อมูลการจองลง Google Sheet และเก็บรูปสลิปไว้ใน Google Drive
                      </p>
                    </div>

                    <form
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        const gUrl = gasUrlInput.trim();
                        const cId = clientIdInput.trim();
                        const errs = {};
                        if (gUrl && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(gUrl)) {
                          errs.gasUrl = 'URL ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec';
                        }
                        if (cId && !cId.endsWith('.apps.googleusercontent.com')) {
                          errs.clientId = 'Client ID ต้องลงท้ายด้วย .apps.googleusercontent.com';
                        }
                        setBackendErrors(errs);
                        if (Object.keys(errs).length > 0) return;
                        setBackendConfig({ gasUrl: gUrl, clientId: cId });
                        notify('บันทึกการตั้งค่าหลังบ้านแล้ว', 'success');
                      }}
                      className="space-y-4"
                    >
                      <div>
                        <label htmlFor="gas-url-input" className="block text-sm font-semibold text-stone-800 mb-1">
                          Google Apps Script Web App URL
                        </label>
                        <input
                          id="gas-url-input"
                          type="url"
                          value={gasUrlInput}
                          onChange={(e) => setGasUrlInput(e.target.value)}
                          placeholder="https://script.google.com/macros/s/...../exec"
                          className={`w-full text-sm border rounded px-3 py-2 font-mono ${backendErrors.gasUrl ? 'border-rose-600' : 'border-stone-400'}`}
                        />
                        <FieldError message={backendErrors.gasUrl} />
                      </div>
                      <div>
                        <label htmlFor="client-id-input" className="block text-sm font-semibold text-stone-800 mb-1">
                          Google OAuth Client ID (สำหรับการล็อกอิน Google)
                        </label>
                        <input
                          id="client-id-input"
                          type="text"
                          value={clientIdInput}
                          onChange={(e) => setClientIdInput(e.target.value)}
                          placeholder="1234567890-xxxx.apps.googleusercontent.com"
                          className={`w-full text-sm border rounded px-3 py-2 font-mono ${backendErrors.clientId ? 'border-rose-600' : 'border-stone-400'}`}
                        />
                        <FieldError message={backendErrors.clientId} />
                      </div>
                      <button
                        type="submit"
                        className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold px-4 py-2 rounded"
                      >
                        บันทึกการตั้งค่า
                      </button>
                    </form>

                    <div className="border-t border-stone-200 pt-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-stone-800">โค้ด Google Apps Script (Code.gs)</h4>
                        <button
                          type="button"
                          onClick={handleCopyGas}
                          className="text-xs bg-stone-900 hover:bg-stone-800 text-white px-3 py-1.5 rounded font-medium inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" /> คัดลอกโค้ด
                        </button>
                      </div>
                      <pre className="bg-stone-900 text-stone-100 text-xs p-3.5 rounded overflow-x-auto max-h-64 font-mono">
                        {GAS_TEMPLATE_CODE}
                      </pre>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

        {/* Footer */}
        <footer className="w-full bg-white border-t border-stone-300 py-4 px-4 text-center text-xs text-stone-600">
          Prunai sportcenter&amp;health • สนามฟุตบอลหญ้าเทียม เทศบาลตำบลพรุใน • เปิดจอง 19:00 น. เป็นต้นไป (100 บาท/ชม.)
        </footer>
      </div>

      {/* Modal: Auth */}
      {showAuthModal && (
        <div className="fixed inset-0 z-40 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-300 rounded max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {authTab === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิกใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-stone-100 border border-stone-200 p-1 rounded text-sm">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`py-1.5 rounded font-medium ${
                  authTab === 'login' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600'
                }`}
              >
                เข้าสู่ระบบ
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`py-1.5 rounded font-medium ${
                  authTab === 'register' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600'
                }`}
              >
                สมัครสมาชิกใหม่
              </button>
            </div>

            {authTab === 'login' ? (
              <div className="space-y-4">
                {backendConfig.clientId ? (
                  <div id="google-signin-btn" className="w-full flex justify-center" />
                ) : (
                  <div className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded p-2.5 text-center">
                    หากต้องการล็อกอินด้วยบัญชี Google กรุณาให้แอดมินเพิ่ม Google OAuth Client ID หรือใช้บัญชีสมาชิกด้านล่าง
                  </div>
                )}

                <form onSubmit={handleLocalLogin} noValidate className="space-y-3">
                  <div>
                    <label htmlFor="login-id" className="block text-sm font-semibold text-stone-800 mb-1">
                      อีเมล หรือ เบอร์โทรศัพท์
                    </label>
                    <input
                      id="login-id"
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="name@example.com หรือ 0812345678"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.loginId ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.loginId} />
                  </div>
                  <div>
                    <label htmlFor="login-pw" className="block text-sm font-semibold text-stone-800 mb-1">
                      รหัสผ่าน
                    </label>
                    <input
                      id="login-pw"
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.loginPw ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.loginPw || authErrors.loginGeneral} />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded text-sm"
                  >
                    เข้าสู่ระบบ
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-stone-600">
                  สำหรับผู้ที่ไม่มีบัญชี Google สามารถลงทะเบียนใช้งานได้ทันที
                </p>
                <form onSubmit={handleRegister} noValidate className="space-y-3">
                  <div>
                    <label htmlFor="reg-name" className="block text-sm font-semibold text-stone-800 mb-1">
                      ชื่อ-นามสกุล *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      maxLength={80}
                      placeholder="สมชาย ใจดี"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.regName ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.regName} />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-sm font-semibold text-stone-800 mb-1">
                      เบอร์โทรศัพท์ *
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      maxLength={12}
                      placeholder="0812345678"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.regPhone ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.regPhone} />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-semibold text-stone-800 mb-1">
                      อีเมล (สำหรับรับแจ้งเตือนผลการจอง) *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@example.com"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.regEmail ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.regEmail} />
                  </div>
                  <div>
                    <label htmlFor="reg-pw" className="block text-sm font-semibold text-stone-800 mb-1">
                      ตั้งรหัสผ่าน (อย่างน้อย 4 ตัวอักษร) *
                    </label>
                    <input
                      id="reg-pw"
                      type="password"
                      minLength={6}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className={`w-full text-sm border rounded px-3 py-2 ${authErrors.regPw ? 'border-rose-600' : 'border-stone-400'}`}
                    />
                    <FieldError message={authErrors.regPw} />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded text-sm"
                  >
                    สมัครสมาชิกและเข้าสู่ระบบ
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Slip Viewer */}
      {slipModalBooking && (
        <div className="fixed inset-0 z-40 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-300 rounded max-w-md w-full p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900">หลักฐานการโอนเงิน (สลิป)</h3>
              <button
                type="button"
                onClick={() => setSlipModalBooking(null)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {slipModalBooking.slipData ? (
              <div className="bg-stone-50 border border-stone-200 rounded p-2 flex items-center justify-center min-h-[200px]">
                <img
                  src={slipModalBooking.slipData}
                  alt="สลิปการโอนเงิน"
                  className="max-h-[65vh] rounded object-contain"
                />
              </div>
            ) : (
              <div className="bg-stone-50 border border-stone-200 rounded p-6 text-center space-y-3">
                <p className="text-sm text-stone-700">สลิปนี้ถูกจัดเก็บไว้ใน Google Drive แล้ว</p>
                <a
                  href={slipModalBooking.slipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium px-4 py-2 rounded"
                >
                  <ExternalLink className="w-4 h-4" /> เปิดดูสลิปใน Google Drive
                </a>
              </div>
            )}
            <div className="text-xs text-stone-600">
              ผู้จอง: {slipModalBooking.name} • วันที่ {formatDateThai(slipModalBooking.date)} • ยอด{' '}
              {slipModalBooking.amount} บาท
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Booking */}
      {editBooking && (
        <div className="fixed inset-0 z-40 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-300 rounded max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">แก้ไขรายละเอียดการจอง</h3>
              <button
                type="button"
                onClick={() => setEditBooking(null)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} noValidate className="space-y-3">
              <div>
                <label htmlFor="edit-date" className="block text-sm font-semibold text-stone-800 mb-1">
                  วันที่
                </label>
                <input
                  id="edit-date"
                  type="date"
                  required
                  value={editBooking.date}
                  onChange={(e) => setEditBooking({ ...editBooking, date: e.target.value })}
                  className={`w-full text-sm border rounded px-3 py-2 ${editErrors.date ? 'border-rose-600' : 'border-stone-400'}`}
                />
                <FieldError message={editErrors.date} />
              </div>
              <div>
                <span className="block text-sm font-semibold text-stone-800 mb-1">
                  ช่วงเวลา (19:00 น. เป็นต้นไป)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {TIME_SLOTS.map((s) => {
                    const checked = editBooking.slots.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 text-xs border border-stone-300 rounded px-2.5 py-2 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? editBooking.slots.filter((id) => id !== s.id)
                              : [...editBooking.slots, s.id].sort();
                            setEditBooking({ ...editBooking, slots: next });
                          }}
                          className="rounded text-emerald-800"
                        />
                        <span>{s.label}</span>
                      </label>
                    );
                  })}
                </div>
                <FieldError message={editErrors.slots} />
              </div>
              <div>
                <label htmlFor="edit-name" className="block text-sm font-semibold text-stone-800 mb-1">
                  ชื่อผู้จอง
                </label>
                <input
                  id="edit-name"
                  type="text"
                  required
                  maxLength={80}
                  value={editBooking.name}
                  onChange={(e) => setEditBooking({ ...editBooking, name: e.target.value })}
                  className={`w-full text-sm border rounded px-3 py-2 ${editErrors.name ? 'border-rose-600' : 'border-stone-400'}`}
                />
                <FieldError message={editErrors.name} />
              </div>
              <div>
                <label htmlFor="edit-phone" className="block text-sm font-semibold text-stone-800 mb-1">
                  เบอร์โทรศัพท์
                </label>
                <input
                  id="edit-phone"
                  type="tel"
                  required
                  maxLength={12}
                  value={editBooking.phone}
                  onChange={(e) => setEditBooking({ ...editBooking, phone: e.target.value })}
                  className={`w-full text-sm border rounded px-3 py-2 ${editErrors.phone ? 'border-rose-600' : 'border-stone-400'}`}
                />
                <FieldError message={editErrors.phone} />
              </div>
              <div>
                <label htmlFor="edit-status" className="block text-sm font-semibold text-stone-800 mb-1">
                  สถานะ
                </label>
                <select
                  id="edit-status"
                  value={editBooking.status}
                  onChange={(e) => setEditBooking({ ...editBooking, status: e.target.value })}
                  className="w-full text-sm border border-stone-400 rounded px-3 py-2"
                >
                  <option value="pending">รอตรวจสอบ</option>
                  <option value="approved">อนุมัติแล้ว (ส่งอีเมลแจ้งเตือน)</option>
                  <option value="cancelled">ปฏิเสธ / ยกเลิก (ส่งอีเมลแจ้งเตือน)</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-note" className="block text-sm font-semibold text-stone-800 mb-1">
                  หมายเหตุ
                </label>
                <input
                  id="edit-note"
                  type="text"
                  maxLength={200}
                  value={editBooking.note || ''}
                  onChange={(e) => setEditBooking({ ...editBooking, note: e.target.value })}
                  className={`w-full text-sm border rounded px-3 py-2 ${editErrors.note ? 'border-rose-600' : 'border-stone-400'}`}
                />
                <FieldError message={editErrors.note} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditBooking(null)}
                  className="px-4 py-2 text-sm border border-stone-400 rounded hover:bg-stone-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-emerald-800 hover:bg-emerald-900 text-white font-semibold rounded"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-300 rounded max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-stone-900">ยืนยันการลบรายการจอง</h3>
            <p className="text-sm text-stone-600">ต้องการลบรายการจองนี้ใช่หรือไม่?</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-4 py-2 text-sm border border-stone-400 rounded hover:bg-stone-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded"
              >
                ลบรายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}