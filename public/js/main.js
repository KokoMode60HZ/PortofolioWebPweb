const grid = document.getElementById('projectsGrid');
const filterBtns = document.querySelectorAll('.filter-btn');
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

let PROJECTS = [];
let currentFilter = 'all';

const ACTIVE = ['bg-blue-50','border-blue-200','text-blue-700'];
const INACTIVE = ['bg-white','border-slate-200','text-slate-800'];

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

function renderProjects() {
  if (!grid) return;
  const filtered = PROJECTS.filter(p => currentFilter === 'all' ? true : p.category === currentFilter);
  grid.innerHTML = filtered.map(p => {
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
        </div>
      </div>
    `;
  }).join('');
}

async function loadProjects() {
  try {
    const res = await fetch('/api/projects');
    PROJECTS = await res.json();
    const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allBtn) setActive(allBtn);
    renderProjects();
  } catch (e) {
    console.error(e);
  }
}

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    setActive(btn);
    currentFilter = btn.dataset.filter;
    renderProjects();
  });
});

loadProjects();