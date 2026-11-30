# BudUI

BudUI is a framework-agnostic component library for HTML, CSS, and JavaScript. It provides themeable styles, composable layout utilities, and interactive components with keyboard and focus handling. The runtime has no external dependencies.

## Run the documentation

Requires Python 3. From the repository root:

```sh
npm run dev
```

Open [localhost:8000](http://localhost:8000) for interactive examples and copyable source. Use **Ctrl+K** or **⌘K** to search the docs. The original examples remain available under **Previous version**.

## Install in a project

For a browser-only project, copy the `budui/` directory into your site and load the stylesheet and any JavaScript you use:

```html
<link rel="stylesheet" href="./budui/budui.css">
<script type="module">
  import { enhanceTabs } from './budui/index.js';

  document.querySelectorAll('[data-bu-tabs]').forEach(enhanceTabs);
</script>
```

For a project with a bundler, create an npm tarball from this checkout and install it in your app:

```sh
npm pack
# From your application directory
npm install /path/to/BudUIComponentLibrary/budui-components-2.0.0.tgz
```

```js
import 'budui-components/styles.css';
import { DataTable, ToastManager } from 'budui-components';
```

The package includes TypeScript declarations. Interactive components are initialized on DOM nodes after rendering. When removing a component in a client-side app, call its controller's `destroy()` method or the cleanup function returned by `initDialogs()`.

## Components

| Component | Features |
| --- | --- |
| Buttons and form fields | Button variants and sizes, labeled fields, validation styles, and checkbox-backed switches |
| Feedback | Badges, alerts, and a toast queue with live announcements, pause-on-interaction, and optional actions |
| Layout | Responsive grids, stacks, clusters, cards, avatars, and native disclosures |
| Tabs | Automatic or manual activation, horizontal and vertical layouts, and roving keyboard focus |
| Action menu | Arrow-key navigation, typeahead, Escape dismissal, and focus restoration |
| Autocomplete | Accent-insensitive suggestions, keyboard selection, and optional hidden form values |
| Dialog | Native modal behavior, initial and restored focus, form results, and optional backdrop dismissal |
| Data table | Column sorting, text filtering, pagination, custom cell renderers, and selection across pages |

### Interactive API

- `enhanceTabs(root)` connects matching `data-bu-tab` and `data-bu-panel` keys. Use `select(key)` to change the active tab. The root emits `bu:tab-change` with the active and previous keys.
- `enhanceMenu(root)` connects a trigger to a menu of actions. Use `open()` and `close()` to control it programmatically.
- `enhanceAutocomplete(root, options)` accepts strings or `{ label, value }` pairs and emits `bu:autocomplete-select` on selection. Use `setItems(items)` to replace suggestions. To submit a stored ID, pass a named hidden input as `valueInput` and omit the `name` from the visible input.
- `initDialogs(root)` connects `data-bu-dialog-open` triggers to native dialogs by ID. You can also call `openDialog(dialog, trigger)` and `closeDialog(dialog, value)`.
- `new ToastManager(options)` creates a queue. Call `show({ title, description, variant, action })` for feedback. An action accepts a label and an `onSelect` callback. Action toasts stay visible until dismissed by default.
- `new DataTable(element, options)` creates a client-side table. Use `setRows(rows)`, `setFilter(query)`, `sortBy(key, direction)`, and `setPageSize(size)` to update it. Selectable rows need unique keys. The header checkbox applies to the current page. Read `selectedRows` or listen for `bu:selection-change` with `{ rows, keys }`.

### Themes

BudUI follows the browser's color preference by default. Set `data-bu-theme="light"`, `"dark"`, or `"system"` on the document or a component container. Use `getTheme(element)` and `setTheme(theme, element)` for controls that edit that attribute. Your application can persist the user's preference.

Override the semantic CSS tokens on a container to apply your brand. When changing the accent color, set its matching foreground and focus colors as well.

```css
.product-theme {
  --bu-accent: #175b47;
  --bu-accent-hover: #104332;
  --bu-on-accent: #fff;
  --bu-focus: #175b47;
  --bu-radius: .4rem;
}
```

### Existing projects

The previous version's `css/budui.css` and `Components/` files still work with their original class names. BudUI 2 uses the new `budui/budui.css` entry point and namespaced `bu-` classes and `data-bu-*` attributes. Migrate by replacing an old component's markup with the corresponding example from the docs.

## Verify changes

```sh
npm ci
npx playwright install chromium
npm test
npm pack --dry-run
```

The browser tests start a local Python server. Set `BUDUI_CHROME_PATH` to use an installed Chrome binary or `BUDUI_TEST_URL` to test an already running instance. BudUI targets modern browsers with native dialogs, ES modules, CSS cascade layers, and `light-dark()`.

Created by [Shubham Singh](https://github.com/techieshubham30).
