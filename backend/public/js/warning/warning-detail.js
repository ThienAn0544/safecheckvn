const warningId = new URLSearchParams(location.search).get('id');
const article = document.querySelector('#warning-detail');
if (warningId) {
  SafeCheck.api('/warnings/' + encodeURIComponent(warningId)).then(({ data }) => {
    article.querySelector('.badge').textContent = data.category_name || 'Cảnh báo';
    article.querySelector('.badge').classList.toggle('high', data.risk_level === 'high');
    article.querySelector('h1').textContent = data.title;
    article.querySelector('.lead').textContent = data.summary === data.content ? '' : data.summary || '';
    const content = document.createElement('div');
    content.style.whiteSpace = 'pre-wrap';
    content.textContent = data.content || '';
    article.querySelector('.lead').after(content);
  }).catch(error => { article.querySelector('.lead').textContent = error.message; });
}
