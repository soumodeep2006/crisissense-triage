const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const INDIAN_PHONE_PATTERN =
  /(?<!\d)(?:\+91[\s-]?(?:\d{10}|\d{5}[\s-]\d{5}|\d{4}[\s-]\d{6}|\d{3}[\s-]\d{3}[\s-]\d{4})|(?:(?:91|0)[\s-]?)?[6-9](?:\d{9}|\d{4}[\s-]\d{5}|\d{3}[\s-]\d{6}|\d{2}[\s-]\d{3}[\s-]\d{4}))(?!\d)/g;

const AADHAAR_PATTERN =
  /(?<!\d)[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;

const SCRIPT_BLOCK_PATTERN = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const STYLE_BLOCK_PATTERN = /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const HTML_TAG_PATTERN = /<\/?[a-zA-Z!?][^>]*>?/g;
const INLINE_EVENT_HANDLER_PATTERN = /\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const CITIZEN_DELIMITER_PATTERN = /<\/?citizen_input\b[^>]*>?/gi;

/**
 * Masks Indian phone numbers (+91 or 10-digit mobile numbers) as `[PHONE_MASKED]`.
 *
 * @param input - Raw or partially sanitized citizen text.
 * @returns Text with Indian phone numbers replaced by `[PHONE_MASKED]`.
 */
export function maskIndianPhoneNumbers(input: string): string {
  return input.replace(INDIAN_PHONE_PATTERN, "[PHONE_MASKED]");
}

/**
 * Masks 12-digit Indian Aadhaar numbers (starting with digits 2-9) as `[AADHAAR_MASKED]`.
 *
 * @param input - Raw or partially sanitized citizen text.
 * @returns Text with Aadhaar numbers replaced by `[AADHAAR_MASKED]`.
 */
export function maskAadhaarNumbers(input: string): string {
  return input.replace(AADHAAR_PATTERN, "[AADHAAR_MASKED]");
}

/**
 * Masks email addresses as `[EMAIL_MASKED]`.
 *
 * @param input - Raw or partially sanitized citizen text.
 * @returns Text with email addresses replaced by `[EMAIL_MASKED]`.
 */
export function maskEmailAddresses(input: string): string {
  return input.replace(EMAIL_PATTERN, "[EMAIL_MASKED]");
}

/**
 * Masks Indian phone numbers, Aadhaar numbers, and email addresses in citizen-submitted text.
 *
 * @param input - Citizen-submitted text to redact.
 * @returns Text with PII tokens masked.
 */
export function maskPii(input: string): string {
  return maskEmailAddresses(
    maskAadhaarNumbers(maskIndianPhoneNumbers(input))
  );
}

/**
 * Strips HTML, style, script tags, and inline event handlers to mitigate XSS payloads.
 * Runs iteratively so nested tag tricks (e.g. `<scr<script>ipt>`) cannot survive.
 *
 * @param input - Untrusted citizen input string.
 * @returns Plain-text string with HTML and script payloads removed.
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

  return sanitized.replace(INLINE_EVENT_HANDLER_PATTERN, "").trim();
}

/**
 * Wraps raw citizen input inside `<citizen_input>...</citizen_input>` delimiters
 * while neutralizing any embedded delimiter tags to prevent prompt injection.
 *
 * @param input - Sanitized citizen message text.
 * @returns Delimiter-wrapped string safe for LLM prompt interpolation.
 */
export function wrapCitizenInput(input: string): string {
  const escapedDelimiters = input.replace(CITIZEN_DELIMITER_PATTERN, "").trim();
  return `<citizen_input>${escapedDelimiters}</citizen_input>`;
}

/**
 * Full sanitization pipeline for citizen messages before LLM triage:
 * strips HTML/script tags, masks PII, and wraps in `<citizen_input>` tags.
 *
 * @param rawMessage - Unsanitized citizen report text.
 * @returns Sanitized, PII-masked, and delimiter-wrapped message.
 */
export function sanitizeCitizenMessage(rawMessage: string): string {
  const noHtml = stripHtmlTags(rawMessage);
  const masked = maskPii(noHtml);
  return wrapCitizenInput(masked);
}
