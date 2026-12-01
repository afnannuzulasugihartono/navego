










export type JsonRecord = Record<string, any>;





export type DriverMethod = (...args: unknown[]) => Promise<unknown>;

export interface Driver {
  append: DriverMethod;
  ask: DriverMethod;
  capture: DriverMethod;
  captureSized: DriverMethod;
  caretLine: DriverMethod;
  click: DriverMethod;
  clickFraction: DriverMethod;
  clickRow: DriverMethod;
  close: DriverMethod;
  computed: DriverMethod;
  controls: DriverMethod;
  dialogPress: DriverMethod;
  dialogState: DriverMethod;
  dialogType: DriverMethod;
  download: DriverMethod;
  dropFile: DriverMethod;
  ensureFront: DriverMethod;
  evaluate: DriverMethod;
  find: DriverMethod;
  front: DriverMethod;
  guide: DriverMethod;
  hasFocus: DriverMethod;
  history: DriverMethod;
  hover: DriverMethod;
  interceptFileChooser: DriverMethod;
  key: DriverMethod;
  keys: DriverMethod;
  menuTree: DriverMethod;
  navigate: DriverMethod;
  open: DriverMethod;
  openMenu: DriverMethod;
  pageLook: DriverMethod;
  pageState: DriverMethod;
  read: DriverMethod;
  reload: DriverMethod;
  resolve: DriverMethod;
  scroll: DriverMethod;
  settle: DriverMethod;
  snapshot: DriverMethod;
  surfaceProfile: DriverMethod;
  tabs: DriverMethod;
  type: DriverMethod;
  upload: DriverMethod;
  waitForRow: DriverMethod;
  waitForStill: DriverMethod;
  waitForText: DriverMethod;
waitForUrl: DriverMethod;
  windowState: DriverMethod;
}





export interface AxRow {
  role?: string;
  name?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  depth?: number;
  node?: number;
  expanded?: boolean;
  branch?: boolean;
  disabled?: boolean;
  [key: string]: unknown;
}
