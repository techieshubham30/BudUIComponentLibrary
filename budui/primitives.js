const tabControllers = new WeakMap();
const menuControllers = new WeakMap();
const autocompleteControllers = new WeakMap();
let nextId = 0;

function ensureId(element, prefix) {
  if (element.id) return element.id;

  const document = element.ownerDocument;
  let id;
  do {
    nextId += 1;
    id = `bu-${prefix}-${nextId}`;
  } while (document.getElementById(id) || element.getRootNode().getElementById?.(id));

  element.id = id;
  return id;
}

function scopedElements(root, ownerSelector, selector) {
  return [...root.querySelectorAll(selector)].filter(element => element.closest(ownerSelector) === root);
}

function restoreAttributes(element, ...names) {
  const originalValues = names.map(name => [name, element.getAttribute(name)]);
  return () => {
    for (const [name, value] of originalValues) {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    }
  };
}

function dispatch(root, type, detail) {
  const CustomEvent = root.ownerDocument.defaultView.CustomEvent;
  root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
}

function wrap(index, count) {
  return (index + count) % count;
}

function abortController(element) {
  return new element.ownerDocument.defaultView.AbortController();
}

/**
 * Enhance a tab list and its panels. Tab and panel keys must match.
 * Returns a controller with select(key) and destroy().
 */
export function enhanceTabs(root) {
  if (tabControllers.has(root)) return tabControllers.get(root);

  const scope = '[data-bu-tabs]';
  const [list] = scopedElements(root, scope, '[data-bu-tablist]');
  const tabs = scopedElements(root, scope, '[data-bu-tab]').filter(tab => list?.contains(tab));
  const panels = scopedElements(root, scope, '[data-bu-panel]');
  const panelByKey = new Map(panels.map(panel => [panel.dataset.buPanel, panel]));
  const keys = new Set(tabs.map(tab => tab.dataset.buTab));

  if (!tabs.length || tabs.length !== panels.length || keys.size !== tabs.length
    || panelByKey.size !== panels.length || tabs.some(tab => !panelByKey.has(tab.dataset.buTab))) {
    throw new TypeError('BudUI tabs require a tab list and unique matching tab and panel keys.');
  }

  const available = () => tabs.filter(tab => !tab.disabled && tab.getAttribute('aria-disabled') !== 'true');
  const startingTabs = available();
  let selected = startingTabs.find(tab => tab.getAttribute('aria-selected') === 'true') ?? startingTabs[0];
  const vertical = root.dataset.buOrientation === 'vertical';
  const automatic = root.dataset.buActivation !== 'manual';
  const restore = [restoreAttributes(list, 'role', 'aria-orientation')];
  const listeners = abortController(root);
  const options = { signal: listeners.signal };

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');

  for (const tab of tabs) {
    const panel = panelByKey.get(tab.dataset.buTab);
    restore.push(
      restoreAttributes(tab, 'id', 'role', 'aria-controls', 'aria-selected', 'tabindex', 'type'),
      restoreAttributes(panel, 'id', 'role', 'aria-labelledby', 'tabindex', 'hidden')
    );
    tab.setAttribute('role', 'tab');
    if (tab.tagName === 'BUTTON' && !tab.hasAttribute('type')) tab.type = 'button';
    tab.setAttribute('aria-controls', ensureId(panel, 'panel'));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', ensureId(tab, 'tab'));
    if (!panel.hasAttribute('tabindex')) panel.tabIndex = 0;
  }

  function setTabStop(tabStop) {
    for (const tab of tabs) tab.tabIndex = tab === tabStop ? 0 : -1;
  }

  function render() {
    setTabStop(selected);
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      panelByKey.get(tab.dataset.buTab).hidden = !active;
    }
  }

  function select(key) {
    const tab = available().find(option => option.dataset.buTab === key);
    if (!tab) return false;
    if (tab === selected) return true;

    const previous = selected?.dataset.buTab;
    selected = tab;
    render();
    dispatch(root, 'bu:tab-change', { key, previous });
    return true;
  }

  function tabFrom(event) {
    const tab = event.target.closest?.('[data-bu-tab]');
    return tabs.includes(tab) ? tab : null;
  }

  list.addEventListener('click', event => {
    const tab = tabFrom(event);
    if (tab) select(tab.dataset.buTab);
  }, options);

  list.addEventListener('focusin', event => {
    const tab = tabFrom(event);
    if (!tab || !available().includes(tab)) return;

    setTabStop(tab);
    if (automatic) select(tab.dataset.buTab);
  }, options);

  list.addEventListener('focusout', event => {
    if (!list.contains(event.relatedTarget)) setTabStop(selected);
  }, options);

  list.addEventListener('keydown', event => {
    const tab = tabFrom(event);
    if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;

    const enabled = available();
    if (!enabled.length) return;

    const rtl = !vertical && root.ownerDocument.defaultView.getComputedStyle(list).direction === 'rtl';
    const nextKey = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const previousKey = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const index = enabled.indexOf(tab);
    let target;

    if (event.key === nextKey) target = enabled[wrap(index + 1, enabled.length)];
    else if (event.key === previousKey) target = enabled[wrap(index - 1, enabled.length)];
    else if (event.key === 'Home') target = enabled[0];
    else if (event.key === 'End') target = enabled[enabled.length - 1];
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(tab.dataset.buTab);
      return;
    }

    if (target) {
      event.preventDefault();
      setTabStop(target);
      target.focus();
    }
  }, options);

  const controller = {
    select,
    destroy() {
      listeners.abort();
      restore.forEach(restoreOriginal => restoreOriginal());
      tabControllers.delete(root);
    }
  };
  render();
  tabControllers.set(root, controller);
  return controller;
}

