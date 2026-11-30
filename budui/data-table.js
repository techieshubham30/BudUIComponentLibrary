const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function normalizeSearch(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}

function validPageSize(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function defaultCompare(left, right) {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  if (left instanceof Date && right instanceof Date) return left.getTime() - right.getTime();
  return collator.compare(String(left), String(right));
}

function hasSortableValue(value) {
  return value != null && !Number.isNaN(value);
}

export class DataTable {
  #document;
  #root;
  #controller;
  #columns;
  #rowKey;
  #rowLabel;
  #entries = [];
  #selectable;
  #selected = new Set();
  #page = 0;
  #pageSize;
  #pageSizes;
  #filter = '';
  #sort = null;
  #visible = [];
  #pageCount = 1;
  #rowsOnPage = new Map();
  #sortHeaders = new Map();
  #search;
  #body;
  #count;
  #previous;
  #next;
  #pageLabel;
  #sizeControl;
  #selectPage;
  #selectionStatus;
  #clear;

  constructor(element, {
    rows = [], columns, rowKey = 'id', rowLabel, pageSize = 5,
    pageSizes = [5, 10, 25], selectable = false, label = 'Data table',
  } = {}) {
    if (element?.nodeType !== 1) throw new TypeError('DataTable requires a mount element.');
    if (!Array.isArray(columns) || !columns.length || columns.some(column => !column?.key || !column.label)) {
      throw new TypeError('DataTable requires at least one column with a key and label.');
    }
    if (new Set(columns.map(column => column.key)).size !== columns.length) {
      throw new TypeError('DataTable column keys must be unique.');
    }
    if (!validPageSize(pageSize) || !Array.isArray(pageSizes) || !pageSizes.every(validPageSize)) {
      throw new TypeError('DataTable page sizes must be positive integers.');
    }
    if (typeof rowKey !== 'string' && typeof rowKey !== 'function') {
      throw new TypeError('DataTable rowKey must be a property name or a function.');
    }

    this.#document = element.ownerDocument;
    this.#controller = new this.#document.defaultView.AbortController();
    this.#columns = columns.map(column => ({ ...column }));
    this.#rowKey = typeof rowKey === 'function' ? rowKey : row => row[rowKey];
    this.#rowLabel = rowLabel ?? (row => row[this.#columns[0].key]);
    this.#selectable = Boolean(selectable);
    this.#pageSize = pageSize;
    this.#pageSizes = [...new Set([pageSize, ...pageSizes])].sort((left, right) => left - right);
    this.#entries = this.#createEntries(rows);

    this.#root = this.#create('div', 'bu-data-table');
    this.#build(label);
    this.#update();
    element.append(this.#root);
  }

  get selectedRows() {
    return this.#entries.filter(entry => this.#selected.has(entry.key)).map(entry => entry.row);
  }

  get selectedKeys() {
    return this.#entries.filter(entry => this.#selected.has(entry.key)).map(entry => entry.key);
  }

  setRows(rows) {
    this.#entries = this.#createEntries(rows);
    const keys = new Set(this.#entries.map(entry => entry.key));
    const retained = new Set([...this.#selected].filter(key => keys.has(key)));
    const selectionChanged = retained.size !== this.#selected.size;
    this.#selected = retained;
    this.#update();
    if (selectionChanged) this.#emitSelection();
  }

  setFilter(query) {
    this.#search.value = String(query ?? '');
    this.#filter = normalizeSearch(this.#search.value).trim();
    this.#page = 0;
    this.#update();
  }

  sortBy(key, direction = 'ascending') {
    const column = this.#columns.find(candidate => candidate.key === key && candidate.sortable !== false);
    if (!column || !['ascending', 'descending'].includes(direction)) {
      throw new TypeError('DataTable requires a sortable column and a valid sort direction.');
    }
    this.#sort = { column, direction };
    this.#page = 0;
    this.#update();
  }

  setPageSize(size) {
    if (!this.#pageSizes.includes(size)) throw new RangeError('DataTable page size must be one of the configured sizes.');
    this.#page = Math.floor(this.#page * this.#pageSize / size);
    this.#pageSize = size;
    this.#sizeControl.value = String(size);
    this.#update();
  }

  clearSelection() {
    if (!this.#selected.size) return;
    this.#selected.clear();
    if (this.#document.activeElement === this.#clear) this.#search.focus();
    this.#updateSelection();
    this.#emitSelection();
  }

  destroy() {
    this.#controller.abort();
    this.#root.remove();
  }

  #createEntries(rows) {
    if (!Array.isArray(rows) || rows.some(row => row === null || typeof row !== 'object')) {
      throw new TypeError('DataTable rows must be an array of objects.');
    }
    const keys = new Set();
    const searchable = this.#columns.filter(column => column.searchable !== false);
    return rows.map((row, index) => {
      const key = this.#selectable ? this.#rowKey(row) : index;
      if (typeof key !== 'string' && (typeof key !== 'number' || !Number.isFinite(key))) {
        throw new TypeError('Selectable DataTable rows require a string or finite number key.');
      }
      if (keys.has(key)) throw new TypeError(`Duplicate DataTable row key: ${key}`);
      keys.add(key);
      const searchText = searchable.map(column => normalizeSearch(row[column.key])).join(' ');
      return { row, key, searchText };
    });
  }

  #create(tag, className, label) {
    const element = this.#document.createElement(tag);
    if (className) element.className = className;
    if (label !== undefined) element.textContent = label;
    return element;
  }

  #listen(element, event, callback) {
    element.addEventListener(event, callback, { signal: this.#controller.signal });
  }

  #build(label) {
    const toolbar = this.#create('div', 'bu-data-table-toolbar');
    const search = this.#create('label', 'bu-data-table-search');
    search.append(this.#create('span', 'bu-data-table-sr', `Filter ${label}`));
    this.#search = this.#create('input');
    this.#search.type = 'search';
    this.#search.placeholder = 'Filter rows…';
    this.#listen(this.#search, 'input', () => this.setFilter(this.#search.value));
    this.#listen(this.#search, 'keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
    });
    search.append(this.#search);
    toolbar.append(search);

    if (this.#selectable) {
      const selection = this.#create('div', 'bu-data-table-selection');
      this.#selectionStatus = this.#create('span');
      this.#selectionStatus.setAttribute('role', 'status');
      this.#clear = this.#create('button', 'bu-data-table-button', 'Clear selection');
      this.#clear.type = 'button';
      this.#listen(this.#clear, 'click', () => this.clearSelection());
      selection.append(this.#selectionStatus, this.#clear);
      toolbar.append(selection);
    }

    const viewport = this.#create('div', 'bu-data-table-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', `${label} rows`);
    const table = this.#create('table');
    table.append(this.#create('caption', 'bu-data-table-sr', label));
    table.createTHead().append(this.#buildHeader());
    this.#body = table.createTBody();
    if (this.#selectable) this.#listen(this.#body, 'change', event => this.#changeRowSelection(event));
    viewport.append(table);

    const footer = this.#create('div', 'bu-data-table-footer');
    this.#count = this.#create('span', 'bu-data-table-count');
    this.#count.setAttribute('role', 'status');
    const controls = this.#create('div', 'bu-data-table-controls');
    const size = this.#create('label', 'bu-data-table-size', 'Rows per page');
    this.#sizeControl = this.#create('select');
    this.#pageSizes.forEach(value => {
      const option = this.#create('option', null, String(value));
      option.value = String(value);
      this.#sizeControl.append(option);
    });
    this.#sizeControl.value = String(this.#pageSize);
    this.#listen(this.#sizeControl, 'change', () => this.setPageSize(Number(this.#sizeControl.value)));
    size.append(this.#sizeControl);
    this.#pageLabel = this.#create('span', 'bu-data-table-page');
    this.#previous = this.#pageButton('Previous', -1);
    this.#next = this.#pageButton('Next', 1);
    controls.append(size, this.#pageLabel, this.#previous, this.#next);
    footer.append(this.#count, controls);
    this.#root.append(toolbar, viewport, footer);
  }

  #buildHeader() {
    const header = this.#create('tr');
    if (this.#selectable) {
      const cell = this.#create('th', 'bu-data-table-check');
      cell.scope = 'col';
      this.#selectPage = this.#checkbox('Select all rows on this page');
      this.#listen(this.#selectPage, 'change', () => {
        for (const { key } of this.#visible) {
          if (this.#selectPage.checked) this.#selected.add(key);
          else this.#selected.delete(key);
        }
        this.#updateSelection();
        this.#emitSelection();
      });
      cell.append(this.#selectPage);
      header.append(cell);
    }

    for (const column of this.#columns) {
      const cell = this.#create('th');
      cell.scope = 'col';
      if (column.sortable === false) {
        cell.textContent = column.label;
      } else {
        const button = this.#create('button', 'bu-data-table-sort', column.label);
        button.type = 'button';
        const indicator = this.#create('span', 'bu-data-table-sort-icon', '↕');
        indicator.setAttribute('aria-hidden', 'true');
        button.append(indicator);
        this.#listen(button, 'click', () => {
          const ascending = this.#sort?.column === column && this.#sort.direction === 'ascending';
          this.sortBy(column.key, ascending ? 'descending' : 'ascending');
        });
        cell.append(button);
        this.#sortHeaders.set(column.key, { cell, indicator });
      }
      header.append(cell);
    }
    return header;
  }

  #pageButton(label, offset) {
    const button = this.#create('button', 'bu-data-table-button', label);
    button.type = 'button';
    this.#listen(button, 'click', () => {
      const nextPage = this.#page + offset;
      if (nextPage < 0 || nextPage >= this.#pageCount) return;
      this.#page = nextPage;
      this.#update();
    });
    return button;
  }

  #checkbox(label) {
    const checkbox = this.#create('input');
    checkbox.type = 'checkbox';
    checkbox.setAttribute('aria-label', label);
    return checkbox;
  }

  #changeRowSelection(event) {
    const checkbox = event.target;
    if (!this.#rowsOnPage.has(checkbox)) return;
    const { key } = this.#rowsOnPage.get(checkbox);
    if (checkbox.checked) this.#selected.add(key);
    else this.#selected.delete(key);
    this.#updateSelection();
    this.#emitSelection();
  }

  #emitSelection() {
    this.#root.dispatchEvent(new this.#document.defaultView.CustomEvent('bu:selection-change', {
      bubbles: true,
      detail: { rows: this.selectedRows, keys: this.selectedKeys },
    }));
  }

  #updateSelection() {
    if (!this.#selectable) return;
    let selectedOnPage = 0;
    for (const [checkbox, { key, rowElement }] of this.#rowsOnPage) {
      checkbox.checked = this.#selected.has(key);
      rowElement.classList.toggle('bu-data-table-row-selected', checkbox.checked);
      if (checkbox.checked) selectedOnPage += 1;
    }
    this.#selectPage.disabled = !this.#visible.length;
    this.#selectPage.checked = selectedOnPage > 0 && selectedOnPage === this.#visible.length;
    this.#selectPage.indeterminate = selectedOnPage > 0 && !this.#selectPage.checked;
    this.#selectionStatus.textContent = `${this.#selected.size} selected`;
    this.#clear.hidden = this.#selected.size === 0;
  }

  #renderRow({ key, row }) {
    const element = this.#create('tr');
    if (this.#selectable) {
      const cell = this.#create('td', 'bu-data-table-check');
      const checkbox = this.#checkbox(`Select ${this.#rowLabel(row) ?? key}`);
      this.#rowsOnPage.set(checkbox, { key, rowElement: element });
      cell.append(checkbox);
      element.append(cell);
    }

    for (const column of this.#columns) {
      const cell = this.#create('td');
      const value = row[column.key];
      const content = column.render ? column.render(value, row) : value;
      if (content instanceof this.#document.defaultView.Node) cell.append(content);
      else cell.textContent = String(content ?? '');
      element.append(cell);
    }
    return element;
  }

  #update() {
    const terms = this.#filter.split(/\s+/).filter(Boolean);
    const matching = this.#entries.filter(entry => terms.every(term => entry.searchText.includes(term)));
    if (this.#sort) {
      const { column, direction } = this.#sort;
      const compare = column.compare ?? defaultCompare;
      const order = direction === 'ascending' ? 1 : -1;
      matching.sort((left, right) => {
        const leftValue = left.row[column.key];
        const rightValue = right.row[column.key];
        if (!hasSortableValue(leftValue) || !hasSortableValue(rightValue)) {
          return Number(hasSortableValue(rightValue)) - Number(hasSortableValue(leftValue));
        }
        return order * compare(leftValue, rightValue, left.row, right.row);
      });
    }

    this.#pageCount = Math.max(1, Math.ceil(matching.length / this.#pageSize));
    this.#page = Math.min(this.#page, this.#pageCount - 1);
    const start = this.#page * this.#pageSize;
    this.#visible = matching.slice(start, start + this.#pageSize);
    this.#rowsOnPage.clear();
    if (this.#visible.length) {
      const fragment = this.#document.createDocumentFragment();
      for (const entry of this.#visible) fragment.append(this.#renderRow(entry));
      this.#body.replaceChildren(fragment);
    } else {
      const row = this.#create('tr');
      const cell = this.#create('td', 'bu-data-table-empty', this.#filter ? 'No rows match your filter.' : 'No rows to display.');
      cell.colSpan = this.#columns.length + Number(this.#selectable);
      row.append(cell);
      this.#body.replaceChildren(row);
    }

    for (const [key, { cell, indicator }] of this.#sortHeaders) {
      if (this.#sort?.column.key === key) {
        cell.setAttribute('aria-sort', this.#sort.direction);
        indicator.textContent = this.#sort.direction === 'ascending' ? '↑' : '↓';
      } else {
        cell.removeAttribute('aria-sort');
        indicator.textContent = '↕';
      }
    }

    this.#count.textContent = matching.length
      ? `${start + 1}–${start + this.#visible.length} of ${matching.length} ${matching.length === 1 ? 'row' : 'rows'}`
      : '0 rows';
    this.#pageLabel.textContent = `Page ${this.#page + 1} of ${this.#pageCount}`;
    this.#previous.setAttribute('aria-disabled', String(this.#page === 0));
    this.#next.setAttribute('aria-disabled', String(this.#page === this.#pageCount - 1));
    this.#updateSelection();
  }
}
