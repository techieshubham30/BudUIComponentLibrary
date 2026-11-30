const dialogEnhancements = new WeakMap();
const dialogFocusRestorations = new WeakMap();

function assertDialog(dialog) {
  if (dialog?.localName !== "dialog" || typeof dialog.showModal !== "function") {
    throw new TypeError("Expected a native dialog element.");
  }
}

function activeElement(element) {
  return element.getRootNode().activeElement ?? element.ownerDocument.activeElement;
}

export function openDialog(dialog, trigger) {
  assertDialog(dialog);
  if (dialog.open) return false;

  const previousFocus = activeElement(dialog);
  const returnFocus = trigger ?? previousFocus;
  dialog.returnValue = "";
  dialog.showModal();
  if (!dialogFocusRestorations.has(dialog)) dialog.addEventListener("close", restoreDialogFocus);
  dialogFocusRestorations.set(dialog, { previousFocus, returnFocus });
  return true;
}

function restoreDialogFocus(event) {
  const dialog = event.currentTarget;
  if (dialog.open) return;

  dialog.removeEventListener("close", restoreDialogFocus);
  const { returnFocus, previousFocus } = dialogFocusRestorations.get(dialog);
  dialogFocusRestorations.delete(dialog);
  if (!returnFocus?.isConnected) return;

  const currentFocus = activeElement(dialog);
  const focusIsAvailable = !currentFocus || currentFocus === previousFocus ||
    currentFocus === dialog.ownerDocument.body || dialog.contains(currentFocus);
  if (focusIsAvailable && currentFocus !== returnFocus) {
    returnFocus.focus?.({ preventScroll: true });
  }
}

export function closeDialog(dialog, value) {
  assertDialog(dialog);
  if (!dialog.open) return false;
  dialog.close(value ?? dialog.returnValue);
  return true;
}

function backdropDialog(event) {
  const dialog = event.target;
  if (dialog.localName !== "dialog" || !dialog.hasAttribute("data-bu-dialog-backdrop")) {
    return null;
  }

  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  const outside = event.clientX < left || event.clientX >= right ||
    event.clientY < top || event.clientY >= bottom;
  return outside ? dialog : null;
}

export function initDialogs(root = document) {
  if (dialogEnhancements.has(root)) return dialogEnhancements.get(root);

  let pressedBackdrop = null;
  const trackBackdrop = (event) => {
    pressedBackdrop = event.button === 0 ? backdropDialog(event) : null;
  };
  const handleClick = (event) => {
    const backdrop = pressedBackdrop;
    pressedBackdrop = null;
    if (event.defaultPrevented) return;
    if (backdrop && backdrop === backdropDialog(event)) {
      closeDialog(backdrop);
      return;
    }

    const trigger = event.target.closest?.("[data-bu-dialog-open]");
    if (!trigger || !root.contains(trigger)) return;

    const id = trigger.getAttribute("data-bu-dialog-open");
    const dialog = root.getRootNode().getElementById?.(id);
    if (dialog?.localName !== "dialog" || !root.contains(dialog)) return;

    event.preventDefault();
    openDialog(dialog, trigger);
  };

  root.addEventListener("pointerdown", trackBackdrop);
  root.addEventListener("click", handleClick);
  const dispose = () => {
    root.removeEventListener("pointerdown", trackBackdrop);
    root.removeEventListener("click", handleClick);
    if (dialogEnhancements.get(root) === dispose) dialogEnhancements.delete(root);
  };
  dialogEnhancements.set(root, dispose);
  return dispose;
}

const toastVariants = {
  neutral: { icon: "•", label: "" },
  info: { icon: "i", label: "Information" },
  success: { icon: "✓", label: "Success" },
  warning: { icon: "!", label: "Warning" },
  danger: { icon: "×", label: "Error" },
};

function validateDuration(duration) {
  if (!Number.isFinite(duration) || duration < 0 || duration > 2_147_483_647) {
    throw new RangeError("Toast duration must be a valid timeout in milliseconds.");
  }
}

