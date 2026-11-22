export const ENUM_SUPPORT_STATUS = {
  TODO: 'TODO',
  RESOLVED: 'RESOLVED',
} as const;

export const SUPPORT_STATUSES = Object.values(ENUM_SUPPORT_STATUS) as [
  (typeof ENUM_SUPPORT_STATUS)[keyof typeof ENUM_SUPPORT_STATUS],
  ...(typeof ENUM_SUPPORT_STATUS)[keyof typeof ENUM_SUPPORT_STATUS][],
];

/** Where a ticket came from: the public website contact form, or a signed-in app user. */
export const SUPPORT_SOURCES = ['website', 'app'] as const;

/** Options shown on the website contact form. */
export const CONTACT_INQUIRY_TYPES = [
  'General question',
  'Clinical collaboration',
  'Product feedback',
  'Media enquiry',
] as const;
