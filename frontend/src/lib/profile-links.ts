export type ProfileSite = 'GitHub' | 'LinkedIn'

const SITES = {
  GitHub: { address: /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)\/?(?:[?#].*)?$/i, name: /^[a-z\d](?:-?[a-z\d]){0,38}$/i, base: 'https://github.com/' },
  LinkedIn: { address: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#\s]+)\/?(?:[?#].*)?$/i, name: /^[\p{L}\p{N}%_-]{3,150}$/u, base: 'https://www.linkedin.com/in/' },
}

/** Accepts a profile address or just the username. Returns the full link, or "" when it is not a profile on that site. */
export function profileLink(site: ProfileSite, input: string) {
  const { address, name, base } = SITES[site]
  const text = input.trim()
  const user = address.exec(text)?.[1] ?? text.replace(/^@/, '')
  return name.test(user) ? base + user : ''
}
