const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WEEKDAYS_RE =
  /^(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)[,\s]+/i;

const NUMBER_WORDS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  thirteen: "13",
  fourteen: "14",
  fifteen: "15",
  sixteen: "16",
  seventeen: "17",
  eighteen: "18",
  nineteen: "19",
  twenty: "20",
  thirty: "30",
  forty: "40",
  fifty: "50",
  sixty: "60",
  seventy: "70",
  eighty: "80",
  ninety: "90",
  hundred: "100",
  first: "1",
  second: "2",
  third: "3",
  fourth: "4",
  fifth: "5",
  sixth: "6",
  seventh: "7",
  eighth: "8",
  ninth: "9",
  tenth: "10",
};

type CurrencyCode = "USD" | "GBP" | "EUR" | "JPY";

const CURRENCY_TOKENS: Record<string, CurrencyCode> = {
  $: "USD",
  usd: "USD",
  aud: "USD",
  cad: "USD",
  nzd: "USD",
  dollar: "USD",
  dollars: "USD",
  "£": "GBP",
  gbp: "GBP",
  pound: "GBP",
  pounds: "GBP",
  "€": "EUR",
  eur: "EUR",
  euro: "EUR",
  euros: "EUR",
  "¥": "JPY",
  jpy: "JPY",
  yen: "JPY",
};

export function normalizeBasicAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[-–—]/g, " ")
    .replace(/[.,!?;:'"()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingArticle(normalized: string): string {
  return normalized.replace(/^(?:the|a|an)\s+/, "");
}

function parseNumberString(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  if (NUMBER_WORDS[cleaned] !== undefined) {
    return Number(NUMBER_WORDS[cleaned]);
  }
  // Handle thousands separators like 1,250 or 1 250, and European decimal comma like 2,5
  let numStr = cleaned;
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(numStr)) {
    numStr = numStr.replace(/,/g, "");
  } else if (/^\d+,\d{1,2}$/.test(numStr)) {
    numStr = numStr.replace(",", ".");
  } else {
    numStr = numStr.replace(/\s+/g, "");
  }
  if (!/^\d+(?:\.\d+)?$/.test(numStr)) return null;
  const n = Number(numStr);
  return Number.isFinite(n) ? n : null;
}

interface ParsedCurrency {
  amount: number;
  currency: CurrencyCode | null;
}

function parseCurrencyOrPlainNumber(raw: string): ParsedCurrency | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  // Symbol before number: "$950", "$ 950.00", "£45", "€1,200"
  const prefixSymbol = trimmed.match(
    /^([$£€¥]|usd|aud|cad|nzd|gbp|eur|jpy)\s*([\d,.\s]+)$/i
  );
  if (prefixSymbol) {
    const amount = parseNumberString(prefixSymbol[2]);
    const currency = CURRENCY_TOKENS[prefixSymbol[1].toLowerCase()] ?? null;
    if (amount !== null && currency) return { amount, currency };
  }

  // Symbol or word after number: "950$", "950 $", "950 dollars", "950 USD", "950.00€"
  const suffixSymbol = trimmed.match(
    /^([\d,.\s]+)\s*([$£€¥]|dollars?|pounds?|euros?|yen|usd|aud|cad|nzd|gbp|eur|jpy)\.?$/i
  );
  if (suffixSymbol) {
    const amount = parseNumberString(suffixSymbol[1]);
    const currency = CURRENCY_TOKENS[suffixSymbol[2].toLowerCase()] ?? null;
    if (amount !== null && currency) return { amount, currency };
  }

  // Plain number (no currency)
  const plain = parseNumberString(trimmed.replace(/\.$/, ""));
  if (plain !== null) {
    return { amount: plain, currency: null };
  }

  return null;
}

function parsePercentage(raw: string): number | null {
  const trimmed = raw.trim().toLowerCase();
  const suffix = trimmed.match(/^([\d,.]+)\s*(?:%|per\s*cent|percent)\.?$/i);
  if (suffix) return parseNumberString(suffix[1]);
  const prefix = trimmed.match(/^%\s*([\d,.]+)$/);
  if (prefix) return parseNumberString(prefix[1]);
  return null;
}

interface ParsedDate {
  day: number;
  month: number | null; // null when candidate typed day-only like "16." or "16th"
}