/**
 * Enhance a menu button with a single popup containing buttons or links.
 * Returns a controller with open(), close() and destroy().
 */
export function enhanceMenu(root) {
  if (menuControllers.has(root)) return menuControllers.get(root);

  const scope = '[data-bu-menu]';
  const [trigger] = scopedElements(root, scope, '[data-bu-menu-trigger]');
  const [popup] = scopedElements(root, scope, '[data-bu-menu-popup]');
  const items = scopedElements(root, scope, '[data-bu-menu-item]').filter(item => popup?.contains(item));
  if (!trigger || !items.length) {
    throw new TypeError('A BudUI menu requires a trigger and a popup with menu items.');
  }

  const document = root.ownerDocument;
  const restore = [
    restoreAttributes(trigger, 'id', 'type', 'aria-haspopup', 'aria-controls', 'aria-expanded'),
    restoreAttributes(popup, 'id', 'role', 'aria-labelledby', 'hidden')
  ];
  const listeners = abortController(root);
  const options = { signal: listeners.signal };
  let expanded = false;
  let typeahead = '';
  let lastKeyTime = 0;

  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-controls', ensureId(popup, 'menu'));
  if (trigger.tagName === 'BUTTON' && !trigger.hasAttribute('type')) trigger.type = 'button';
  popup.setAttribute('role', 'menu');
  popup.setAttribute('aria-labelledby', ensureId(trigger, 'menu-trigger'));

  for (const item of items) {
    restore.push(restoreAttributes(item, 'role', 'tabindex', 'type'));
    item.setAttribute('role', 'menuitem');
    item.tabIndex = -1;
    if (item.tagName === 'BUTTON' && !item.hasAttribute('type')) item.type = 'button';
  }

  function render() {
    popup.hidden = !expanded;
    trigger.setAttribute('aria-expanded', String(expanded));
  }

  function focusableItems() {
    return items.filter(item => !item.matches(':disabled') && !item.closest('[hidden]'));
  }

  function hasPopupFocus() {
    return popup.contains(root.getRootNode().activeElement);
  }

  function close(restoreFocus = false) {
    if (!expanded) return;
    expanded = false;
    typeahead = '';
    if (restoreFocus) trigger.focus();
    render();
  }

  function open(focusLast = false) {
    if (trigger.disabled || trigger.getAttribute('aria-disabled') === 'true') return;
    expanded = true;
    render();
    const enabled = focusableItems();
    const target = enabled[focusLast ? enabled.length - 1 : 0];
    if (target) target.focus();
    else close();
  }

  trigger.addEventListener('click', () => {
    if (expanded) close(true);
    else open();
  }, options);

  trigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open(event.key === 'ArrowUp');
    }
  }, options);

  popup.addEventListener('click', event => {
    const item = event.target.closest?.('[data-bu-menu-item]');
    if (!items.includes(item)) return;

    if (item.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { ...options, capture: true });

  popup.addEventListener('click', event => {
    if (items.includes(event.target.closest?.('[data-bu-menu-item]'))) {
      close(hasPopupFocus());
    }
  }, options);

  popup.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }

    const enabled = focusableItems();
    if (!enabled.length) return;

    const current = event.target.closest?.('[data-bu-menu-item]');
    const index = enabled.indexOf(current);
    let target;

    if (event.key === 'ArrowDown') target = enabled[wrap(index + 1, enabled.length)];
    else if (event.key === 'ArrowUp') target = enabled[wrap(index - 1, enabled.length)];
    else if (event.key === 'Home') target = enabled[0];
    else if (event.key === 'End') target = enabled[enabled.length - 1];
    else if (event.key === ' ' && current?.tagName === 'A') {
      event.preventDefault();
      current.click();
      return;
    } else if (event.key.length === 1 && event.key !== ' ' && !event.altKey
      && !event.ctrlKey && !event.metaKey && !event.isComposing) {
      const character = normalizeSearch(event.key);
      const now = Date.now();
      typeahead = now - lastKeyTime > 500 || typeahead === character ? character : typeahead + character;
      lastKeyTime = now;
      const searchOrder = typeahead.length === 1
        ? [...enabled.slice(index + 1), ...enabled.slice(0, index + 1)]
        : enabled;
      target = searchOrder.find(item => {
        const name = item.getAttribute('aria-label') || item.textContent.trim();
        return normalizeSearch(name).startsWith(typeahead);
      });
    }

    if (target) {
      event.preventDefault();
      target.focus();
    }
  }, options);

  root.addEventListener('focusout', event => {
    if (expanded && !root.contains(event.relatedTarget)) close();
  }, options);

  document.addEventListener('pointerdown', event => {
    if (expanded && !event.composedPath().includes(root)) close();
  }, options);

  const controller = {
    open: () => open(),
    close: () => close(hasPopupFocus()),
    destroy() {
      close(hasPopupFocus());
      listeners.abort();
      restore.forEach(restoreOriginal => restoreOriginal());
      menuControllers.delete(root);
    }
  };
  render();
  menuControllers.set(root, controller);
  return controller;
}

