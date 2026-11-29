const list = document.querySelector('#warning-list');
const form = document.querySelector('#warning-search');
const esc = SafeCheck.escapeHtml;

async function loadWarnings(query = '') {
  try {
    const { data } = await SafeCheck.api('/warnings?q=' + encodeURIComponent(query));
    list.innerHTML = data.length ? data.map(item => `
      <article class="card warning-item"><div>
        <span class="badge ${item.risk_level === 'high' ? 'high' : ''}">${esc(item.category_name || 'Cảnh báo')}</span>
        <h3>${esc(item.title)}</h3>
        <p class="muted">${esc(item.summary)} · ${SafeCheck.formatDate(item.created_at)}</p>
      </div><a class="button outline" href="warning-detail.html?id=${encodeURIComponent(item.id)}">Chi tiết</a></article>`
    ).join('') : '<div class="card empty">Không tìm thấy cảnh báo phù hợp.</div>';
  } catch (error) {
    list.textContent = error.message;
  }
}
form.addEventListener('submit', event => {
  event.preventDefault();
  loadWarnings(new FormData(form).get('q'));
});
loadWarnings(new URLSearchParams(location.search).get('q') || '');
