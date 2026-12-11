export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
};

export type PageParams = {
  page: number;
  size?: number;
  sort?: string;
  direction?: "asc" | "desc";
  search?: string;
};

export const DEFAULT_PAGE_SIZE = 20;
export const LOOKUP_PAGE_SIZE = 100;

export function pageQuery(params: PageParams) {
  const query = new URLSearchParams({
    page: String(params.page),
    size: String(params.size ?? DEFAULT_PAGE_SIZE),
  });
  if (params.sort) query.set("sort", params.sort);
  if (params.direction) query.set("direction", params.direction);
  if (params.search?.trim()) query.set("search", params.search.trim());
  return query.toString();
}

export async function fetchAllPages<T>(fetchPage: (page: number) => Promise<PageResponse<T>>) {
  const firstPage = await fetchPage(0);
  const content = [...firstPage.content];
  for (let page = 1; page < firstPage.totalPages; page += 1) {
    content.push(...(await fetchPage(page)).content);
  }
  return content;
}
