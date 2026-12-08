import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Language = "en" | "si" | "ta";

const translations: Record<Exclude<Language, "en">, Record<string, string>> = {
  si: {
    "Politicians": "දේශපාලනඥයන්",
    "Statements": "ප්‍රකාශ",
    "Statements,": "ප්‍රකාශ,",
    "Political Accountability Archive home": "දේශපාලන වගවීමේ ලේඛනාගාරය මුල් පිටුව",
    "Main navigation": "ප්‍රධාන සංචාලනය",
    "Archive principle": "ලේඛනාගාරයේ මූලධර්මය",
    "SRI LANKA · PUBLIC ARCHIVE": "ශ්‍රී ලංකාව · මහජන ලේඛනාගාරය",
    "The public record,": "මහජන වාර්තාව,",
    "preserved.": "සුරක්ෂිතව.",
    "Explore the public statements and commitments of Sri Lankan politicians. Search the archive, follow the evidence, and see the record in context.": "ශ්‍රී ලාංකික දේශපාලනඥයන්ගේ ප්‍රසිද්ධ ප්‍රකාශ සහ පොරොන්දු ගවේෂණය කරන්න. ලේඛනාගාරය සොයන්න, සාක්ෂි අනුගමනය කරන්න, සහ සන්දර්භය සමඟ වාර්තාව බලන්න.",
    "01 / DIRECTORY": "01 / නාමාවලිය",
    "Public information.": "මහජන තොරතුරු.",
    "A lasting record.": "සදාකාලික වාර්තාවක්.",
    "EXPLORE THE ARCHIVE": "ලේඛනාගාරය ගවේෂණය කරන්න",
    "Politician directory": "දේශපාලනඥ නාමාවලිය",
    "Loading profiles": "පැතිකඩ පූරණය වෙමින්",
    "profile": "පැතිකඩ",
    "profiles": "පැතිකඩ",
    "Search names, parties, or positions": "නම්, පක්ෂ හෝ තනතුරු සොයන්න",
    "Filter by party": "පක්ෂය අනුව පෙරන්න",
    "All parties": "සියලු පක්ෂ",
    "Please try again later.": "කරුණාකර පසුව නැවත උත්සාහ කරන්න.",
    "Search": "සොයන්න",
    "Loading the public directory…": "මහජන නාමාවලිය පූරණය වෙමින්…",
    "No profiles found": "පැතිකඩ හමු නොවීය",
    "Try another name or clear the party filter.": "වෙනත් නමක් උත්සාහ කරන්න හෝ පක්ෂ පෙරහන ඉවත් කරන්න.",
    "Politician profiles will appear here as records are reviewed and published.": "වාර්තා සමාලෝචනය කර ප්‍රකාශයට පත් කළ පසු දේශපාලනඥ පැතිකඩ මෙහි දිස්වනු ඇත.",
    "Public figure": "ප්‍රසිද්ධ පුද්ගලයෙක්",
    "Politicians may change their positions.": "දේශපාලනඥයන්ට තම ස්ථාවරයන් වෙනස් කළ හැකිය.",
    "The historical record should remain.": "ඓතිහාසික වාර්තාව එලෙසම පැවතිය යුතුය.",
    "OUR FOUNDING PRINCIPLE": "අපගේ මූලික ප්‍රතිපත්තිය",
    "Independent civic information for Sri Lanka": "ශ්‍රී ලංකාව සඳහා ස්වාධීන පුරවැසි තොරතුරු",
    "Evidence first. Context always.": "පළමුව සාක්ෂි. සැමවිටම සන්දර්භය.",
    "Browse statements ↗": "ප්‍රකාශ පිරික්සන්න ↗",
    "Loading profile…": "පැතිකඩ පූරණය වෙමින්…",
    "PUBLIC PROFILE": "මහජන පැතිකඩ",
    "Political affiliations": "දේශපාලන අනුබද්ධතා",
    "No affiliations have been published.": "අනුබද්ධතා කිසිවක් ප්‍රකාශයට පත් කර නැත.",
    "Public positions": "මහජන තනතුරු",
    "No positions have been published.": "තනතුරු කිසිවක් ප්‍රකාශයට පත් කර නැත.",
    "PUBLIC RECORD": "මහජන වාර්තාව",
    "Published statements": "ප්‍රකාශිත ප්‍රකාශ",
    "Loading records": "වාර්තා පූරණය වෙමින්",
    "record": "වාර්තාව",
    "records": "වාර්තා",
    "Browse all in the statement archive": "ප්‍රකාශ ලේඛනාගාරයේ සියල්ල පිරික්සන්න",
    "Loading published statements…": "ප්‍රකාශිත ප්‍රකාශ පූරණය වෙමින්…",
    "No statements have been published for this profile yet.": "මෙම පැතිකඩ සඳහා තවමත් ප්‍රකාශ කිසිවක් පළ කර නැත.",
    "← Politician directory": "← දේශපාලනඥ නාමාවලිය",
    "PUBLIC RECORDS": "මහජන වාර්තා",
    "in context.": "සන්දර්භය සමඟ.",
    "Search published statements and commitments. Each record links to its available sources and review status.": "ප්‍රකාශිත ප්‍රකාශ සහ පොරොන්දු සොයන්න. සෑම වාර්තාවක්ම එහි මූලාශ්‍ර සහ සමාලෝචන තත්ත්වයට සබැඳේ.",
    "Browse politician profiles ↗": "දේශපාලනඥ පැතිකඩ පිරික්සන්න ↗",
    "02 / STATEMENTS": "02 / ප්‍රකාශ",
    "Source first.": "පළමුව මූලාශ්‍රය.",
    "Context always.": "සැමවිටම සන්දර්භය.",
    "SEARCH THE ARCHIVE": "ලේඛනාගාරය සොයන්න",
    "Clear politician filter ↗": "දේශපාලනඥ පෙරහන ඉවත් කරන්න ↗",
    "Search statements": "ප්‍රකාශ සොයන්න",
    "Search quotations or politician names": "උපුටා දැක්වීම් හෝ දේශපාලනඥයන්ගේ නම් සොයන්න",
    "Statement type": "ප්‍රකාශ වර්ගය",
    "All statement types": "සියලු ප්‍රකාශ වර්ග",
    "Promise": "පොරොන්දුව",
    "Factual claim": "සත්‍ය ප්‍රකාශය",
    "Announcement": "නිවේදනය",
    "Position": "ස්ථාවරය",
    "Opinion": "මතය",
    "Other": "වෙනත්",
    "Language": "භාෂාව",
    "Filter by language": "භාෂාව අනුව පෙරන්න",
    "All": "සියල්ල",
    "English": "English",
    "Sinhala": "සිංහල",
    "Tamil": "தமிழ்",
    "No statements found": "ප්‍රකාශ හමු නොවීය",
    "Try a different search or clear a filter.": "වෙනත් සෙවුමක් උත්සාහ කරන්න හෝ පෙරහනක් ඉවත් කරන්න.",
    "Published statement records will appear here after independent review.": "ස්වාධීන සමාලෝචනයෙන් පසු ප්‍රකාශිත වාර්තා මෙහි දිස්වනු ඇත.",
    "← Previous": "← පෙර",
    "Next →": "ඊළඟ →",
    "Page": "පිටුව",
    "of": "න්",
    "← Statement archive": "← ප්‍රකාශ ලේඛනාගාරය",
    "Record unavailable": "වාර්තාව ලබාගත නොහැක",
    "Loading statement record…": "ප්‍රකාශ වාර්තාව පූරණය වෙමින්…",
    "Date not recorded": "දිනය සටහන් කර නැත",
    "Source status": "මූලාශ්‍ර තත්ත්වය",
    "Factual assessment": "සත්‍යතා ඇගයීම",
    "Context": "සන්දර්භය",
    "Sources & evidence": "මූලාශ්‍ර සහ සාක්ෂි",
    "No source links are currently available.": "දැනට මූලාශ්‍ර සබැඳි නොමැත.",
    "Published": "ප්‍රකාශිත දිනය",
    "Archived copy ↗": "සංරක්ෂිත පිටපත ↗",
    "This record reflects the archive’s review at publication. Source verification and factual assessment are distinct.": "මෙම වාර්තාව ප්‍රකාශයට පත් කරන අවස්ථාවේ ලේඛනාගාරයේ සමාලෝචනය පෙන්වයි. මූලාශ්‍ර තහවුරු කිරීම සහ සත්‍යතා ඇගයීම වෙනස් ක්‍රියාවලීන්ය.",
    "Statement archive": "ප්‍රකාශ ලේඛනාගාරය",
    "STATEMENT RECORD": "ප්‍රකාශ වාර්තාව",
    "Current": "වර්තමාන",
    "Dates not recorded": "දින සටහන් කර නැත",
    "Present": "වර්තමානය",
    "Unknown": "නොදනී",
    "verified": "තහවුරු කරන ලදී",
    "unverified": "තහවුරු කර නැත",
    "not assessed": "ඇගයීම් කර නැත",
    "partially accurate": "අර්ධ වශයෙන් නිවැරදියි",
    "mostly accurate": "බොහෝ දුරට නිවැරදියි",
    "false": "අසත්‍යයි",
    "misleading": "නොමඟ යවන සුළුයි",
    "inaccurate": "නිවැරදි නොවේ",
    "disputed": "විවාදිතයි",
    "insufficient evidence": "ප්‍රමාණවත් සාක්ෂි නොමැත",
    "supported": "සාක්ෂි සහිතයි",
    "not applicable": "අදාළ නොවේ",
    "unknown": "නොදනී",
    "Video": "වීඩියෝ",
    "Audio": "ශ්‍රව්‍ය",
    "Transcript": "පිටපත",
    "Document": "ලේඛනය",
    "Article": "ලිපිය",
    "Social post": "සමාජ මාධ්‍ය සටහන",
    "Press release": "මාධ්‍ය නිවේදනය",
    "Archived page": "සංරක්ෂිත පිටුව",
  },
  ta: {
    "Politicians": "அரசியல்வாதிகள்",
    "Statements": "கூற்றுகள்",
    "Statements,": "கூற்றுகள்,",
    "Political Accountability Archive home": "அரசியல் பொறுப்புக்கூறல் காப்பக முகப்பு",
    "Main navigation": "முதன்மை வழிசெலுத்தல்",
    "Archive principle": "காப்பகத்தின் கொள்கை",
    "SRI LANKA · PUBLIC ARCHIVE": "இலங்கை · பொதுக் காப்பகம்",
    "The public record,": "பொதுப் பதிவு,",
    "preserved.": "பாதுகாக்கப்படுகிறது.",
    "Explore the public statements and commitments of Sri Lankan politicians. Search the archive, follow the evidence, and see the record in context.": "இலங்கை அரசியல்வாதிகளின் பொதுக் கூற்றுகளையும் உறுதிமொழிகளையும் ஆராயுங்கள். காப்பகத்தில் தேடி, ஆதாரங்களைப் பின்தொடர்ந்து, சூழலுடன் பதிவைப் பாருங்கள்.",
    "01 / DIRECTORY": "01 / பட்டியல்",
    "Public information.": "பொதுத் தகவல்.",
    "A lasting record.": "நிலையான பதிவு.",
    "EXPLORE THE ARCHIVE": "காப்பகத்தை ஆராயுங்கள்",
    "Politician directory": "அரசியல்வாதிகள் பட்டியல்",
    "Loading profiles": "சுயவிவரங்கள் ஏற்றப்படுகின்றன",
    "profile": "சுயவிவரம்",
    "profiles": "சுயவிவரங்கள்",
    "Search names, parties, or positions": "பெயர்கள், கட்சிகள் அல்லது பதவிகளைத் தேடுங்கள்",
    "Filter by party": "கட்சியின்படி வடிகட்டுங்கள்",
    "All parties": "அனைத்து கட்சிகளும்",
    "Please try again later.": "பின்னர் மீண்டும் முயற்சிக்கவும்.",
    "Search": "தேடு",
    "Loading the public directory…": "பொதுப் பட்டியல் ஏற்றப்படுகிறது…",
    "No profiles found": "சுயவிவரங்கள் எதுவும் இல்லை",
    "Try another name or clear the party filter.": "வேறு பெயரை முயற்சிக்கவும் அல்லது கட்சி வடிகட்டியை நீக்கவும்.",
    "Politician profiles will appear here as records are reviewed and published.": "பதிவுகள் மதிப்பாய்வு செய்யப்பட்டு வெளியிடப்பட்டதும் அரசியல்வாதிகளின் சுயவிவரங்கள் இங்கே தோன்றும்.",
    "Public figure": "பொது நபர்",
    "Politicians may change their positions.": "அரசியல்வாதிகள் தங்கள் நிலைப்பாடுகளை மாற்றலாம்.",
    "The historical record should remain.": "வரலாற்றுப் பதிவு நிலைத்திருக்க வேண்டும்.",
    "OUR FOUNDING PRINCIPLE": "எங்கள் அடிப்படைக் கொள்கை",
    "Independent civic information for Sri Lanka": "இலங்கைக்கான சுயாதீன குடிமைத் தகவல்",
    "Evidence first. Context always.": "முதலில் ஆதாரம். எப்போதும் சூழல்.",
    "Browse statements ↗": "கூற்றுகளைப் பாருங்கள் ↗",
    "Loading profile…": "சுயவிவரம் ஏற்றப்படுகிறது…",
    "PUBLIC PROFILE": "பொதுச் சுயவிவரம்",
    "Political affiliations": "அரசியல் தொடர்புகள்",
    "No affiliations have been published.": "தொடர்புகள் எதுவும் வெளியிடப்படவில்லை.",
    "Public positions": "பொதுப் பதவிகள்",
    "No positions have been published.": "பதவிகள் எதுவும் வெளியிடப்படவில்லை.",
    "PUBLIC RECORD": "பொதுப் பதிவு",
    "Published statements": "வெளியிடப்பட்ட கூற்றுகள்",
    "Loading records": "பதிவுகள் ஏற்றப்படுகின்றன",
    "record": "பதிவு",
    "records": "பதிவுகள்",
    "Browse all in the statement archive": "கூற்றுக் காப்பகத்தில் அனைத்தையும் பாருங்கள்",
    "Loading published statements…": "வெளியிடப்பட்ட கூற்றுகள் ஏற்றப்படுகின்றன…",
    "No statements have been published for this profile yet.": "இந்தச் சுயவிவரத்திற்கு இன்னும் கூற்றுகள் வெளியிடப்படவில்லை.",
    "← Politician directory": "← அரசியல்வாதிகள் பட்டியல்",
    "PUBLIC RECORDS": "பொதுப் பதிவுகள்",
    "in context.": "சூழலுடன்.",
    "Search published statements and commitments. Each record links to its available sources and review status.": "வெளியிடப்பட்ட கூற்றுகளையும் உறுதிமொழிகளையும் தேடுங்கள். ஒவ்வொரு பதிவும் கிடைக்கும் ஆதாரங்களுடனும் மதிப்பாய்வு நிலையுடனும் இணைக்கப்பட்டுள்ளது.",
    "Browse politician profiles ↗": "அரசியல்வாதிகளின் சுயவிவரங்களைப் பாருங்கள் ↗",
    "02 / STATEMENTS": "02 / கூற்றுகள்",
    "Source first.": "முதலில் ஆதாரம்.",
    "Context always.": "எப்போதும் சூழல்.",
    "SEARCH THE ARCHIVE": "காப்பகத்தில் தேடுங்கள்",
    "Clear politician filter ↗": "அரசியல்வாதி வடிகட்டியை நீக்குங்கள் ↗",
    "Search statements": "கூற்றுகளைத் தேடுங்கள்",
    "Search quotations or politician names": "மேற்கோள்கள் அல்லது அரசியல்வாதிகளின் பெயர்களைத் தேடுங்கள்",
    "Statement type": "கூற்று வகை",
    "All statement types": "அனைத்து கூற்று வகைகளும்",
    "Promise": "உறுதிமொழி",
    "Factual claim": "உண்மைத் தகவல் கூற்று",
    "Announcement": "அறிவிப்பு",
    "Position": "நிலைப்பாடு",
    "Opinion": "கருத்து",
    "Other": "மற்றவை",
    "Language": "மொழி",
    "Filter by language": "மொழியின்படி வடிகட்டுங்கள்",
    "All": "அனைத்தும்",
    "English": "English",
    "Sinhala": "සිංහල",
    "Tamil": "தமிழ்",
    "No statements found": "கூற்றுகள் எதுவும் இல்லை",
    "Try a different search or clear a filter.": "வேறு தேடலை முயற்சிக்கவும் அல்லது வடிகட்டியை நீக்கவும்.",
    "Published statement records will appear here after independent review.": "சுயாதீன மதிப்பாய்வுக்குப் பிறகு வெளியிடப்படும் கூற்றுகள் இங்கே தோன்றும்.",
    "← Previous": "← முந்தையது",
    "Next →": "அடுத்தது →",
    "Page": "பக்கம்",
    "of": "இல்",
    "← Statement archive": "← கூற்றுக் காப்பகம்",
    "Record unavailable": "பதிவு கிடைக்கவில்லை",
    "Loading statement record…": "கூற்று பதிவு ஏற்றப்படுகிறது…",
    "Date not recorded": "தேதி பதிவு செய்யப்படவில்லை",
    "Source status": "ஆதார நிலை",
    "Factual assessment": "உண்மை மதிப்பீடு",
    "Context": "சூழல்",
    "Sources & evidence": "ஆதாரங்களும் சான்றுகளும்",
    "No source links are currently available.": "தற்போது ஆதார இணைப்புகள் இல்லை.",
    "Published": "வெளியிடப்பட்டது",
    "Archived copy ↗": "காப்பகப் பிரதி ↗",
    "This record reflects the archive’s review at publication. Source verification and factual assessment are distinct.": "இந்தப் பதிவு வெளியிடப்பட்டபோது காப்பகத்தின் மதிப்பாய்வைப் பிரதிபலிக்கிறது. ஆதாரச் சரிபார்ப்பும் உண்மை மதிப்பீடும் தனித்தனி செயல்முறைகள்.",
    "Statement archive": "கூற்றுக் காப்பகம்",
    "STATEMENT RECORD": "கூற்று பதிவு",
    "Current": "தற்போது",
    "Dates not recorded": "தேதிகள் பதிவு செய்யப்படவில்லை",
    "Present": "தற்போது",
    "Unknown": "தெரியவில்லை",
    "verified": "சரிபார்க்கப்பட்டது",
    "unverified": "சரிபார்க்கப்படவில்லை",
    "not assessed": "மதிப்பிடப்படவில்லை",
    "partially accurate": "ஓரளவு துல்லியமானது",
    "mostly accurate": "பெரும்பாலும் துல்லியமானது",
    "false": "தவறானது",
    "misleading": "தவறாக வழிநடத்துவது",
    "inaccurate": "துல்லியமற்றது",
    "disputed": "மறுக்கப்பட்டது",
    "insufficient evidence": "போதிய ஆதாரம் இல்லை",
    "supported": "ஆதரிக்கப்பட்டது",
    "not applicable": "பொருந்தாது",
    "unknown": "தெரியவில்லை",
    "Video": "காணொளி",
    "Audio": "ஒலி",
    "Transcript": "எழுத்துப் பதிவு",
    "Document": "ஆவணம்",
    "Article": "கட்டுரை",
    "Social post": "சமூக ஊடகப் பதிவு",
    "Press release": "ஊடக அறிக்கை",
    "Archived page": "காப்பகப்படுத்தப்பட்ட பக்கம்",
  },
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function getStoredLanguage(): Language {
  const saved = window.localStorage.getItem("slaa-language");
  return saved === "si" || saved === "ta" ? saved : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getStoredLanguage);
  const setLanguage = (next: Language) => {
    window.localStorage.setItem("slaa-language", next);
    setLanguageState(next);
  };
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const value = useMemo<LanguageContextValue>(
    () => ({ language, setLanguage, t: (text) => translations[language as Exclude<Language, "en">]?.[text] ?? text }),
    [language],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <select
      className="language-switcher"
      aria-label={t("Language")}
      value={language}
      onChange={(event) => setLanguage(event.target.value as Language)}
    >
      <option value="en">English</option>
      <option value="si">සිංහල</option>
      <option value="ta">தமிழ்</option>
    </select>
  );
}

export function localizedName(
  english: string,
  sinhala: string | null | undefined,
  tamil: string | null | undefined,
  language: Language,
): string {
  if (language === "si") return sinhala || english;
  if (language === "ta") return tamil || english;
  return english;
}
