/**
 * Sample poster data — plan §11.5 and §14.1.
 *
 * Sample details only. No real personal information anywhere in the product,
 * and the phone number is deliberately masked in the middle so that nothing
 * resembling a real, dialable number appears on screen or in a demo recording.
 */
export const SAMPLE_SHOP = {
  shopName: 'शर्मा टेलर्स',
  services: 'सिलाई, अल्टरेशन, ब्लाउज़, पैंट-शर्ट',
  phone: '98XXXXXX10',
} as const;

/** Offered as one-tap chips so a beginner never has to think up content. */
export const SAMPLE_CHIPS = {
  shopName: ['शर्मा टेलर्स', 'गुप्ता सिलाई सेंटर', 'न्यू फ़ैशन टेलर्स'],
  services: ['सिलाई, अल्टरेशन, ब्लाउज़', 'लेडीज़ सूट, ब्लाउज़, लहंगा', 'स्कूल यूनिफ़ॉर्म, पैंट-शर्ट'],
  phone: ['98XXXXXX10', '90XXXXXX45'],
} as const;

export const THEME_LABELS: Record<string, { name: string; swatch: string }> = {
  saffron: { name: 'केसरिया', swatch: '#EA580C' },
  teal: { name: 'हरा-नीला', swatch: '#0D9488' },
  rose: { name: 'गुलाबी', swatch: '#DB2777' },
};

export const FONT_LABELS: Record<string, { name: string; sample: string }> = {
  display: { name: 'सजावटी', sample: 'शर्मा टेलर्स' },
  rounded: { name: 'गोल', sample: 'शर्मा टेलर्स' },
};

export const SIZE_LABELS: Record<string, { name: string; detail: string; ratio: string }> = {
  'whatsapp-square': { name: 'WhatsApp', detail: '1080 × 1080', ratio: '1 / 1' },
  story: { name: 'स्टोरी', detail: '1080 × 1920', ratio: '9 / 16' },
  a4: { name: 'A4 छपाई', detail: '2480 × 3508', ratio: '1 / 1.414' },
};
