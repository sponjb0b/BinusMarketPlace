// Shared client helpers. All data comes from the Backend API over HTTP; the WebClient has no DB access.
'use strict';

const API = window.BM_API;
const UPLOAD_ERROR = 'Koneksi terputus saat mengunggah, silakan coba lagi';

// ---------- Auth state (token lives in browser localStorage) ----------
const Auth = {
    get token() { return localStorage.getItem('bm_token'); },
    get user() {
        try { return JSON.parse(localStorage.getItem('bm_user')); } catch { return null; }
    },
    save(token, user) {
        localStorage.setItem('bm_token', token);
        this.setUser(user);
    },
    setUser(user) { localStorage.setItem('bm_user', JSON.stringify(user)); },
    clear() {
        localStorage.removeItem('bm_token');
        localStorage.removeItem('bm_user');
    },
};

function logout() {
    Auth.clear();
    location.replace('/Login');
}

// Page guard: protected pages need a token, Login/Register bounce logged-in users home.
if (window.BM_ACCESS === 'required' && !Auth.token) location.replace('/Login');
if (window.BM_ACCESS === 'guest' && Auth.token) location.replace('/');

// ---------- HTTP ----------
// Returns { ok, status, data }. status 0 = network failure or client-side timeout.
async function api(path, { method = 'GET', json, body, timeout = 30000 } = {}) {
    const headers = {};
    if (Auth.token) headers.Authorization = 'Bearer ' + Auth.token;
    if (json !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    let res;
    try {
        res = await fetch(API + path, { method, headers, body, signal: ctrl.signal });
    } catch (e) {
        return { ok: false, status: 0, data: { message: e.name === 'AbortError' ? 'Request timeout, silakan coba lagi' : 'Tidak dapat terhubung ke server' } };
    } finally {
        clearTimeout(timer);
    }

    let data = {};
    try { data = (await res.json()) ?? {}; } catch { /* empty body */ }

    if (res.status === 401 && Auth.token) {
        // Expired or invalid token: send the user back to Login.
        Auth.clear();
        flash('Sesi Anda telah berakhir, silakan login kembali', 'error');
        location.replace('/Login');
    }
    if (!res.ok && !data.message) data.message = `Terjadi kesalahan (${res.status})`;
    return { ok: res.ok, status: res.status, data };
}

const isConnectionError = (status) => status === 0 || status === 503 || status === 504;

// ---------- Formatting ----------
const idrFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const formatIDR = (n) => 'IDR ' + idrFormatter.format(n);

function timeAgo(iso) {
    const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    const units = [['day', 86400], ['hour', 3600], ['min', 60]];
    for (const [name, size] of units) {
        const n = Math.floor(sec / size);
        if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
    }
    return 'just now';
}

function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Broken or missing images fall back to a gray placeholder so card layouts stay intact.
document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && !img.dataset.fellBack) {
        img.dataset.fellBack = '1';
        img.src = img.dataset.fallback || '/img/placeholder.svg';
    }
}, true);

// ---------- Popups (custom, never window.alert) ----------
function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = message;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
}

// Toast that survives a redirect.
function flash(message, type = 'success') {
    sessionStorage.setItem('bm_flash', JSON.stringify({ message, type }));
}

