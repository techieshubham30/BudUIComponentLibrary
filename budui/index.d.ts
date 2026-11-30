export type Theme = 'light' | 'dark' | 'system';

export function getTheme(element?: Element): Theme;
export function setTheme(theme: Theme, element?: Element): void;

export interface TabsController {
  select(key: string): boolean;
  destroy(): void;
}

export interface MenuController {
  open(): void;
  close(): void;
  destroy(): void;
}

export type AutocompleteItem = string | { label: string; value: string | number };

export interface AutocompleteOptions {
  items?: readonly AutocompleteItem[];
  valueInput?: HTMLInputElement;
  minLength?: number;
  maxResults?: number;
}

export interface AutocompleteController {
  setItems(items: readonly AutocompleteItem[]): void;
  destroy(): void;
}

export function enhanceTabs(root: HTMLElement): TabsController;
export function enhanceMenu(root: HTMLElement): MenuController;
export function enhanceAutocomplete(root: HTMLElement, options?: AutocompleteOptions): AutocompleteController;

export function initDialogs(root?: Document | Element | ShadowRoot): () => void;
export function openDialog(dialog: HTMLDialogElement, trigger?: HTMLElement): boolean;
export function closeDialog(dialog: HTMLDialogElement, value?: string): boolean;

export interface ToastOptions {
  mount?: HTMLElement | ShadowRoot;
  maxVisible?: number;
  duration?: number;
}

export interface ToastHandle {
  id: number;
  dismiss(): boolean;
}

export type ToastVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface ToastMessage {
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  action?: { label: string; onSelect(handle: ToastHandle): void };
}

export class ToastManager {
  constructor(options?: ToastOptions);
  show(message: ToastMessage): ToastHandle;
  dismiss(id: number): boolean;
  clear(): void;
  destroy(): void;
}

export type RowKey = string | number;
export type SortDirection = 'ascending' | 'descending';

type ColumnKey<Row> = Extract<keyof Row, string>;

export type DataTableColumn<Row> = {
  [Key in ColumnKey<Row>]-?: {
    key: Key;
    label: string;
    sortable?: boolean;
    searchable?: boolean;
    render?(value: Row[Key], row: Row): Node | string | number | boolean | null | undefined;
    compare?(left: NonNullable<Row[Key]>, right: NonNullable<Row[Key]>, leftRow: Row, rightRow: Row): number;
  };
}[ColumnKey<Row>];

export interface DataTableOptions<Row> {
  rows?: readonly Row[];
  columns: readonly DataTableColumn<Row>[];
  rowKey?: string | ((row: Row) => RowKey);
  rowLabel?: (row: Row) => string | number;
  pageSize?: number;
  pageSizes?: readonly number[];
  selectable?: boolean;
  label?: string;
}

export interface SelectionChange<Row> {
  rows: Row[];
  keys: RowKey[];
}

export class DataTable<Row extends object> {
  constructor(element: HTMLElement, options: DataTableOptions<Row>);
  readonly selectedRows: Row[];
  readonly selectedKeys: RowKey[];
  setRows(rows: readonly Row[]): void;
  setFilter(query: string): void;
  sortBy(key: ColumnKey<Row>, direction?: SortDirection): void;
  setPageSize(size: number): void;
  clearSelection(): void;
  destroy(): void;
}
