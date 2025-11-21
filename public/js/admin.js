const adminGrid = document.getElementById('adminProjectsGrid');
const filterBtns = document.querySelectorAll('.filter-btn');

const form = document.getElementById('projectForm');
const msg = document.getElementById('formMsg');
const resetBtn = document.getElementById('resetBtn');
const logoutBtn = document.getElementById('logoutBtn');

const idInput = document.getElementById('projectId');
const titleInput = document.getElementById('title');
const descInput = document.getElementById('description');
const catInput = document.getElementById('category');
const ghInput = document.getElementById('github_url');
const demoInput = document.getElementById('demo_url');
const imagesInput = document.getElementById('images');

let ADMIN_PROJECTS = [];
let currentFilter = 'all';

const ACTIVE = ['bg-blue-50','border-blue-200','text-blue-700'];
const INACTIVE = ['bg-white','border-slate-200','text-slate-800'];

async function requireAuth() {
  const res = await fetch('/api/auth/me');
  if (!res.ok) window.location.href = '/login';
}

function categoryLabel(cat) {
  return cat === 'pkl' ? 'PKL' : cat === 'personal' ? 'Personal' : 'Sekolah';
}

function setActive(btn) {
  filterBtns.forEach(b => {
    b.classList.remove(...ACTIVE);
    b.classList.add(...INACTIVE);
  });
  btn.classList.add(...ACTIVE);
  btn.classList.remove(...INACTIVE);
}

function renderAdminProjects() {
  const data = ADMIN_PROJECTS.filter(p => currentFilter === 'all' ? true : p.category === currentFilter);
  adminGrid.innerHTML = data.map(p => {
    const img = (p.images?.[0]?.url) || 'https://placehold.co/800x500?text=No+Image';
    const gh = p.github_url ? `<a class="text-blue-700 font-semibold" href="${p.github_url}" target="_blank" rel="noopener">GitHub</a>` : '';
    const demo = p.demo_url ? `<a class="text-blue-700 font-semibold" href="${p.demo_url}" target="_blank" rel="noopener">Demo</a>` : '';
    return `
      <div data-id="${p.id}" data-category="${p.category}" class="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
        <img class="w-full aspect-[16/10] object-cover bg-slate-100" src="${img}" alt="${p.title}">
        <div class="p-3 flex flex-col gap-2">
          <span class="text-xs px-2.5 py-1 rounded-full border bg-blue-50 border-blue-200 text-blue-700 w-fit">${categoryLabel(p.category)}</span>
          <h4 class="m-0 font-semibold">${p.title}</h4>
          <p class="m-0 text-slate-700">${p.description || ''}</p>
          <div class="flex gap-3 flex-wrap">${gh} ${demo}</div>
          <div class="flex gap-2 mt-2">
            <button class="btn btn-ghost" data-action="edit" data-id="${p.id}">Edit</button>
            <button class="btn btn-danger" data-action="delete" data-id="${p.id}">Hapus</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function loadAdminProjects() {
  const res = await fetch('/api/projects');
  ADMIN_PROJECTS = await res.json();
  const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
  if (allBtn) setActive(allBtn);
  renderAdminProjects();
}

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    setActive(btn);
    currentFilter = btn.dataset.filter;
    renderAdminProjects();
  });
});

adminGrid?.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.dataset.id;

  if (btn.dataset.action === 'delete') {
    if (!confirm('Hapus project ini?')) return;
    const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      msg.textContent = 'Project dihapus';
      await loadAdminProjects();
      resetForm();
    } else {
      const data = await res.json().catch(() => ({}));
      msg.textContent = data.message || 'Gagal menghapus';
    }
  }

  if (btn.dataset.action === 'edit') {
    const proj = ADMIN_PROJECTS.find(p => String(p.id) === String(id));
    if (!proj) return;
    idInput.value = proj.id;
    titleInput.value = proj.title;
    descInput.value = proj.description || '';
    catInput.value = proj.category;
    ghInput.value = proj.github_url || '';
    demoInput.value = proj.demo_url || '';
    imagesInput.value = '';
    // Clear any client-side selected preview files (if present)
    if (window.__clearSelectedProjectFiles) window.__clearSelectedProjectFiles();
    msg.textContent = 'Mode edit. Upload gambar baru untuk menambah gambar.';
    window.scrollTo({ top: form.offsetTop - 80, behavior: 'smooth' });
  }
});

function resetForm() {
  form.reset();
  idInput.value = '';
  msg.textContent = '';
  if (window.__clearSelectedProjectFiles) window.__clearSelectedProjectFiles();
}

resetBtn?.addEventListener('click', resetForm);

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.textContent = 'Menyimpan...';

  const formData = new FormData(form);
  const projectId = formData.get('projectId');
  formData.delete('projectId');

  const method = projectId ? 'PUT' : 'POST';
  const url = projectId ? `/api/projects/${projectId}` : '/api/projects';

  try {
    // Append any client-side selected files from admin preview into the FormData
    try {
      const sel = window.__getSelectedProjectFiles ? window.__getSelectedProjectFiles() : [];
      if (Array.isArray(sel)) sel.forEach(f => formData.append('images', f));
    } catch (ex) { console.warn('Gagal ambil selected files', ex); }

    const res = await fetch(url, { method, body: formData });
    const data = await res.json();
    if (!res.ok) {
      msg.textContent = data.message || 'Gagal menyimpan';
      msg.style.color = '#d32f2f';
      return;
    }
    msg.textContent = data.message || 'Tersimpan';
    msg.style.color = 'green';
    await loadAdminProjects();
    if (!projectId) resetForm();
    if (window.__clearSelectedProjectFiles) window.__clearSelectedProjectFiles();
  } catch (e2) {
    msg.textContent = 'Error jaringan';
    msg.style.color = '#d32f2f';
  }
});

logoutBtn?.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

(async function init() {
  await requireAuth();
  await loadAdminProjects();
})();