import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CalendarDays, Check, Clock3, LogIn, LogOut, Pencil, Plus, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { getActionErrorMessage } from './action-error.mjs';
import './App.css';

const GAS_URL =
  'https://script.google.com/macros/s/AKfycbylrgMXD_bIZ6DGqFTeMlDPyKR4BFbTxXOsG7kHfZK1StqubWG9t36qtihqrR4bZYC5/exec';
const TIME_SLOTS = [
  { id: '19:00', label: '19:00 - 20:00' },
  { id: '20:00', label: '20:00 - 21:00' },
  { id: '21:00', label: '21:00 - 22:00' },
  { id: '22:00', label: '22:00 - 23:00' },
  { id: '23:00', label: '23:00 - 00:00' }
];

function getTodayInBangkok() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDaysYMD(dateStr, days) {
  const date = new Date(`${dateStr}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatThaiDate(date) {
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'full',
    timeZone: 'Asia/Bangkok'
  }).format(new Date(`${date}T12:00:00+07:00`));
}

async function postAction(action, data = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...data }),
      signal: controller.signal
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      throw new Error(getActionErrorMessage(result.error));
    }
    return result;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('หมดเวลารอการตอบกลับ กรุณาตรวจสอบตารางก่อนลองอีกครั้ง');
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function PublicBookingForm({
  hasAvailabilitySnapshot,
  selectedDate,
  teamName,
  setTeamName,
  phone,
  setPhone,
  slots,
  onToggleSlot,
  onSubmit,
  isSubmitting,
  error,
  notice
}) {
  const orderedSlots = TIME_SLOTS.filter(({ id }) => slots.includes(id));

  return (
    <form id="public-booking-form" className="public-booking-form" onSubmit={onSubmit}>
      <div className="section-title">
        <span className="section-icon">2</span>
        <div>
          <h2>กรอกข้อมูลและยืนยัน</h2>
          <p>ยืนยันแล้วระบบจะล็อกช่วงเวลาทันที</p>
        </div>
      </div>

      <div className="selected-summary" aria-live="polite">
        <div className="selected-summary-head">
          <span>ช่วงเวลาที่เลือก</span>
          <small>{orderedSlots.length > 0 ? `${orderedSlots.length} ชั่วโมง · ${formatThaiDate(selectedDate)}` : ''}</small>
        </div>
        {orderedSlots.length > 0 ? (
          <div className="selected-chips">
            {orderedSlots.map(({ id, label }) => (
              <button
                type="button"
                className="selected-chip"
                key={id}
                onClick={() => onToggleSlot(id)}
                aria-label={`เอาช่วงเวลา ${label} ออก`}
              >
                <Clock3 size={14} />
                <span>{label}</span>
                <X size={14} />
              </button>
            ))}
          </div>
        ) : (
          <p className="selected-empty">ยังไม่ได้เลือกเวลา — กดที่ช่วงเวลาสีเขียวบนตารางได้เลย</p>
        )}
      </div>

      <div className="public-form-grid">
        <div>
          <label htmlFor="public-team-name">ชื่อทีม</label>
          <input
            id="public-team-name"
            type="text"
            placeholder="เช่น ทีมพรุใน เอฟซี"
            value={teamName}
            onChange={(event) => setTeamName(event.target.value)}
            minLength={2}
            maxLength={80}
            required
          />
        </div>
        <div>
          <label htmlFor="public-phone">เบอร์โทรศัพท์ติดต่อ</label>
          <input
            id="public-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="08x-xxx-xxxx"
            aria-describedby="public-phone-note"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            pattern="0[0-9 -]{8,13}"
            maxLength={15}
            title="กรอกเบอร์โทรศัพท์ไทย 9-10 หลัก"
            required
          />
        </div>
      </div>

      <p className="private-note" id="public-phone-note">
        เบอร์โทรใช้สำหรับติดต่อเรื่องการจองเท่านั้น และไม่แสดงบนตารางสาธารณะ
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <div className="public-booking-submit">
        <span>ไม่มีการชำระเงินออนไลน์</span>
        <button
          type="submit"
          className="button button-primary"
          disabled={isSubmitting || !hasAvailabilitySnapshot || !orderedSlots.length}
        >
          {isSubmitting
            ? 'กำลังส่งคำขอ…'
            : orderedSlots.length > 0
              ? `ยืนยันการจอง (${orderedSlots.length} รอบ)`
              : 'เลือกช่วงเวลาก่อนยืนยัน'}
        </button>
      </div>
    </form>
  );
}

export default function App() {
  const today = useMemo(getTodayInBangkok, []);
  const [page, setPage] = useState('availability');
  const [selectedDate, setSelectedDate] = useState(today);
  const [availability, setAvailability] = useState([]);
  const [availabilityDate, setAvailabilityDate] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [availabilityError, setAvailabilityError] = useState('');
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const availabilityRequestId = useRef(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [adminBookings, setAdminBookings] = useState([]);
  const [adminError, setAdminError] = useState('');
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState('');
  const [bookingName, setBookingName] = useState('');
  const [bookingDate, setBookingDate] = useState(today);
  const [bookingSlots, setBookingSlots] = useState([]);
  const [publicTeamName, setPublicTeamName] = useState('');
  const [publicPhone, setPublicPhone] = useState('');
  const [publicSlots, setPublicSlots] = useState([]);
  const [isSubmittingPublic, setIsSubmittingPublic] = useState(false);
  const [publicBookingError, setPublicBookingError] = useState('');
  const [publicBookingNotice, setPublicBookingNotice] = useState('');

  const loadAvailability = useCallback(async (quiet = false) => {
    const requestId = ++availabilityRequestId.current;
    const requestedDate = selectedDate;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    if (quiet) setIsRefreshing(true);
    try {
      const response = await fetch(
        `${GAS_URL}?action=availability&date=${encodeURIComponent(requestedDate)}&_t=${Date.now()}`,
        { signal: controller.signal }
      );
      const result = await response.json();
      if (requestId !== availabilityRequestId.current) return;
      if (!response.ok || !result.ok || result.date !== requestedDate || !Array.isArray(result.bookings)) {
        throw new Error(getActionErrorMessage(result.error, 'โหลดตารางสนามไม่สำเร็จ'));
      }
      setAvailability(result.bookings);
      setAvailabilityDate(requestedDate);
      const takenSlots = new Set(result.bookings.map((booking) => booking.slot));
      setPublicSlots((selected) => selected.filter((slot) => !takenSlots.has(slot)));
      setUpdatedAt(result.updatedAt || '');
      setAvailabilityError('');
    } catch (error) {
      if (requestId === availabilityRequestId.current) {
        setAvailabilityError(
          error.name === 'AbortError'
            ? 'การเชื่อมต่อใช้เวลานานเกินไป'
            : error.message || 'โหลดตารางสนามไม่สำเร็จ'
        );
      }
    } finally {
      window.clearTimeout(timeout);
      if (requestId === availabilityRequestId.current) {
        setIsLoadingAvailability(false);
        setIsRefreshing(false);
      }
    }
  }, [selectedDate]);

  const loadAdminBookings = useCallback(async (token) => {
    setIsLoadingAdmin(true);
    setAdminError('');
    try {
      const result = await postAction('listAdmin', { sessionToken: token });
      setAdminBookings(result.bookings || []);
    } catch (error) {
      setAdminError(error.message || 'โหลดรายการจองไม่สำเร็จ');
      if ((error.message || '').includes('เซสชันหมดอายุ')) setSessionToken('');
    } finally {
      setIsLoadingAdmin(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'ตารางสนามฟุตบอลพรุใน | Prunai Sportcenter';
    // The effect starts remote polling; loading state changes happen after the fetch settles.
    // eslint-disable-next-line react/set-state-in-effect
    loadAvailability();
    const timer = window.setInterval(() => loadAvailability(true), 30000);
    return () => window.clearInterval(timer);
  }, [loadAvailability]);

  const bookingBySlot = useMemo(() => {
    const bySlot = new Map();
    availability.forEach((booking) => {
      if (!bySlot.has(booking.slot)) bySlot.set(booking.slot, booking);
    });
    return bySlot;
  }, [availability]);
  const hasAvailabilitySnapshot = availabilityDate === selectedDate;

  async function handleLogin(event) {
    event.preventDefault();
    setAdminError('');
    try {
      const result = await postAction('adminLogin', { email, password });
      setSessionToken(result.sessionToken);
      setPassword('');
      setNotice('เข้าสู่ระบบเจ้าหน้าที่แล้ว');
      await loadAdminBookings(result.sessionToken);
    } catch (error) {
      setAdminError(error.message || 'เข้าสู่ระบบไม่สำเร็จ');
    }
  }

  async function handleLogout() {
    try {
      await postAction('adminLogout', { sessionToken });
    } catch (error) {
      setAdminError(error.message || 'ออกจากระบบไม่สำเร็จ');
    } finally {
      setSessionToken('');
      setAdminBookings([]);
      resetForm();
    }
  }

  function resetForm() {
    setEditingId('');
    setBookingName('');
    setBookingDate(today);
    setBookingSlots([]);
    setNotice('');
  }

  function startEditing(booking) {
    setEditingId(booking.id);
    setBookingName(booking.publicName || '');
    setBookingDate(booking.date);
    setBookingSlots(booking.slots || []);
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleSlot(slot) {
    setBookingSlots((selected) =>
      selected.includes(slot) ? selected.filter((item) => item !== slot) : [...selected, slot]
    );
  }

  function togglePublicSlot(slot) {
    if (!hasAvailabilitySnapshot || bookingBySlot.has(slot)) return;
    setPublicSlots((selected) =>
      selected.includes(slot) ? selected.filter((item) => item !== slot) : [...selected, slot]
    );
  }

  const tomorrow = useMemo(() => addDaysYMD(today, 1), [today]);

  function selectDate(nextDate) {
    if (!nextDate || nextDate === selectedDate) return;
    setSelectedDate(nextDate);
    setAvailabilityError('');
    setIsLoadingAvailability(true);
    setUpdatedAt('');
    setPublicSlots([]);
    setPublicBookingError('');
    setPublicBookingNotice('');
  }

  function handleDateChange(event) {
    selectDate(event.target.value);
  }

  function scrollToBookingForm() {
    document.getElementById('public-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handlePublicBooking(event) {
    event.preventDefault();
    setPublicBookingError('');
    setPublicBookingNotice('');
    if (!hasAvailabilitySnapshot || !publicSlots.length) {
      setPublicBookingError('กรุณาโหลดตารางและเลือกช่วงเวลาที่ว่าง');
      return;
    }

    setIsSubmittingPublic(true);
    try {
      await postAction('publicCreate', {
        date: selectedDate,
        name: publicTeamName.trim(),
        phone: publicPhone,
        slots: publicSlots
      });
      setPublicBookingNotice(
        `จองสำเร็จ: ${formatThaiDate(selectedDate)} · ${publicSlots.join(', ')}`
      );
      setPublicTeamName('');
      setPublicPhone('');
      setPublicSlots([]);
      await loadAvailability(true);
    } catch (error) {
      setPublicBookingError(error.message || 'จองสนามไม่สำเร็จ กรุณาลองอีกครั้ง');
      await loadAvailability(true);
    } finally {
      setIsSubmittingPublic(false);
    }
  }

  async function handleSaveBooking(event) {
    event.preventDefault();
    setIsSaving(true);
    setNotice('');
    setAdminError('');
    try {
      await postAction(editingId ? 'update' : 'create', {
        sessionToken,
        ...(editingId ? { id: editingId } : {}),
        name: bookingName.trim(),
        date: bookingDate,
        slots: bookingSlots
      });
      const successMessage = editingId ? 'แก้ไขรายการจองแล้ว' : 'เพิ่มรายการจองแล้ว';
      resetForm();
      setNotice(successMessage);
      await Promise.all([loadAdminBookings(sessionToken), loadAvailability(true)]);
    } catch (error) {
      setAdminError(error.message || 'บันทึกรายการไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  }

  async function cancelBooking(id) {
    if (!window.confirm('ยืนยันยกเลิกรายการจองนี้?')) return;
    setAdminError('');
    try {
      await postAction('cancel', { sessionToken, id });
      setNotice('ยกเลิกรายการแล้ว');
      await Promise.all([loadAdminBookings(sessionToken), loadAvailability(true)]);
    } catch (error) {
      setAdminError(error.message || 'ยกเลิกรายการไม่สำเร็จ');
    }
  }

  const bookedCount = TIME_SLOTS.filter(({ id }) => bookingBySlot.has(id)).length;
  const availableCount = hasAvailabilitySnapshot ? TIME_SLOTS.length - bookedCount : '–';

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#availability" onClick={() => setPage('availability')}>
          <img src={`${import.meta.env.BASE_URL}logo-prunai.png`} alt="" className="brand-mark" />
          <span>
            <strong>สนามฟุตบอลพรุใน</strong>
            <small>Prunai sportcenter&amp;health · เทศบาลตำบลพรุใน</small>
          </span>
        </a>
        <nav className="site-nav" aria-label="เมนูหลัก">
          <button
            type="button"
            className={page === 'availability' ? 'nav-button active' : 'nav-button'}
            onClick={() => setPage('availability')}
            aria-label="ตารางและจอง"
          >
            <CalendarDays size={17} /> <span>ตารางจอง</span>
          </button>
          <a
            className="nav-button"
            href={`${import.meta.env.BASE_URL}manual.html`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="คู่มือการใช้งาน E-Book"
          >
            <BookOpen size={17} /> <span>คู่มือ</span>
          </a>
          <button
            type="button"
            className={page === 'admin' ? 'nav-button active' : 'nav-button'}
            onClick={() => setPage('admin')}
            aria-label="เจ้าหน้าที่"
          >
            <ShieldCheck size={17} /> <span>เจ้าหน้าที่</span>
          </button>
        </nav>
      </header>

      <main>
        {page === 'availability' ? (
          <section id="availability" className="availability-page" aria-labelledby="page-title">
            <div className="page-heading">
              <div>
                <p className="eyebrow">สนามฟุตบอลหญ้าเทียม · เปิดทุกวัน 19:00–00:00 น.</p>
                <h1 id="page-title">ตารางและจองสนาม</h1>
                <p className="date-line">{formatThaiDate(selectedDate)}</p>
              </div>
              <div className="availability-tools">
                <div className="quick-dates" role="group" aria-label="เลือกวันด่วน">
                  <button
                    type="button"
                    className={`date-pill ${selectedDate === today ? 'active' : ''}`}
                    onClick={() => selectDate(today)}
                  >
                    วันนี้
                  </button>
                  <button
                    type="button"
                    className={`date-pill ${selectedDate === tomorrow ? 'active' : ''}`}
                    onClick={() => selectDate(tomorrow)}
                  >
                    พรุ่งนี้
                  </button>
                </div>
                <div className="date-controls">
                  <label className="sr-only" htmlFor="availability-date">เลือกวันที่</label>
                  <input
                    id="availability-date"
                    className="date-picker"
                    type="date"
                    min={today}
                    value={selectedDate}
                    onChange={handleDateChange}
                  />
                  <button
                    type="button"
                    className="button button-outline refresh-button"
                    onClick={() => loadAvailability(true)}
                    disabled={isRefreshing}
                    aria-label="อัปเดตตาราง"
                  >
                    <RefreshCw size={17} className={isRefreshing ? 'spin' : ''} />
                    <span className="refresh-label">{isRefreshing ? 'กำลังอัปเดต' : 'อัปเดต'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="availability-summary" aria-live="polite">
              <div className="summary-number">{availableCount}</div>
              <div>
                <strong>{hasAvailabilitySnapshot ? 'ช่วงเวลาที่ยังว่าง' : 'ยังตรวจสอบสถานะไม่ได้'}</strong>
                <p>จากทั้งหมด {TIME_SLOTS.length} ช่วง · ตรวจสอบอัตโนมัติทุก 30 วินาที</p>
              </div>
              <span className="live-indicator"><i /> อัปเดตอัตโนมัติ</span>
            </div>

            <div className="availability-grid">
              <div className="availability-column">
                {availabilityError && (
                  <div className="alert alert-error" role="alert">
                    <strong>ไม่สามารถโหลดตารางล่าสุดได้</strong>
                    <span>
                      {availabilityError}
                      {hasAvailabilitySnapshot
                        ? ' · กำลังแสดงข้อมูลที่โหลดได้ล่าสุด'
                        : ' · กรุณาลองอัปเดตอีกครั้งก่อนเดินทางมาใช้สนาม'}
                    </span>
                  </div>
                )}

                <div className="schedule-panel">
                  <div className="section-title schedule-heading">
                    <span className="section-icon">1</span>
                    <div>
                      <h2>เลือกช่วงเวลาที่ว่าง</h2>
                      <p>กดที่แถบช่วงเวลาสีเขียวเพื่อเลือกได้มากกว่า 1 รอบ</p>
                    </div>
                  </div>
                  {isLoadingAvailability ? (
                    <div className="loading-panel" role="status">กำลังโหลดตารางสนาม…</div>
                  ) : (
                    <div className="schedule" aria-label="สถานะสนามตามช่วงเวลา">
                      {TIME_SLOTS.map((slot) => {
                        const booking = bookingBySlot.get(slot.id);
                        const selected = publicSlots.includes(slot.id);
                        const disabled = !hasAvailabilitySnapshot || Boolean(booking);
                        return (
                          <button
                            type="button"
                            className={`schedule-row ${
                              !hasAvailabilitySnapshot
                                ? 'is-unknown'
                                : booking
                                  ? 'is-booked'
                                  : selected
                                    ? 'is-selected'
                                    : 'is-available'
                            }`}
                            key={slot.id}
                            disabled={disabled}
                            aria-pressed={!disabled ? selected : undefined}
                            onClick={() => togglePublicSlot(slot.id)}
                          >
                            <div className="schedule-time">
                              <Clock3 size={18} />
                              <strong>{slot.label}</strong>
                            </div>
                            <div className="schedule-status">
                              {!hasAvailabilitySnapshot ? (
                                <span className="status-tag unknown"><i /> ไม่ทราบสถานะ</span>
                              ) : booking ? (
                                <>
                                  <span className="status-tag booked"><i /> จองแล้ว</span>
                                  <span className="team-name">{booking.publicName || 'มีรายการจอง'}</span>
                                </>
                              ) : selected ? (
                                <span className="status-tag selected">
                                  <Check size={14} /> เลือกแล้ว
                                </span>
                              ) : (
                                <span className="status-tag available"><i /> ว่าง · กดเลือก</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {updatedAt && (
                    <p className="updated-at">
                      อัปเดตล่าสุด {new Intl.DateTimeFormat('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Bangkok'
                      }).format(new Date(updatedAt))} น.
                    </p>
                  )}
                </div>
              </div>
              <PublicBookingForm
                hasAvailabilitySnapshot={hasAvailabilitySnapshot}
                selectedDate={selectedDate}
                teamName={publicTeamName}
                setTeamName={setPublicTeamName}
                phone={publicPhone}
                setPhone={setPublicPhone}
                slots={publicSlots}
                onToggleSlot={togglePublicSlot}
                onSubmit={handlePublicBooking}
                isSubmitting={isSubmittingPublic}
                error={publicBookingError}
                notice={publicBookingNotice}
              />
            </div>
          </section>
        ) : (
          <section className={sessionToken ? 'admin-page' : 'admin-page login-page'} aria-labelledby="admin-title">
            <div className="page-heading admin-heading">
              <div>
                <p className="eyebrow">สำหรับเจ้าหน้าที่สนาม</p>
                <h1 id="admin-title">จัดการรายการจอง</h1>
                <p className="date-line">เพิ่ม แก้ไข และยกเลิกรายการจองสนาม</p>
              </div>
              {sessionToken && (
                <button type="button" className="button button-outline" onClick={handleLogout}>
                  <LogOut size={17} /> ออกจากระบบ
                </button>
              )}
            </div>

            {!sessionToken ? (
              <form className="login-card" onSubmit={handleLogin}>
                <div className="login-icon"><ShieldCheck size={23} /></div>
                <h2>เข้าสู่ระบบเจ้าหน้าที่</h2>
                <p>ใช้บัญชีที่ได้รับอนุญาตสำหรับเจ้าหน้าที่สนาม</p>
                <label htmlFor="admin-email">อีเมล</label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
                <label htmlFor="admin-password">รหัสผ่าน</label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                {adminError && <p className="form-error" role="alert">{adminError}</p>}
                <button type="submit" className="button button-primary login-submit">
                  <LogIn size={17} /> เข้าสู่ระบบ
                </button>
              </form>
            ) : (
              <>
                <div className="admin-layout">
                  <form className="booking-form" onSubmit={handleSaveBooking}>
                    <div className="section-title">
                      <span className="section-icon">{editingId ? <Pencil size={18} /> : <Plus size={19} />}</span>
                      <div>
                        <h2>{editingId ? 'แก้ไขรายการจอง' : 'เพิ่มรายการจอง'}</h2>
                        <p>ชื่อทีมนี้จะแสดงบนตารางสาธารณะ</p>
                      </div>
                    </div>
                    <label htmlFor="team-name">ชื่อทีม</label>
                    <input
                      id="team-name"
                      type="text"
                      value={bookingName}
                      onChange={(event) => setBookingName(event.target.value)}
                      maxLength={80}
                      required
                    />
                    <label htmlFor="booking-date">วันที่จอง</label>
                    <input
                      id="booking-date"
                      type="date"
                      value={bookingDate}
                      min={editingId ? undefined : today}
                      onChange={(event) => setBookingDate(event.target.value)}
                      required
                    />
                    <fieldset className="slot-picker">
                      <legend>เลือกช่วงเวลา</legend>
                      {TIME_SLOTS.map(({ id, label }) => {
                        const checked = bookingSlots.includes(id);
                        return (
                          <label className={checked ? 'slot-option selected' : 'slot-option'} key={id}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSlot(id)}
                            />
                            <span className="checkbox-mark">{checked && <Check size={14} />}</span>
                            <span>{label}</span>
                          </label>
                        );
                      })}
                    </fieldset>
                    {adminError && <p className="form-error" role="alert">{adminError}</p>}
                    {notice && <p className="form-success" role="status">{notice}</p>}
                    <div className="form-actions">
                      <button type="submit" className="button button-primary" disabled={isSaving}>
                        {isSaving ? 'กำลังบันทึก…' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มรายการ'}
                      </button>
                      {editingId && (
                        <button type="button" className="button button-outline" onClick={resetForm}>
                          <X size={16} /> ยกเลิกการแก้ไข
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="admin-list">
                    <div className="section-title list-heading">
                      <div>
                        <h2>รายการทั้งหมด</h2>
                        <p>รายการที่ยกเลิกแล้วจะยังคงอยู่ในประวัติ</p>
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="โหลดรายการจองใหม่"
                        onClick={() => loadAdminBookings(sessionToken)}
                        disabled={isLoadingAdmin}
                      >
                        <RefreshCw size={17} className={isLoadingAdmin ? 'spin' : ''} />
                      </button>
                    </div>
                    {isLoadingAdmin ? (
                      <div className="loading-panel compact" role="status">กำลังโหลดรายการ…</div>
                    ) : adminBookings.length === 0 ? (
                      <div className="empty-panel">ยังไม่มีรายการจอง</div>
                    ) : (
                      <div className="booking-list">
                        {adminBookings.slice().sort((a, b) =>
                          `${a.date} ${a.slots?.[0] || ''}`.localeCompare(`${b.date} ${b.slots?.[0] || ''}`)
                        ).map((booking) => {
                          const cancelled = booking.status === 'cancelled';
                          return (
                            <article className={`booking-item ${cancelled ? 'cancelled' : ''}`} key={booking.id}>
                              <div className="booking-item-main">
                                <span className={`booking-status ${cancelled ? 'cancelled' : ''}`}>
                                  {cancelled ? 'ยกเลิกแล้ว' : 'จองแล้ว'}
                                </span>
                                <strong>{booking.publicName || booking.name || 'ไม่ระบุชื่อทีม'}</strong>
                                <span>{formatThaiDate(booking.date)}</span>
                                <small>{(booking.slots || []).map((slot) =>
                                  TIME_SLOTS.find((item) => item.id === slot)?.label || slot
                                ).join(' · ')}</small>
                                {booking.phone && <small>เบอร์ติดต่อ: {booking.phone}</small>}
                              </div>
                              {!cancelled && (
                                <div className="booking-actions">
                                  <button
                                    type="button"
                                    className="icon-button"
                                    aria-label={`แก้ไขรายการ ${booking.publicName || booking.name || ''}`}
                                    onClick={() => startEditing(booking)}
                                  >
                                    <Pencil size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-button danger"
                                    aria-label={`ยกเลิกรายการ ${booking.publicName || booking.name || ''}`}
                                    onClick={() => cancelBooking(booking.id)}
                                  >
                                    <X size={17} />
                                  </button>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                <p className="admin-footnote">ระบบตรวจสอบสิทธิ์เจ้าหน้าที่ก่อนบันทึกทุกรายการ</p>
              </>
            )}
          </section>
        )}
      </main>

      {page === 'availability' && publicSlots.length > 0 && (
        <div className="mobile-booking-bar" role="region" aria-label="สรุปรอบที่เลือก">
          <div className="mobile-booking-info">
            <strong>เลือกแล้ว {publicSlots.length} รอบ</strong>
            <small>{formatThaiDate(selectedDate)}</small>
          </div>
          <button type="button" className="button button-primary" onClick={scrollToBookingForm}>
            กรอกข้อมูลจอง ↓
          </button>
        </div>
      )}

      <footer className="site-footer">
        <span>Prunai sportcenter&amp;health · เทศบาลตำบลพรุใน</span>
        <a
          className="footer-link"
          href={`${import.meta.env.BASE_URL}manual.html`}
          target="_blank"
          rel="noopener noreferrer"
        >
          คู่มือการใช้งาน (E-Book)
        </a>
      </footer>
    </div>
  );
}
