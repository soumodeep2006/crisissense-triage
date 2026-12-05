const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const INDIAN_PHONE_PATTERN =
  /(?<!\d)(?:\+91[\s-]?(?:\d{10}|\d{5}[\s-]\d{5}|\d{4}[\s-]\d{6}|\d{3}[\s-]\d{3}[\s-]\d{4})|(?:(?:91|0)[\s-]?)?[6-9](?:\d{9}|\d{4}[\s-]\d{5}|\d{3}[\s-]\d{6}|\d{2}[\s-]\d{3}[\s-]\d{4}))(?!\d)/g;

const SCRIPT_BLOCK_PATTERN = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const STYLE_BLOCK_PATTERN = /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const HTML_TAG_PATTERN = /<\/?[a-zA-Z!?][^>]*>?/g;
const CITIZEN_DELIMITER_PATTERN = /<\/?citizen_input\b[^>]*>?/gi;

/**
 * Masks Indian phone numbers (+91 or 10-digit mobile numbers) as `[PHONE_MASKED]`.
 */
export function maskIndianPhoneNumbers(input: string): string {
  return input.replace(INDIAN_PHONE_PATTERN, "[PHONE_MASKED]");
}

/**
 * Masks email addresses as `[EMAIL_MASKED]`.
 */
export function maskEmailAddresses(input: string): string {
  return input.replace(EMAIL_PATTERN, "[EMAIL_MASKED]");
}

/**
 * Masks Indian phone numbers and email addresses in citizen-submitted text.
 */
export function maskPii(input: string): string {
  return maskEmailAddresses(maskIndianPhoneNumbers(input));
}

/**
 * Strips HTML, style, and script tags to mitigate XSS payloads.
 * Runs iteratively so nested tag tricks (e.g. `<scr<script>ipt>`) cannot survive.
 */
export function stripHtmlTags(input: string): string {
  let sanitized = input
    .replace(SCRIPT_BLOCK_PATTERN, "")
    .replace(STYLE_BLOCK_PATTERN, "")
    .replace(HTML_COMMENT_PATTERN, "");

  let previous: string;
  do {
    previous = sanitized;
    sanitized = sanitized.replace(HTML_TAG_PATTERN, "");
  } while (sanitized !== previous);

  return sanitized.trim();
}

/**
 * Wraps raw citizen input inside `<citizen_input>...</citizen_input>` delimiters
 * while neutralizing any embedded delimiter tags to prevent prompt injection.
 */
export function wrapCitizenInput(input: string): string {
  const escapedDelimiters = input.replace(CITIZEN_DELIMITER_PATTERN, "").trim();
  return `<citizen_input>${escapedDelimiters}</citizen_input>`;
}

/**
 * Full sanitization pipeline for citizen messages before LLM triage:
 * strips HTML/script tags, masks PII, and wraps in `<citizen_input>` tags.
 */
export function sanitizeCitizenMessage(rawMessage: string): string {
  const noHtml = stripHtmlTags(rawMessage);
  const masked = maskPii(noHtml);
  return wrapCitizenInput(masked);
}
