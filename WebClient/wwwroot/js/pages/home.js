'use strict';
(() => {
    const PAGE_SIZE = 8;

    // One product grid with its own search + pagination. Only this grid re-renders (no full page reload).
    function productSection(root, endpoint, emptyText) {
        const grid = root.querySelector('[data-grid]');
        const pager = root.querySelector('[data-pagination]');
        const search = root.querySelector('[data-search]');
        const state = { page: 1, search: '' };

        async function load() {
            grid.setAttribute('aria-busy', 'true');
            const q = new URLSearchParams({ page: state.page, pageSize: PAGE_SIZE });
            if (state.search) q.set('search', state.search);
            const r = await api(`${endpoint}?${q}`);
            grid.removeAttribute('aria-busy');
            if (!r.ok) {
                grid.innerHTML = `<div class="empty">${escapeHtml(r.data.message)}</div>`;
                pager.innerHTML = '';
                return;
            }
            renderGrid(r.data.items);
            renderPager(r.data.page, r.data.totalPages);
        }

        function renderGrid(items) {
            grid.innerHTML = items.length
                ? items.map((p) => `
                    <a class="product-card ${p.isSold ? 'sold' : ''}" href="/Products/Detail/${p.id}">
                        <img class="thumb" src="${escapeHtml(p.imageUrl || '/img/placeholder.svg')}" alt="" loading="lazy" />
                        ${p.isSold ? '<span class="sold-badge">SOLD</span>' : ''}
                        <div class="product-title" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
                        <div class="price">${formatIDR(p.price)}</div>
                    </a>`).join('')
                : `<div class="empty">${state.search ? 'Produk tidak ditemukan' : emptyText}</div>`;
        }

        function renderPager(page, totalPages) {
            const btn = (label, target, { active = false, disabled = false } = {}) =>
                `<button type="button" data-page="${target}" class="${active ? 'active' : ''}" ${disabled || active ? 'disabled' : ''}
                    ${active ? 'aria-current="page"' : ''}>${label}</button>`;
            let html = btn('&laquo; Prev', page - 1, { disabled: page <= 1 });
            for (let i = 1; i <= totalPages; i++) html += btn(i, i, { active: i === page });
            html += btn('Next &raquo;', page + 1, { disabled: page >= totalPages });
            pager.innerHTML = html;
        }

        pager.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-page]');
            if (!b || b.disabled) return;
            state.page = Number(b.dataset.page);
            load();
        });

        // Search is optional: Enter on an empty box shows everything (top 30).
        search.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            state.search = search.value.trim();
            state.page = 1;
            load();
        });
        // The native clear (x) button on type=search fires "search" with an empty value.
        search.addEventListener('search', () => {
            if (search.value === '' && state.search) { state.search = ''; state.page = 1; load(); }
        });

        load();
    }

    productSection(document.getElementById('my-listings'), '/products/mine', 'Anda belum memiliki produk. Klik "+ Create Listing" untuk mulai berjualan.');
    productSection(document.getElementById('marketplace'), '/products', 'Belum ada produk di marketplace.');
})();