function showModal({ title, message, confirmText = 'OK', cancelText = null, danger = false }) {
    return new Promise((resolve) => {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
            <div class="modal" role="dialog" aria-modal="true">
                <h3>${escapeHtml(title)}</h3>
                ${message ? `<p>${escapeHtml(message)}</p>` : ''}
                <div class="btn-row">
                    ${cancelText ? `<button type="button" class="btn btn-outline" data-r="0">${escapeHtml(cancelText)}</button>` : ''}
                    <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${escapeHtml(confirmText)}</button>
                </div>
            </div>`;
        backdrop.addEventListener('click', (e) => {
            const r = e.target.dataset.r ?? (e.target === backdrop && cancelText ? '0' : null);
            if (r === null) return;
            backdrop.remove();
            resolve(r === '1');
        });
        document.body.appendChild(backdrop);
        backdrop.querySelector('[data-r="1"]').focus();
    });
}

// ---------- Inline form errors ----------
// Each input sits in a .field wrapper that contains a <small class="field-error">.
function setError(input, message) {
    if (!input) return;
    const box = input.closest('.field')?.querySelector('.field-error');
    if (box) box.textContent = message || '';
    input.classList.toggle('invalid', !!message);
}

function clearErrors(form) {
    form.querySelectorAll('.field-error').forEach((e) => (e.textContent = ''));
    form.querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
}

// Puts API validation errors under their fields. Returns true if at least one was placed.
function applyServerErrors(form, data) {
    let placed = false;
    const place = (key, msg) => {
        const name = key.replace(/^\$\./, '').replace(/^./, (c) => c.toLowerCase());
        const el = form.elements[name];
        if (el) { setError(el.length && !el.tagName ? el[0] : el, msg); placed = true; }
    };
    if (data.field) place(data.field, data.message);
    for (const [key, msgs] of Object.entries(data.errors || {})) place(key, msgs[0]);
    return placed;
}

function setBusy(button, busy, busyText) {
    if (busy) {
        button.dataset.text = button.textContent;
        button.textContent = busyText;
    } else if (button.dataset.text) {
        button.textContent = button.dataset.text;
    }
    button.disabled = busy;
}

const IMAGE_EXT = /\.(jpe?g|png)$/i;

// ---------- Header: notifications + profile dropdown ----------
function initHeader() {
    const avatar = document.getElementById('header-avatar');
    if (!avatar) return;
    if (Auth.user?.photoUrl) avatar.src = Auth.user.photoUrl;
    avatar.dataset.fallback = '/img/avatar.svg';

    const pairs = [
        [document.getElementById('bell-btn'), document.getElementById('notif-dropdown')],
        [document.getElementById('avatar-btn'), document.getElementById('profile-dropdown')],
    ];
    const closeAll = () => pairs.forEach(([b, d]) => { d.hidden = true; b.setAttribute('aria-expanded', 'false'); });

    pairs.forEach(([btn, dd]) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = dd.hidden;
        closeAll();
        dd.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        if (open && dd.id === 'notif-dropdown') openNotifications();
    }));
    document.addEventListener('click', (e) => { if (!e.target.closest('.dropdown')) closeAll(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
    document.getElementById('logout-btn').addEventListener('click', logout);

    loadNotifications();
}

function renderBadge(count) {
    const badge = document.getElementById('bell-badge');
    badge.hidden = !count;
    badge.textContent = count > 99 ? '99+' : count;
}

async function loadNotifications() {
    const r = await api('/notifications');
    if (!r.ok) return null;
    renderBadge(r.data.unreadCount);
    return r.data;
}

async function openNotifications() {
    const list = document.getElementById('notif-list');
    list.innerHTML = '<div class="notif-empty">Loading...</div>';
    const data = await loadNotifications();
    if (!data) { list.innerHTML = '<div class="notif-empty">Gagal memuat notifikasi</div>'; return; }
    list.innerHTML = data.items.length
        ? data.items.map((n) => `
            <a class="notif-item ${n.isRead ? '' : 'unread'}" href="/Products/Detail/${n.productId}">
                <img src="${escapeHtml(n.buyerPhotoUrl || '/img/avatar.svg')}" data-fallback="/img/avatar.svg" alt="" />
                <div class="notif-body">
                    <div class="notif-top">
                        <span class="notif-name">${escapeHtml(n.buyerName)}</span>
                        <span class="notif-time">${timeAgo(n.createdAt)}</span>
                    </div>
                    <div class="notif-msg" title="${escapeHtml(n.message)}">${escapeHtml(n.message)}</div>
                </div>
            </a>`).join('')
        : '<div class="notif-empty">Belum ada notifikasi</div>';
    if (data.unreadCount) {
        await api('/notifications/read-all', { method: 'POST' });
        renderBadge(0);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initHeader();
    const f = sessionStorage.getItem('bm_flash');
    if (f) {
        sessionStorage.removeItem('bm_flash');
        const { message, type } = JSON.parse(f);
        toast(message, type);
    }
});
