import { DataTable, enhanceAutocomplete, enhanceMenu, enhanceTabs } from '../budui/index.js';

function moduleExample(markup, imports, setup) {
  return [markup, '<script type="module">', `  import { ${imports} } from "./budui/index.js";`, ...setup.split('\n').map(line => `  ${line}`), '</script>'].join('\n');
}

const tabs = `<div data-bu-tabs class="demo-width">
  <div data-bu-tablist aria-label="Account settings">
    <button type="button" data-bu-tab="profile">Profile</button>
    <button type="button" data-bu-tab="security">Security</button>
    <button type="button" data-bu-tab="billing">Billing</button>
  </div>
  <section data-bu-panel="profile">Change your name and avatar.</section>
  <section data-bu-panel="security">Manage your password and sessions.</section>
  <section data-bu-panel="billing">View invoices and payment methods.</section>
</div>`;

const menu = `<div data-bu-menu>
  <button type="button" class="bu-button" data-variant="secondary" data-bu-menu-trigger>Project actions</button>
  <div data-bu-menu-popup hidden>
    <button type="button" data-bu-menu-item>Rename</button>
    <button type="button" data-bu-menu-item>Duplicate</button>
    <button type="button" data-bu-menu-item>Archive</button>
  </div>
</div>`;

const autocomplete = `<div id="city-picker" class="bu-field demo-width" data-bu-autocomplete>
  <label for="city">Office location</label>
  <input id="city" name="city" class="bu-input" data-bu-autocomplete-input
    placeholder="Search cities" aria-describedby="city-help">
  <small id="city-help">Try Bengaluru, London, or Toronto.</small>
</div>`;
const cities = ['Bengaluru', 'Berlin', 'Delhi', 'Lisbon', 'London', 'Mumbai', 'Singapore', 'Sydney', 'Toronto'];

const dialog = `<button type="button" class="bu-button" data-bu-dialog-open="archive-dialog">Archive project</button>
<dialog id="archive-dialog" class="bu-dialog" aria-labelledby="archive-title" aria-describedby="archive-description" data-bu-dialog-backdrop>
  <div class="bu-dialog__content">
    <h3 id="archive-title">Archive this project?</h3>
    <p id="archive-description">The project will move out of your active workspace. You can restore it later.</p>
    <form method="dialog" class="bu-dialog__actions">
      <button class="bu-button" data-variant="secondary" value="cancel" autofocus>Cancel</button>
      <button class="bu-button" data-variant="danger" value="archive">Archive</button>
    </form>
  </div>
</dialog>`;

const toast = `<div class="bu-cluster">
  <button class="bu-button" type="button" id="toast-success">Show success</button>
  <button class="bu-button" type="button" data-variant="secondary" id="toast-action">Show with undo</button>
</div>`;

const table = '<div id="project-table"></div>';
const projects = [
  ['Atlas', 'Platform', 'Active', 12],
  ['Beacon', 'Design', 'In review', 8],
  ['Canvas', 'Design', 'Active', 16],
  ['Drift', 'Growth', 'Archived', 4],
  ['Ember', 'Platform', 'Active', 20],
  ['Fieldnotes', 'Research', 'In review', 5],
  ['Groove', 'Growth', 'Active', 9],
  ['Harbor', 'Platform', 'Active', 14],
  ['Indigo', 'Design', 'Archived', 3],
  ['Juniper', 'Research', 'Active', 11],
  ['Kite', 'Growth', 'In review', 7],
  ['Lumen', 'Platform', 'Active', 18],
].map(([name, team, status, tasks], index) => ({ id: index + 1, name, team, status, tasks }));

const form = `<form id="settings-form" class="bu-stack demo-width">
  <div class="bu-field">
    <label for="workspace-name">Workspace name</label>
    <input class="bu-input" id="workspace-name" name="workspace" required minlength="3"
      placeholder="Studio North" aria-describedby="workspace-help">
    <small id="workspace-help">Use at least three characters.</small>
  </div>
  <div class="bu-field">
    <label for="workspace-email">Contact email</label>
    <input class="bu-input" id="workspace-email" name="email" type="email" required
      placeholder="you@example.com" autocomplete="email">
  </div>
  <label class="bu-switch"><input type="checkbox" role="switch" name="updates"> Email me workspace updates</label>
  <div><button class="bu-button" type="submit">Save settings</button></div>
</form>`;

