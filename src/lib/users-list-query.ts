export function usersListPath(search: URLSearchParams | string = '') {
  const params = typeof search === 'string' ? new URLSearchParams(search.startsWith('?') ? search.slice(1) : search) : new URLSearchParams(search)
  params.set('tab', 'users')
  const query = params.toString()
  return query ? `/admin/users?${query}` : '/admin/users?tab=users'
}

export function userEditorPath(userId: string, listSearch: URLSearchParams | string = '') {
  const params = typeof listSearch === 'string' ? new URLSearchParams(listSearch.startsWith('?') ? listSearch.slice(1) : listSearch) : new URLSearchParams(listSearch)
  params.set('tab', 'users')
  const query = params.toString()
  return query ? `/admin/users/${userId}/edit?${query}` : `/admin/users/${userId}/edit`
}

export function usersListPage(raw: string | null): number {
  const page = Number(raw)
  return Number.isInteger(page) && page > 0 ? page : 1
}