function parseDate(raw: string): ParsedDate | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(WEEKDAYS_RE, "")
    .replace(/^the\s+/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return null;

  // 1. "16th of May", "16 May", "16. May", "16-May"
  const dayMonth = cleaned.match(
    /^(\d{1,2})(?:st|nd|rd|th|\.)?(?:\s+of)?[\s/-]+([a-z]+)\.?$/
  );
  if (dayMonth) {
    const day = Number(dayMonth[1]);
    const month = MONTHS[dayMonth[2]];
    if (month && day >= 1 && day <= 31) return { day, month };
  }

  // 2. "May 16", "May 16th", "May the 16th", "May 16."
  const monthDay = cleaned.match(
    /^([a-z]+)\.?\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th|\.)?$/
  );
  if (monthDay) {
    const month = MONTHS[monthDay[1]];
    const day = Number(monthDay[2]);
    if (month && day >= 1 && day <= 31) return { day, month };
  }

  // 3. Numeric date: "16/05", "16.05", "16-05" (European DD/MM or US MM/DD)
  const numeric = cleaned.match(/^(\d{1,2})[./-](\d{1,2})$/);
  if (numeric) {
    const a = Number(numeric[1]);
    const b = Number(numeric[2]);
    if (a >= 1 && a <= 31 && b >= 1 && b <= 12) {
      return { day: a, month: b };
    }
    if (b >= 1 && b <= 31 && a >= 1 && a <= 12) {
      return { day: b, month: a };
    }
  }

  // 4. Day-only ordinal/number: "16.", "16th", "16"
  const dayOnly = cleaned.match(/^(\d{1,2})(?:st|nd|rd|th|\.)?$/);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    if (day >= 1 && day <= 31) return { day, month: null };
  }

  return null;
}

interface ParsedTime {
  hours: number;
  minutes: number;
  meridiem: "am" | "pm" | null;
}

function parseTime(raw: string): ParsedTime | null {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, "");
  const m = cleaned.match(/^(\d{1,2})[:.](\d{2})(a\.?m\.?|p\.?m\.?)?$/);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours > 23 || minutes > 59) return null;
  const merRaw = m[3]?.replace(/\./g, "") ?? null;
  const meridiem = merRaw === "am" || merRaw === "pm" ? merRaw : null;
  return { hours, minutes, meridiem };
}

function matchesSingleAccepted(userRaw: string, acceptedRaw: string): boolean {
  const normUser = normalizeBasicAnswer(userRaw);
  const normAcc = normalizeBasicAnswer(acceptedRaw);
  if (!normUser || !normAcc) return false;

  // 1. Direct normalized text match (case, punctuation, hyphens, spacing)
  if (normUser === normAcc) return true;

  // 2. Article-insensitive match ("the library" == "library")
  if (stripLeadingArticle(normUser) === stripLeadingArticle(normAcc)) {
    return true;
  }

  // 3. Currency & numeric match ("950$" == "$950" == "950" == "950 dollars" == "$950.00")
  const accCurrency = parseCurrencyOrPlainNumber(acceptedRaw);
  const userCurrency = parseCurrencyOrPlainNumber(userRaw);
  if (accCurrency && userCurrency && accCurrency.amount === userCurrency.amount) {
    if (
      accCurrency.currency === userCurrency.currency ||
      accCurrency.currency === null ||
      userCurrency.currency === null
    ) {
      return true;
    }
  }

  // 4. Percentage match ("40%" == "%40" == "40 percent" == "40")
  const accPct = parsePercentage(acceptedRaw);
  if (accPct !== null) {
    const userPct =
      parsePercentage(userRaw) ?? parseNumberString(userRaw.replace(/\.$/, ""));
    if (userPct !== null && userPct === accPct) return true;
  }

  // 5. Date match ("16th of May" == "16 May" == "May 16" == "16.05" == "16/05" == "16.")
  const accDate = parseDate(acceptedRaw);
  if (accDate && accDate.month !== null) {
    const userDate = parseDate(userRaw);
    if (userDate) {
      if (userDate.month === accDate.month && userDate.day === accDate.day) {
        return true;
      }
      // Also handle US MM/DD numeric input like "05/16" matching 16 May
      const usNumeric = userRaw.trim().match(/^(\d{1,2})[./-](\d{1,2})$/);
      if (usNumeric) {
        const m = Number(usNumeric[1]);
        const d = Number(usNumeric[2]);
        if (m === accDate.month && d === accDate.day) return true;
      }
      // Day-only format (e.g. European "16." or "16th") when day matches accepted date
      if (userDate.month === null && userDate.day === accDate.day) {
        return true;
      }
    }
  }

  // 6. Time match ("9:30 am" == "9.30am" == "09:30")
  const accTime = parseTime(acceptedRaw);
  const userTime = parseTime(userRaw);
  if (accTime && userTime && accTime.minutes === userTime.minutes) {
    const sameMeridiem =
      accTime.meridiem === userTime.meridiem ||
      accTime.meridiem === null ||
      userTime.meridiem === null;
    if (sameMeridiem) {
      if (accTime.hours === userTime.hours) return true;
      // 24h vs 12h match (e.g. 14:30 == 2:30 pm)
      if (
        (accTime.meridiem === "pm" && accTime.hours + 12 === userTime.hours) ||
        (userTime.meridiem === "pm" && userTime.hours + 12 === accTime.hours)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Flexible IELTS Reading & Listening answer matcher that handles common
 * formatting differences (currency symbol placement, date formats, percentages,
 * times, hyphenation, number words, and leading articles) without accepting
 * wrong numbers or wrong words.
 */
export function isIeltsAnswerMatch(
  userAnswer: string,
  acceptedAnswers: string[]
): boolean {
  if (!userAnswer.trim()) return false;
  return acceptedAnswers.some((accepted) =>
    matchesSingleAccepted(userAnswer, accepted)
  );
}
