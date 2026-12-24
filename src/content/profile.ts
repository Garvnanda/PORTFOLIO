/**
 * Who this is and how to reach them — the top of the skip page.
 *
 * TODO(content): every value is the owner's to write in Phase 8. Leave `href`
 * empty until a link is real; an empty one renders as plain text, not a dead link.
 */
export interface ContactLink {
  label: string;
  value: string;
  href: string;
}

export interface Profile {
  name: string;
  role: string;
  summary: string;
  contact: ContactLink[];
}

export const PROFILE: Profile = {
  name: 'PLACEHOLDER',
  role: 'PLACEHOLDER',
  summary: 'PLACEHOLDER',
  contact: [
    { label: 'Email', value: 'PLACEHOLDER', href: '' },
    { label: 'GitHub', value: 'PLACEHOLDER', href: '' },
    { label: 'LinkedIn', value: 'PLACEHOLDER', href: '' },
  ],
};