function element(ownerDocument, tag, className, text) {
  const node = ownerDocument.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export class ToastManager {
  #document;
  #viewport;
  #polite;
  #assertive;
  #maxVisible;
  #duration;
  #counter = 0;
  #destroyed = false;
  #entries = new Map();
  #visible = [];
  #queue = [];
  #pendingAnnouncements = [];
  #announcementTimer = null;
  #previousFocus = null;

  constructor({ mount = globalThis.document?.body, maxVisible = 3, duration = 5000 } = {}) {
    if (!mount?.ownerDocument || typeof mount.append !== "function") {
      throw new TypeError("ToastManager requires a DOM mount element.");
    }
    if (!Number.isInteger(maxVisible) || maxVisible < 1) {
      throw new RangeError("maxVisible must be a positive integer.");
    }
    validateDuration(duration);

    this.#document = mount.ownerDocument;
    this.#duration = duration;
    this.#maxVisible = maxVisible;
    this.#viewport = element(this.#document, "section", "bu-toast-viewport");
    this.#viewport.setAttribute("aria-label", "Notifications");
    this.#polite = element(this.#document, "div", "bu-toast-announcer");
    this.#polite.setAttribute("role", "status");
    this.#assertive = element(this.#document, "div", "bu-toast-announcer");
    this.#assertive.setAttribute("role", "alert");
    this.#viewport.addEventListener("focusin", (event) => {
      if (!this.#viewport.contains(event.relatedTarget)) this.#previousFocus = event.relatedTarget;
    });
    mount.append(this.#viewport, this.#polite, this.#assertive);
    this.#document.addEventListener("visibilitychange", this.#onVisibilityChange);
  }

  show({ title = "", description = "", variant = "info", action, duration } = {}) {
    if (this.#destroyed) throw new Error("This ToastManager has been destroyed.");
    if (typeof title !== "string" || typeof description !== "string" ||
        !(title.trim() || description.trim())) {
      throw new TypeError("A toast requires a title or description.");
    }
    if (!Object.hasOwn(toastVariants, variant)) throw new RangeError("Unknown toast variant.");
    if (action && (typeof action.label !== "string" || !action.label.trim() ||
        typeof action.onSelect !== "function")) {
      throw new TypeError("A toast action requires a label and an onSelect callback.");
    }
    const timeout = duration ?? (action ? 0 : this.#duration);
    validateDuration(timeout);

    const id = ++this.#counter;
    const dismiss = () => this.dismiss(id);
    const entry = {
      id, title, description, variant, action, dismiss,
      duration: timeout,
      remaining: timeout,
      timer: null,
      startedAt: 0,
      focused: false,
      hovered: false,
      element: null,
    };
    this.#entries.set(id, entry);
    this.#queue.push(entry);
    this.#fillViewport();
    return { id, dismiss };
  }

  dismiss(id) {
    const entry = this.#entries.get(id);
    if (!entry) return false;

    this.#entries.delete(id);
    const queuedIndex = this.#queue.indexOf(entry);
    if (queuedIndex !== -1) {
      this.#queue.splice(queuedIndex, 1);
      return true;
    }

    const focusWasInside = entry.element.contains(activeElement(this.#viewport));
    const visibleIndex = this.#visible.indexOf(entry);
    this.#visible.splice(visibleIndex, 1);
    clearTimeout(entry.timer);
    entry.element.remove();
    this.#fillViewport();
    if (focusWasInside) {
      const neighbor = this.#visible[visibleIndex] ?? this.#visible.at(-1);
      this.#restoreFocus(neighbor?.element.querySelector(".bu-toast__dismiss"));
    }
    return true;
  }

  clear() {
    const focusWasInside = this.#viewport.contains(activeElement(this.#viewport));
    for (const entry of this.#visible) clearTimeout(entry.timer);
    this.#viewport.replaceChildren();
    this.#entries.clear();
    this.#queue.length = 0;
    this.#visible.length = 0;
    this.#pendingAnnouncements.length = 0;
    clearTimeout(this.#announcementTimer);
    this.#announcementTimer = null;
    this.#polite.textContent = "";
    this.#assertive.textContent = "";
    if (focusWasInside) this.#restoreFocus();
  }

  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.clear();
    this.#document.removeEventListener("visibilitychange", this.#onVisibilityChange);
    this.#viewport.remove();
    this.#polite.remove();
    this.#assertive.remove();
    this.#previousFocus = null;
  }

  #fillViewport() {
    while (this.#queue.length && this.#visible.length < this.#maxVisible) {
      const entry = this.#queue.shift();
      entry.element = this.#render(entry);
      this.#visible.push(entry);
      this.#viewport.append(entry.element);
      this.#announce(entry);
      this.#resume(entry);
    }
  }

  #render(entry) {
    const node = element(this.#document, "div", "bu-toast");
    node.dataset.variant = entry.variant;
    const icon = element(this.#document, "span", "bu-toast__icon", toastVariants[entry.variant].icon);
    icon.setAttribute("aria-hidden", "true");
    const body = element(this.#document, "div", "bu-toast__body");
    if (entry.title) body.append(element(this.#document, "div", "bu-toast__title", entry.title));
    if (entry.description) {
      body.append(element(this.#document, "div", "bu-toast__description", entry.description));
    }
    if (entry.action) {
      const action = element(this.#document, "button", "bu-toast__action", entry.action.label);
      action.type = "button";
      action.addEventListener("click", () => {
        try {
          entry.action.onSelect({ id: entry.id, dismiss: entry.dismiss });
        } finally {
          entry.dismiss();
        }
      });
      body.append(action);
    }
    const dismiss = element(this.#document, "button", "bu-toast__dismiss", "×");
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "Dismiss notification");
    dismiss.addEventListener("click", entry.dismiss);
    node.append(icon, body, dismiss);

    node.addEventListener("mouseenter", () => {
      entry.hovered = true;
      this.#pause(entry);
    });
    node.addEventListener("mouseleave", () => {
      entry.hovered = false;
      this.#resume(entry);
    });
    node.addEventListener("focusin", () => {
      entry.focused = true;
      this.#pause(entry);
    });
    node.addEventListener("focusout", (event) => {
      if (node.contains(event.relatedTarget)) return;
      entry.focused = false;
      this.#resume(entry);
    });
    return node;
  }

  #announce(entry) {
    this.#pendingAnnouncements.push(entry);
    if (this.#announcementTimer !== null) return;

    this.#announcementTimer = setTimeout(() => {
      this.#announcementTimer = null;
      const polite = [];
      const assertive = [];
      for (const pending of this.#pendingAnnouncements) {
        if (!this.#entries.has(pending.id)) continue;
        const { label } = toastVariants[pending.variant];
        const actionLabel = pending.action ? `Action available: ${pending.action.label}` : "";
        const message = [label, pending.title, pending.description, actionLabel].filter(Boolean).join(". ");
        (pending.variant === "danger" ? assertive : polite).push(message);
      }
      this.#pendingAnnouncements.length = 0;
      if (polite.length) this.#polite.textContent = polite.join(". ");
      if (assertive.length) this.#assertive.textContent = assertive.join(". ");
    }, 60);
  }

  #pause(entry) {
    if (entry.timer === null) return;
    clearTimeout(entry.timer);
    entry.timer = null;
    entry.remaining = Math.max(0, entry.remaining - (performance.now() - entry.startedAt));
  }

  #resume(entry) {
    if (!this.#entries.has(entry.id) || !entry.duration || entry.timer !== null ||
        entry.hovered || entry.focused || this.#document.hidden) return;

    entry.startedAt = performance.now();
    entry.timer = setTimeout(entry.dismiss, entry.remaining);
  }

  #onVisibilityChange = () => {
    for (const entry of this.#visible) {
      if (this.#document.hidden) this.#pause(entry);
      else this.#resume(entry);
    }
  };

  #restoreFocus(next) {
    const target = next ?? this.#previousFocus;
    if (target?.isConnected) target.focus?.({ preventScroll: true });
  }
}
