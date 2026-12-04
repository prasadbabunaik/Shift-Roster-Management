// Lightweight client-side i18n (same approach as the FTC Communication Portal):
// translations are keyed by the ENGLISH source string, so a missing key falls back
// to English and partial coverage is always safe. Add Hindi strings here.
export const HI: Record<string, string> = {
  // Sidebar sections
  Main: "मुख्य",
  "Roster & Leave": "रोस्टर एवं अवकाश",
  Approvals: "अनुमोदन",
  Administration: "प्रशासन",
  // Sidebar items
  Dashboard: "डैशबोर्ड",
  "Shift roster": "शिफ्ट रोस्टर",
  "My leave": "मेरा अवकाश",
  "My availability": "मेरी उपलब्धता",
  Replacements: "प्रतिस्थापन",
  "Shift duty & days": "शिफ्ट ड्यूटी व दिवस",
  "Shift duty & days in shift": "शिफ्ट ड्यूटी एवं शिफ्ट दिवस",
  Reports: "रिपोर्ट",
  Notifications: "सूचनाएँ",
  "Delegate approvals": "अनुमोदन प्रत्यायोजन",
  "Employees & eligibility": "कर्मचारी एवं पात्रता",
  "Departments & HoDs": "विभाग एवं विभागाध्यक्ष",
  "HoD delegation": "विभागाध्यक्ष प्रत्यायोजन",
  "Shift teams & rotation": "शिफ्ट टीम एवं रोटेशन",
  "Shift master": "शिफ्ट मास्टर",
  "Holiday calendar": "अवकाश कैलेंडर",
  "Rules & settings": "नियम एवं सेटिंग्स",
  "Audit trail": "लेखा परीक्षा लॉग",
  // Header / chrome
  "Regional Shift Roster": "क्षेत्रीय शिफ्ट रोस्टर",
  "Leave & Shift Replacement Management": "अवकाश एवं शिफ्ट प्रतिस्थापन प्रबंधन",
  Session: "सत्र",
  Profile: "प्रोफ़ाइल",
  "My profile": "मेरी प्रोफ़ाइल",
  Settings: "सेटिंग्स",
  "Sign out": "साइन आउट",
  Language: "भाषा",
  "Mark all read": "सभी पढ़े गए",
  "View all": "सभी देखें",
  "No notifications.": "कोई सूचना नहीं।",
  "View as": "इस रूप में देखें",
  "Viewing as": "इस रूप में देख रहे हैं",
  "viewing now": "अभी देख रहे हैं",
};

export const LANGUAGES = [
  { code: "en", label: "English", short: "EN" },
  { code: "hi", label: "हिंदी", short: "हिं" },
] as const;

export type Lang = (typeof LANGUAGES)[number]["code"];

export function translate(lang: Lang, key: string) {
  return lang === "hi" ? (HI[key] ?? key) : key;
}
