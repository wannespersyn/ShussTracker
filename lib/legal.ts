/* Who runs Shussapp — shown on /privacy and /terms (web) and in the app's
 * Privacy and Terms (/legal/privacy, /legal/terms, copy in `t.s7`). Fill
 * these in before the store submission (Apple and Google both link to the
 * privacy page). */
export const LEGAL = {
  controller: "CONNECTNOW BV",
  companyNumber: "[KBO NUMBER]",
  vat: "[VAT NUMBER]",
  address: "Hellichtstraat 41, Rotselaar 3110, Belgium",
  email: "privacy@shussapp.be",
  supportEmail: "support@shussapp.be",
  updated: "2026-11-26",
};

/** Crew Pro price and the founding-crew end date, as shown in the app. */
export const PRO_PRICE = "€12,99";
export const FOUNDING_END = "2027-03-01";

export const legalIsComplete = () => !Object.values(LEGAL).some((v) => v.startsWith("["));

/** Values for `format()` in the app's legal texts (`t.s7.privacy*`, `t.s7.terms*`). */
export const legalValues = (): Record<string, string> => ({
  company: LEGAL.controller,
  kbo: LEGAL.companyNumber,
  vat: LEGAL.vat,
  address: LEGAL.address,
  privacyEmail: LEGAL.email,
  supportEmail: LEGAL.supportEmail,
  price: PRO_PRICE,
});
