// Bottom sheets are opened by the address: ?sheet=<name> (DESIGN.md). Pure helpers, unit-tested.

export type SearchParams = { [key: string]: string | string[] | undefined };

const SHEET_NAME = /^[a-z]+(-[a-z]+)*$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Name of the open sheet from ?sheet=, or null when absent or not a valid name. */
export function sheetFromParams(params: SearchParams): string | null {
  const value = first(params.sheet);
  return value && SHEET_NAME.test(value) ? value : null;
}

function href(pathname: string, params: SearchParams, sheet: string | null): string {
  // Only same-site paths: the result goes to router.replace.
  const path = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "sheet" || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) query.append(key, v);
  }
  if (sheet) query.set("sheet", sheet);
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}

/** The same address with ?sheet=<name> (replaces an open sheet), other parameters kept. */
export function openSheetHref(pathname: string, params: SearchParams, name: string): string {
  if (!SHEET_NAME.test(name)) throw new Error(`Invalid sheet name: ${name}`);
  return href(pathname, params, name);
}

/** The same address without ?sheet=, other parameters kept. */
export function closeSheetHref(pathname: string, params: SearchParams): string {
  return href(pathname, params, null);
}
