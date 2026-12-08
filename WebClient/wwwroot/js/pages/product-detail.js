'use strict';
(() => {
    const root = document.getElementById('detail-root');
    const id = root.dataset.id;
    let product;

    async function load() {
        const r = await api(`/products/${id}`);
        if (!r.ok) {
            root.innerHTML = `
                <div class="top-actions"><a href="/#marketplace" class="btn btn-outline">&larr; Back to Marketplace</a></div>
                <div class="card-box"><p class="empty">${escapeHtml(r.data.message)}</p></div>`;
            return;
        }
        product = r.data;
        render();
    }

    function render() {
        const p = product;
        const owner = p.isOwner;
        const images = p.images.length ? p.images : [{ id: 0, url: '/img/placeholder.svg' }];

        root.innerHTML = `
            <div class="top-actions">
                ${owner
                    ? '<a href="/#my-listings" class="btn btn-outline">&larr; Back to My Listings</a>'
                    : '<a href="/#marketplace" class="btn btn-outline">&larr; Back to Marketplace</a>'}
                ${owner ? `<div class="right">
                    ${p.isSold ? '' : '<button type="button" class="btn btn-success btn-sm" id="sold-btn">Mark as Sold</button>'}
                    <button type="button" class="btn btn-danger btn-sm" id="delete-btn">🗑 Delete Product</button>
                </div>` : ''}
            </div>
            <div class="card-box detail-card">
                ${owner ? `<div class="edit-btn-wrap"><a class="btn btn-outline btn-sm" href="/Products/Edit/${p.id}">✏️ Edit Product</a></div>` : ''}
                ${p.isSold ? '<div class="sold-banner">SOLD - produk ini tidak lagi tampil di marketplace</div>' : ''}
                <img class="main-image" id="main-image" src="${escapeHtml(images[0].url)}" alt="${escapeHtml(p.name)}" />
                <div class="thumbs" role="list">
                    ${images.map((img, i) => `
                        <button type="button" role="listitem" class="${i === 0 ? 'active' : ''}" data-src="${escapeHtml(img.url)}" aria-label="Photo ${i + 1}">
                            <img src="${escapeHtml(img.url)}" alt="" />
                        </button>`).join('')}
                </div>
                <h1 class="detail-name">${escapeHtml(p.name)}</h1>
                <div class="detail-price">${formatIDR(p.price)}</div>
                <div class="detail-desc">${escapeHtml(p.description)}</div>
                ${owner ? '' : sellerBox(p.seller)}
                <div class="comments">
                    <h3>Comments</h3>
                    <form class="comment-form" id="comment-form" novalidate>
                        <div class="field">
                            <input type="text" name="content" maxlength="500" aria-label="Comment"
                                placeholder="${owner ? 'Reply to a comment...' : 'Ask a question about this item...'}" />
                            <small class="field-error"></small>
                        </div>
                        <button type="submit" class="btn btn-primary" id="comment-btn">${owner ? 'Reply' : 'Post'}</button>
                    </form>
                    <div class="comment-list" id="comment-list"></div>
                </div>
            </div>`;

        renderComments();
        bindEvents();
    }

    function sellerBox(s) {
        const avatar = s.photoUrl
            ? `<img class="seller-avatar" src="${escapeHtml(s.photoUrl)}" data-fallback="/img/avatar.svg" alt="" />`
            : `<div class="seller-avatar" aria-hidden="true">${escapeHtml((s.name || '?').charAt(0).toUpperCase())}</div>`;
        return `
            <div class="seller-box">
                ${avatar}
                <div>
                    <div class="seller-name">${escapeHtml(s.name)}</div>
                    <div class="seller-active">${s.lastActiveAt ? 'Active ' + timeAgo(s.lastActiveAt) : 'Belum pernah aktif'}</div>
                </div>
            </div>`;
    }

    function renderComments() {
        const list = document.getElementById('comment-list');
        list.innerHTML = product.comments.length
            ? product.comments.map((c) => `
                <div class="comment">
                    <strong>${escapeHtml(c.userName)}${c.isSeller ? ' (Seller)' : ''}:</strong>
                    ${escapeHtml(c.content)}
                    <span class="comment-time">${timeAgo(c.createdAt)}</span>
                </div>`).join('')
            : '<p class="hint">Belum ada komentar.</p>';
    }

    function bindEvents() {
        // Thumbnail click swaps the main image without reloading.
        const main = document.getElementById('main-image');
        root.querySelector('.thumbs').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-src]');
            if (!b) return;
            main.dataset.fellBack = '';
            main.src = b.dataset.src;
            root.querySelectorAll('.thumbs button').forEach((x) => x.classList.toggle('active', x === b));
        });

        const form = document.getElementById('comment-form');
        const btn = document.getElementById('comment-btn');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearErrors(form);
            const content = form.content.value.trim();
            if (!content) return setError(form.content, 'Komentar tidak boleh kosong');
            if (content.length > 500) return setError(form.content, 'Komentar maksimal 500 karakter');

            setBusy(btn, true, '...');
            const r = await api(`/products/${id}/comments`, { method: 'POST', json: { content } });
            setBusy(btn, false);
            if (!r.ok) {
                if (!applyServerErrors(form, r.data)) toast(r.data.message, 'error');
                return;
            }
            form.reset();
            const fresh = await api(`/products/${id}`);
            if (fresh.ok) { product = fresh.data; renderComments(); }
            toast('Komentar berhasil dikirim');
        });

        document.getElementById('sold-btn')?.addEventListener('click', async () => {
            const ok = await showModal({ title: 'Mark as Sold?', message: 'Produk akan ditandai SOLD dan tidak lagi tampil di marketplace untuk pembeli.', confirmText: 'Mark as Sold', cancelText: 'Cancel' });
            if (!ok) return;
            const r = await api(`/products/${id}/sold`, { method: 'PATCH' });
            if (!r.ok) return toast(r.data.message, 'error');
            product.isSold = true;
            render();
            toast(r.data.message);
        });

        document.getElementById('delete-btn')?.addEventListener('click', async () => {
            const ok = await showModal({ title: 'Delete Product?', message: 'Produk yang dihapus tidak dapat dikembalikan.', confirmText: 'Delete', cancelText: 'Cancel', danger: true });
            if (!ok) return;
            const r = await api(`/products/${id}`, { method: 'DELETE' });
            if (!r.ok) return toast(r.data.message, 'error');
            flash(r.data.message);
            location.replace('/#my-listings');
        });
    }

    load();
})();