const foundations = [
  {
    id: 'installation', title: 'Installation', description: 'Load the stylesheet, then import the JavaScript for any interactive components you use.',
    markup: `<p>For a static site, copy the <code>budui/</code> directory into your project.</p>
<p>For a project with a bundler, run <code>npm pack</code> in this repository and install the generated tarball with <code>npm install path/to/budui-components-2.0.0.tgz</code>.</p>`,
    snippets: [
      { label: 'HTML setup', code: `<link rel="stylesheet" href="./budui/budui.css">
<script type="module">
  import { enhanceTabs } from "./budui/index.js";
  document.querySelectorAll("[data-bu-tabs]").forEach(enhanceTabs);
</script>` },
      { label: 'Bundler setup', code: `import "budui-components/styles.css";
import { enhanceTabs } from "budui-components";

document.querySelectorAll("[data-bu-tabs]").forEach(enhanceTabs);` },
    ],
  },
  {
    id: 'theming', title: 'Theming', description: 'Use light, dark, or system colors. Override semantic tokens on a container to theme part of a page.',
    markup: `<div class="bu-grid" style="--bu-grid-min: 9rem">
  <div class="bu-card swatch" style="--swatch: var(--bu-accent)">Accent</div>
  <div class="bu-card swatch" style="--swatch: var(--bu-soft)">Soft surface</div>
  <div class="bu-card swatch" style="--swatch: var(--bu-success-bg)">Success surface</div>
</div>`,
    snippets: [
      { label: 'CSS token overrides', code: `/* Set these after loading BudUI */
.my-product {
  --bu-accent: #175b47;
  --bu-accent-hover: #104332;
  --bu-on-accent: #fff;
  --bu-focus: #175b47;
  --bu-radius: .4rem;
}` },
      { label: 'HTML theme attribute', code: `<!-- Theme a subtree, or set the attribute on html -->
<section class="my-product" data-bu-theme="light">
  <button class="bu-button" type="button">Save</button>
</section>` },
    ],
  },
];