function normalizeSearch(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}

function normalizeItems(items) {
  return items.map(item => {
    const entry = typeof item === 'string' ? { label: item, value: item } : item;
    if (!entry || typeof entry.label !== 'string' || entry.value == null) {
      throw new TypeError('Autocomplete items must be strings or objects with label and value.');
    }
    return { label: entry.label, value: String(entry.value), search: normalizeSearch(entry.label) };
  });
}

/**
 * Add selectable suggestions to a text input. Without a separate hidden
 * valueInput, the editable input's text remains the submitted form value.
 * Returns a controller with setItems(items) and destroy().
 */
export function enhanceAutocomplete(root, { items = [], valueInput, minLength = 0, maxResults = 8 } = {}) {
  if (autocompleteControllers.has(root)) return autocompleteControllers.get(root);

  const [input] = scopedElements(root, '[data-bu-autocomplete]', '[data-bu-autocomplete-input]');
  if (!input?.matches('input[type="text"], input[type="search"], input:not([type])')) {
    throw new TypeError('BudUI autocomplete requires a text or search input.');
  }
  if (valueInput && !valueInput.matches?.('input[type="hidden"]')) {
    throw new TypeError('The autocomplete valueInput must be a hidden input.');
  }
  if (valueInput && valueInput.form !== input.form) {
    throw new TypeError('The autocomplete input and valueInput must belong to the same form.');
  }
  if (!Number.isInteger(minLength) || minLength < 0 || !Number.isInteger(maxResults) || maxResults < 1) {
    throw new RangeError('Autocomplete minLength and maxResults must be nonnegative and positive integers.');
  }

  let source = normalizeItems(items);
  const document = root.ownerDocument;
  const list = document.createElement('div');
  const status = document.createElement('span');
  const listeners = abortController(root);
  const options = { signal: listeners.signal };
  const restore = restoreAttributes(input, 'role', 'aria-autocomplete', 'aria-controls', 'aria-expanded',
    'aria-activedescendant', 'autocomplete');
  let matches = [];
  let active = -1;
  let composing = false;
  let committing = false;
  const initialValue = valueInput?.value;

  list.className = 'bu-autocomplete-list';
  list.setAttribute('role', 'listbox');
  ensureId(list, 'autocomplete');
  status.className = 'bu-autocomplete-status';
  status.setAttribute('role', 'status');
  root.append(list, status);

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('autocomplete', 'off');

  function setActive(index) {
    active = index;
    [...list.children].forEach((option, position) => {
      option.setAttribute('aria-selected', String(index === position));
    });

    const option = list.children[index];
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      const top = option.offsetTop;
      const bottom = top + option.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    status.textContent = '';
    setActive(-1);
  }

  function showMatches() {
    const query = normalizeSearch(input.value.trim());
    if (input.readOnly || input.disabled || composing || query.length < minLength) {
      close();
      return false;
    }

    matches = source.filter(item => item.search.includes(query)).slice(0, maxResults);
    const options = matches.map((item, index) => {
      const option = document.createElement('div');
      option.className = 'bu-autocomplete-option';
      option.id = `${list.id}-option-${index}`;
      option.setAttribute('role', 'option');
      option.textContent = item.label;
      return option;
    });
    list.replaceChildren(...options);
    list.scrollTop = 0;
    setActive(-1);
    list.hidden = matches.length === 0;
    input.setAttribute('aria-expanded', String(!list.hidden));
    if (matches.length === 0) status.textContent = 'No suggestions available';
    else if (matches.length === 1) status.textContent = '1 suggestion available';
    else status.textContent = `${matches.length} suggestions available`;
    return !list.hidden;
  }

  function choose(index) {
    const item = matches[index];
    if (!item || list.hidden) return;

    input.value = item.label;
    if (valueInput) valueInput.value = item.value;
    close();
    input.focus();
    committing = true;
    const Event = document.defaultView.Event;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    committing = false;
    dispatch(root, 'bu:autocomplete-select', { label: item.label, value: item.value });
  }

  input.addEventListener('compositionstart', () => {
    composing = true;
    close();
  }, options);

  input.addEventListener('compositionend', () => {
    composing = false;
    if (valueInput) valueInput.value = '';
    showMatches();
  }, options);

  input.addEventListener('input', event => {
    if (committing) return;
    if (valueInput) valueInput.value = '';
    if (!event.isComposing) showMatches();
  }, options);

  input.addEventListener('keydown', event => {
    if (event.isComposing || composing || event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (list.hidden && !showMatches()) return;
      event.preventDefault();
      if (active < 0) setActive(event.key === 'ArrowDown' ? 0 : matches.length - 1);
      else setActive(wrap(active + (event.key === 'ArrowDown' ? 1 : -1), matches.length));
    } else if (event.key === 'Enter' && !list.hidden && active >= 0) {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      setActive(-1);
    }
  }, options);

  input.addEventListener('blur', close, options);
  list.addEventListener('mousedown', event => event.preventDefault(), options);
  list.addEventListener('click', event => {
    const option = event.target.closest?.('[role="option"]');
    choose([...list.children].indexOf(option));
  }, options);

  document.addEventListener('pointerdown', event => {
    if (!event.composedPath().includes(root)) close();
  }, options);

  input.form?.addEventListener('reset', event => {
    if (event.defaultPrevented) return;

    close();
    if (!valueInput) return;

    // Hidden inputs use the same value for their current and default value.
    const previousValue = valueInput.value;
    valueInput.value = initialValue;
    queueMicrotask(() => {
      if (event.defaultPrevented && valueInput.value === initialValue) valueInput.value = previousValue;
    });
  }, options);

  const controller = {
    setItems(items) {
      source = normalizeItems(items);
      if (!list.hidden) showMatches();
    },
    destroy() {
      listeners.abort();
      list.remove();
      status.remove();
      restore();
      autocompleteControllers.delete(root);
    }
  };
  close();
  autocompleteControllers.set(root, controller);
  return controller;
}
