'use strict';
(() => {
    const id = document.getElementById('edit-root').dataset.id;
    const form = document.getElementById('edit-form');
    const grid = document.getElementById('photo-grid');
    const input = document.getElementById('photo-input');
    const btn = document.getElementById('save-btn');
    const updateCounter = bindCounter(form.description, 2000);

    // Photos: existing ones the seller keeps + newly picked files.
    let existing = [];
    let added = []; // { file, url }

    const total = () => existing.length + added.length;

    function renderPhotos() {
        grid.innerHTML =
            existing.map((img) => tile(img.url, `data-existing="${img.id}"`)).join('') +
            added.map((a, i) => tile(a.url, `data-added="${i}"`)).join('') +
            (total() < MAX_PHOTOS ? '<button type="button" class="photo-add" id="add-photo">+ Add Photo</button>' : '');
    }
    const tile = (url, attr) => `
        <div class="photo-tile">
            <img src="${escapeHtml(url)}" alt="" />
            <button type="button" class="photo-remove" ${attr} aria-label="Delete photo">&#10005;</button>
        </div>`;

    grid.addEventListener('click', (e) => {
        if (e.target.id === 'add-photo') return input.click();
        const b = e.target.closest('.photo-remove');
        if (!b) return;
        if (b.dataset.existing) existing = existing.filter((img) => String(img.id) !== b.dataset.existing);
        else {
            URL.revokeObjectURL(added[b.dataset.added].url);
            added.splice(Number(b.dataset.added), 1);
        }
        renderPhotos();
        setError(input, total() < 1 ? 'Minimal 1 foto wajib dilampirkan' : '');
    });

    input.addEventListener('change', () => {
        const files = [...input.files];
        input.value = '';
        const badFormat = files.find((f) => !IMAGE_EXT.test(f.name));
        if (badFormat) return setError(input, photoError(1, [badFormat]));
        if (total() + files.length > MAX_PHOTOS) return setError(input, `Maksimal ${MAX_PHOTOS} foto (saat ini ${total()})`);
        added.push(...files.map((file) => ({ file, url: URL.createObjectURL(file) })));
        setError(input, '');
        renderPhotos();
    });

    function fill(p) {
        form.name.value = p.name;
        form.price.value = p.price;
        form.description.value = p.description;
        existing = p.images.map((i) => ({ id: i.id, url: i.url }));
        added.forEach((a) => URL.revokeObjectURL(a.url));
        added = [];
        updateCounter();
        renderPhotos();
    }

    async function load() {
        const r = await api(`/products/${id}`);
        if (!r.ok) {
            flash(r.data.message, 'error');
            return location.replace('/');
        }
        if (!r.data.isOwner) {
            // Only the seller may open the edit form.
            flash('Anda tidak memiliki akses untuk mengedit produk ini', 'error');
            return location.replace(`/Products/Detail/${id}`);
        }
        document.getElementById('cancel-btn').href = `/Products/Detail/${id}`;
        document.getElementById('edit-loading').hidden = true;
        form.hidden = false;
        fill(r.data);
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(form);
        const photoMsg = photoError(total(), added.map((a) => a.file));
        if (photoMsg) setError(input, photoMsg);
        const textValid = validateProductText(form);
        if (photoMsg || !textValid) return;

        const data = new FormData();
        data.append('name', form.name.value.trim());
        data.append('price', form.price.value.trim());
        data.append('description', form.description.value.trim());
        existing.forEach((img) => data.append('keepImageIds', img.id));
        added.forEach((a) => data.append('images', a.file));

        setBusy(btn, true, 'Saving...');
        const r = await api(`/products/${id}`, { method: 'PUT', body: data, timeout: UPLOAD_TIMEOUT });
        setBusy(btn, false);

        if (!r.ok) return handleProductError(form, r);
        toast(r.data.message || 'Perubahan berhasil disimpan');
        const fresh = await api(`/products/${id}`);
        if (fresh.ok) fill(fresh.data);
    });

    load();
})();
