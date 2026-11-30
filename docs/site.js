import { closeDialog, getTheme, initDialogs, openDialog, setTheme, ToastManager, enhanceTabs } from '../budui/index.js';
import { groups } from './examples.js';

const toasts = new ToastManager({ maxVisible: 3 });
const exampleEntries = groups.flatMap(group => group.entries).filter(entry => entry.markup);
const componentEntries = groups.find(group => group.title === 'Components').entries;
const entries = groups.flatMap(group => group.entries);
const linkTo = entry => entry.href ?? `#${entry.id}`;

function element(tag, { className, text, ...attributes } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  node.append(...children);
  return node;
}

function makeCopyButton(code) {
  const button = element('button', { className: 'bu-button', type: 'button', 'data-size': 'sm', 'data-variant': 'ghost', text: 'Copy code' });
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      toasts.show({ title: 'Code copied', variant: 'success' });
    } catch {
      toasts.show({ title: 'Could not copy the code', description: 'Select the code and copy it with your keyboard.', variant: 'warning' });
    }
  });
  return button;
}

function renderExample(entry) {
  const headingId = `${entry.id}-heading`;
  const section = element('section', { id: entry.id, className: 'docs-section reference-section', 'aria-labelledby': headingId, tabindex: '-1' });
  const heading = element('div', { className: 'section-heading' },
    element('h2', { id: headingId, text: entry.title }), element('p', { text: entry.description }));
  const example = element('div', { className: 'example' });
  const demo = element('div', { className: 'example-body' });
  // Examples are trusted source strings defined in examples.js.
  demo.innerHTML = entry.markup;

  const snippets = entry.snippets ?? [{ label: 'View code', code: entry.code ?? entry.markup }];
  const disclosures = snippets.map(({ label, code }) =>
    element('details', {},
      element('summary', { className: 'example-toolbar', text: label }),
      element('div', { className: 'copy-footer' }, makeCopyButton(code)),
      element('pre', { className: 'code-block', tabindex: '0', 'aria-label': `${entry.title} · ${label}` },
        element('code', { text: code }))));

  example.append(demo, ...disclosures);
  section.append(heading, example);
  return { section, demo };
}

const reference = document.querySelector('#reference');
for (const entry of exampleEntries) {
  const { section, demo } = renderExample(entry);
  reference.append(section);
  entry.mount?.(demo, toasts);
}

const sidebar = document.querySelector('#sidebar-nav');
for (const group of groups) {
  sidebar.append(element('div', { className: 'nav-group' },
    element('h2', { text: group.title }),
    ...group.entries.map(entry => element('a', { href: linkTo(entry), text: entry.title }))));
}

const grid = document.querySelector('#catalog-grid');
for (const entry of componentEntries) {
  grid.append(element('a', { href: linkTo(entry), className: 'bu-card catalog-card' },
    element('span', { className: 'catalog-icon', 'aria-hidden': 'true', text: entry.icon }),
    element('h3', { text: entry.title }), element('p', { text: entry.description })));
}

const sidebarLinks = [...sidebar.querySelectorAll('a[href^="#"]')];
function updateLocation() {
  for (const link of sidebarLinks) {
    if (link.hash === (location.hash || '#overview')) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
updateLocation();
window.addEventListener('hashchange', updateLocation);
if (location.hash) {
  const target = document.getElementById(location.hash.slice(1));
  requestAnimationFrame(() => target?.scrollIntoView());
}

initDialogs();
enhanceTabs(document.querySelector('.preview-tabs'));

const preview = document.querySelector('.project-card');
const switches = [...preview.querySelectorAll('input[type="checkbox"]')];
try {
  const saved = JSON.parse(localStorage.getItem('budui-preview-settings'));
  if (Array.isArray(saved)) switches.forEach((toggle, index) => {
    if (typeof saved[index] === 'boolean') toggle.checked = saved[index];
  });
} catch {
  // The demo can run without storage.
}

document.querySelector('#save-preview').addEventListener('click', () => {
  try {
    localStorage.setItem('budui-preview-settings', JSON.stringify(switches.map(toggle => toggle.checked)));
    toasts.show({ title: 'Demo settings saved', variant: 'success' });
  } catch {
    toasts.show({ title: 'Could not save demo settings', description: 'Browser storage is unavailable.', variant: 'warning' });
  }
});

const preference = document.querySelector('#theme-select');
preference.value = getTheme();
preference.addEventListener('change', () => {
  setTheme(preference.value);
  try {
    localStorage.setItem('budui-docs-theme', preference.value);
  } catch {
    // The selected theme still applies to this page.
  }
});

const search = document.querySelector('#docs-search');
const query = document.querySelector('#docs-query');
const results = document.querySelector('#search-results');
const searchStatus = document.querySelector('#search-status');
const searchTrigger = document.querySelector('.search-trigger');
const shortcut = searchTrigger.querySelector('kbd');
shortcut.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
searchTrigger.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');

function renderSearch() {
  const terms = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = entries.filter(entry => terms.every(term =>
    `${entry.id} ${entry.title} ${entry.description}`.toLowerCase().includes(term)));
  searchStatus.textContent = `${filtered.length} ${filtered.length === 1 ? 'result' : 'results'}`;
  results.replaceChildren(...filtered.map(entry => element('li', {},
    element('a', { href: linkTo(entry) }, element('strong', { text: entry.title }), element('span', { text: entry.description })))));
  if (!filtered.length) results.append(element('li', { className: 'search-empty', text: 'No sections match your search.' }));
}

renderSearch();
query.addEventListener('input', renderSearch);
search.addEventListener('close', () => {
  query.value = '';
  renderSearch();
});
search.addEventListener('keydown', event => {
  const links = [...results.querySelectorAll('a')];
  if (!links.length) return;
  const current = links.indexOf(document.activeElement);
  if ((event.target === query || current >= 0) && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? (current + 1) % links.length : current - 1;
    if (next < 0 && current === 0) query.focus();
    else (links.at(next) ?? links.at(-1)).focus();
  } else if (event.key === 'Enter' && document.activeElement === query) {
    event.preventDefault();
    links[0].click();
  }
});

results.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  closeDialog(search);
  if (link.getAttribute('href').startsWith('#')) {
    const target = document.getElementById(link.hash.slice(1));
    requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }
});

document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey) return;
  event.preventDefault();
  if (!search.open) openDialog(search, document.activeElement);
  else query.focus();
});
