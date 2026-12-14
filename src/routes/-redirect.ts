// Where to go after login. Only paths inside this app: "//evil.example" or "https://…" would
// otherwise turn the login page into a redirect to anywhere.
export function safeNext(next: string | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return '/'
  }
  return next
}