const components = [
  {
    id: 'buttons', title: 'Buttons', icon: '↵', description: 'Action styles for primary, secondary, and destructive controls.',
    markup: `<div class="bu-cluster">
  <button class="bu-button" type="button">Save changes</button>
  <button class="bu-button" type="button" data-variant="secondary">Cancel</button>
  <button class="bu-button" type="button" data-variant="danger">Delete</button>
  <button class="bu-button" type="button" disabled>Unavailable</button>
</div>`,
  },
  {
    id: 'fields', title: 'Form fields', icon: 'Aa', description: 'Labeled inputs, native validation, and checkbox-backed switches.',
    markup: form,
    code: moduleExample(form, 'ToastManager', `const toasts = new ToastManager();
document.querySelector("#settings-form").addEventListener("submit", event => {
  event.preventDefault();
  toasts.show({ title: "Settings saved", variant: "success" });
});`),
    mount(root, toasts) {
      root.querySelector('form').addEventListener('submit', (event) => {
        event.preventDefault();
        toasts.show({ title: 'Form validated', description: 'Your entries passed validation in this demo.', variant: 'success' });
      });
    },
  },
  {
    id: 'tabs', title: 'Tabs', icon: '▤', description: 'Organize related content with arrow-key navigation and optional manual activation.',
    markup: tabs,
    code: moduleExample(tabs, 'enhanceTabs', 'enhanceTabs(document.querySelector("[data-bu-tabs]"));'),
    mount(root) { enhanceTabs(root.querySelector('[data-bu-tabs]')); },
  },
  {
    id: 'menus', title: 'Action menus', icon: '···', description: 'Compact action lists with keyboard navigation and focus restoration.',
    markup: menu,
    code: moduleExample(menu, 'enhanceMenu', 'enhanceMenu(document.querySelector("[data-bu-menu]"));'),
    mount(root, toasts) {
      enhanceMenu(root.querySelector('[data-bu-menu]'));
      root.querySelectorAll('[data-bu-menu-item]').forEach((item) => item.addEventListener('click', () => {
        toasts.show({ title: `${item.textContent} selected` });
      }));
    },
  },
  {
    id: 'autocomplete', title: 'Autocomplete', icon: '⌕', description: 'Filter a list as you type and select a suggestion with the keyboard.',
    markup: autocomplete,
    code: moduleExample(autocomplete, 'enhanceAutocomplete', `enhanceAutocomplete(document.querySelector("#city-picker"), {
  items: ${JSON.stringify(cities)},
});`),
    mount(root) { enhanceAutocomplete(root.querySelector('[data-bu-autocomplete]'), { items: cities }); },
  },
  {
    id: 'dialogs', title: 'Dialogs', icon: '□', description: 'Modal confirmations with native focus containment and Escape dismissal.',
    markup: dialog,
    code: moduleExample(dialog, 'initDialogs', 'initDialogs();'),
    mount(root, toasts) {
      const modal = root.querySelector('dialog');
      modal.addEventListener('close', () => {
        if (modal.returnValue === 'archive') toasts.show({ title: 'Project archived', variant: 'success' });
      });
    },
  },
  {
    id: 'toasts', title: 'Toasts', icon: '◉', description: 'Queued feedback with live announcements, dismissal, and optional actions.',
    markup: toast,
    code: moduleExample(toast, 'ToastManager', `const toasts = new ToastManager({ maxVisible: 3 });
document.querySelector("#toast-success").addEventListener("click", () =>
  toasts.show({ title: "Settings saved", variant: "success" }));
document.querySelector("#toast-action").addEventListener("click", () =>
  toasts.show({ title: "Project archived", duration: 0, action: {
    label: "Undo",
    onSelect: () => toasts.show({ title: "Project restored", variant: "success" }),
  } }));`),
    mount(root, toasts) {
      root.querySelector('#toast-success').addEventListener('click', () => {
        toasts.show({ title: 'Settings saved', description: 'Your workspace is up to date.', variant: 'success' });
      });
      root.querySelector('#toast-action').addEventListener('click', () => {
        toasts.show({ title: 'Project archived', duration: 0, action: {
          label: 'Undo', onSelect: () => toasts.show({ title: 'Project restored', variant: 'success' }),
        } });
      });
    },
  },
  {
    id: 'data-table', title: 'Data table', icon: '▦', description: 'Search, sort, paginate, and select rows across pages.',
    markup: table,
    code: moduleExample(table, 'DataTable', `new DataTable(document.querySelector("#project-table"), {
  label: "Projects",
  rows: [
    { id: 1, name: "Atlas", team: "Platform", tasks: 12 },
    { id: 2, name: "Beacon", team: "Design", tasks: 8 },
  ],
  columns: [
    { key: "name", label: "Project", sortable: true },
    { key: "team", label: "Team", sortable: true },
    { key: "tasks", label: "Tasks", sortable: true },
  ],
  selectable: true,
  rowLabel: row => row.name,
});`),
    mount(root) {
      new DataTable(root.querySelector('#project-table'), {
        label: 'Projects',
        rows: projects,
        columns: [
          { key: 'name', label: 'Project', sortable: true },
          { key: 'team', label: 'Team', sortable: true },
          {
            key: 'status', label: 'Status', sortable: true, render(value) {
              const badge = document.createElement('span');
              badge.className = 'bu-badge';
              badge.dataset.tone = { Active: 'success', 'In review': 'warning', Archived: 'neutral' }[value];
              badge.textContent = value;
              return badge;
            },
          },
          { key: 'tasks', label: 'Tasks', sortable: true },
        ],
        pageSize: 5,
        pageSizes: [5, 10, 25],
        selectable: true,
        rowLabel: row => row.name,
      });
    },
  },
  {
    id: 'feedback', title: 'Badges and alerts', icon: '!', description: 'Convey status inline or add a prominent message to a page.',
    markup: `<div class="bu-cluster">
  <span class="bu-badge" data-tone="success">Published</span>
  <span class="bu-badge" data-tone="warning">Needs review</span>
  <span class="bu-badge" data-tone="danger">Failed</span>
</div>
<div class="bu-alert" data-tone="warning"><strong>Review requested.</strong> Update the project details before publishing.</div>`,
  },
  {
    id: 'layout', title: 'Cards and layout', icon: '▧', description: 'Compose responsive layouts with grid, stack, avatar, and disclosure styles.',
    markup: `<div class="bu-grid">
  <div class="bu-card bu-stack">
    <div class="bu-cluster"><span class="bu-avatar" aria-hidden="true">AP</span><strong>Alex Patel</strong></div>
    <details class="bu-disclosure"><summary>Project details</summary><p>Maintains the design system and documentation.</p></details>
  </div>
  <div class="bu-card bu-stack">
    <div class="bu-cluster"><span class="bu-avatar" aria-hidden="true">JL</span><strong>Jordan Lee</strong></div>
    <details class="bu-disclosure"><summary>Project details</summary><p>Maintains the testing and release workflows.</p></details>
  </div>
</div>`,
  },
];

export const groups = [
  { title: 'Getting started', entries: [
    { id: 'overview', title: 'Overview', description: 'BudUI component library' },
    ...foundations,
  ] },
  { title: 'Components', entries: components },
  { title: 'Previous version', entries: [
    { id: 'legacy', title: 'Legacy examples', description: 'Original CSS components and demos', href: './Components/Avatar/avatar.html' },
  ] },
];
