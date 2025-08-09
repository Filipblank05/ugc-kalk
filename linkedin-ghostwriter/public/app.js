const $ = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));

const state = {
  inputs: null,
  posts: [],
  editable: false,
};

function showStep(id){
  $$('.step').forEach(s => s.classList.remove('active'));
  const section = '#'+id;
  $(section)?.classList.add('active');
}

function serializeForm(form){
  const data = Object.fromEntries(new FormData(form).entries());
  return {
    industry: data.industry?.trim(),
    targetAudience: data.targetAudience?.trim(),
    goal: data.goal,
    tone: data.tone,
    experienceLevel: data.experienceLevel,
    topic: data.topic?.trim() || ''
  };
}

function toggleLoading(show){
  $('#loader').classList.toggle('hidden', !show);
  $('#generateBtn')?.toggleAttribute('disabled', show);
  $('#regenerateBtn')?.toggleAttribute('disabled', show);
}

function renderPosts(posts, container){
  container.innerHTML = '';
  posts.forEach((p, idx) => {
    const postEl = document.createElement('article');
    postEl.className = 'post';
    postEl.dataset.index = String(idx);
    postEl.innerHTML = `
      <h3 contenteditable="${state.editable}">${escapeHtml(p.title)}</h3>
      <div class="hook" contenteditable="${state.editable}">${escapeHtml(p.hook)}</div>
      <div class="draft" contenteditable="${state.editable}">${escapeHtml(p.draft)}</div>
      <div class="meta">
        <div class="hashtags">${p.hashtags.map(h => `<span class="tag">${escapeHtml(h)}</span>`).join('')}</div>
        <span>•</span>
        <span>Suggested visual: <strong>${escapeHtml(p.visual)}</strong></span>
      </div>
      <div class="controls">
        <button class="btn" data-action="copy">Copy</button>
        <button class="btn" data-action="save">Save as favorite</button>
        <button class="btn" data-action="edit">Edit this</button>
      </div>
    `;
    container.appendChild(postEl);
  });
}

function getCurrentPostsFromDOM(){
  return $$('#results .post').map(post => ({
    title: $('h3', post).innerText.trim(),
    hook: $('.hook', post).innerText.trim(),
    draft: $('.draft', post).innerText.trim(),
    hashtags: $$('.hashtags .tag', post).map(t => t.textContent),
    visual: $('.meta strong', post).innerText.trim(),
  }));
}

function copyPostText(post){
  const text = `Title: ${post.title}\n\nHook: ${post.hook}\n\n${post.draft}\n\nHashtags: ${post.hashtags.join(' ')}\n\nVisual: ${post.visual}`;
  navigator.clipboard.writeText(text).then(() => {
    toast('Copied to clipboard');
  });
}

function saveFavorite(post){
  const favs = JSON.parse(localStorage.getItem('favorites') || '[]');
  favs.unshift({ ...post, savedAt: Date.now() });
  localStorage.setItem('favorites', JSON.stringify(favs.slice(0, 200)));
  renderFavorites();
  toast('Saved to favorites');
}

function renderFavorites(){
  const favs = JSON.parse(localStorage.getItem('favorites') || '[]');
  const list = $('#favoritesList');
  list.innerHTML = '';
  favs.forEach((p, i) => {
    const el = document.createElement('article');
    el.className = 'post';
    el.innerHTML = `
      <h3>${escapeHtml(p.title)}</h3>
      <div class="hook">${escapeHtml(p.hook)}</div>
      <div class="draft">${escapeHtml(p.draft)}</div>
      <div class="meta">
        <div class="hashtags">${p.hashtags.map(h => `<span class="tag">${escapeHtml(h)}</span>`).join('')}</div>
        <span>•</span>
        <span>Suggested visual: <strong>${escapeHtml(p.visual)}</strong></span>
      </div>
      <div class="controls">
        <button class="btn" data-index="${i}" data-action="copy">Copy</button>
        <button class="btn" data-index="${i}" data-action="delete">Remove</button>
      </div>
    `;
    list.appendChild(el);
  });
}

function toast(message){
  const t = document.createElement('div');
  t.className = 'loader';
  t.textContent = message;
  document.body.appendChild(t);
  t.style.position = 'fixed';
  t.style.right = '16px';
  t.style.bottom = '16px';
  setTimeout(() => t.remove(), 1500);
}

function escapeHtml(str){
  return (str || '').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
}

async function generatePosts(inputs, previousTitles = []){
  toggleLoading(true);
  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...inputs, previousTitles })
    });
    if (!res.ok) throw new Error('Failed to generate');
    const data = await res.json();
    state.posts = data.posts || [];
    renderPosts(state.posts, $('#results'));
  } catch (e) {
    console.error(e);
    toast('Generation failed. Please try again.');
  } finally {
    toggleLoading(false);
  }
}

// Event wiring
$('#startBtn').addEventListener('click', () => showStep('formStep'));
$('#backToWelcome').addEventListener('click', () => showStep('welcome'));
$('#backToForm').addEventListener('click', () => showStep('formStep'));

$('#detailsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.inputs = serializeForm(e.currentTarget);
  showStep('outputStep');
  await generatePosts(state.inputs);
});

$('#regenerateBtn').addEventListener('click', async () => {
  if (!state.inputs) return;
  const previousTitles = getCurrentPostsFromDOM().map(p => p.title);
  await generatePosts(state.inputs, previousTitles);
});

$('#editToggle').addEventListener('click', () => {
  state.editable = !state.editable;
  $$('#results [contenteditable]').forEach(el => el.setAttribute('contenteditable', String(state.editable)));
});

$('#saveAllBtn').addEventListener('click', () => {
  const posts = getCurrentPostsFromDOM();
  posts.forEach(saveFavorite);
});

$('#results').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const postEl = e.target.closest('.post');
  const index = Number(postEl?.dataset?.index || 0);
  const posts = getCurrentPostsFromDOM();
  const post = posts[index];
  const action = btn.dataset.action;
  if (action === 'copy') copyPostText(post);
  if (action === 'save') saveFavorite(post);
  if (action === 'edit') {
    state.editable = true;
    $$('#results [contenteditable]').forEach(el => el.setAttribute('contenteditable', 'true'));
    toast('Editing enabled for this session');
  }
});

$('#favoritesList').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const idx = Number(btn.dataset.index);
  const favs = JSON.parse(localStorage.getItem('favorites') || '[]');
  if (btn.dataset.action === 'copy') {
    copyPostText(favs[idx]);
  } else if (btn.dataset.action === 'delete') {
    favs.splice(idx, 1);
    localStorage.setItem('favorites', JSON.stringify(favs));
    renderFavorites();
  }
});

renderFavorites();
showStep('welcome');