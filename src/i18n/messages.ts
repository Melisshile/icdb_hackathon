export type Locale = "en" | "zu" | "af";

export const LOCALE_LABEL: Record<Locale, string> = {
  en: "English",
  zu: "isiZulu",
  af: "Afrikaans",
};

type Copy = {
  passport: string;
  registerLearner: string;
  assisted: string;
  stepYou: string;
  stepContact: string;
  stepDetails: string;
  stepConsent: string;
  which: string;
  learner: string;
  learnerD: string;
  student: string;
  studentD: string;
  candidate: string;
  candidateD: string;
  yourContact: string;
  learnerContact: string;
  contactHelp: string;
  assistedContactHelp: string;
  sendCode: string;
  sending: string;
  enterCode: string;
  back: string;
  continue: string;
  details: string;
  detailsHelp: string;
  firstName: string;
  surname: string;
  discipline: string;
  level: string;
  province: string;
  town: string;
  optional: string;
  college: string;
  notListed: string;
  choose: string;
  idSummary: string;
  idHelp: string;
  gender: string;
  preferNot: string;
  female: string;
  male: string;
  guardian: string;
  whoSees: string;
  consentHelp: string;
  privacy: string;
  crossBorder: string;
  createProfile: string;
  creating: string;
  welcome: string;
  learnerRegistered: string;
  already: string;
  logbook: string;
  newEntry: string;
  date: string;
  hours: string;
  lessHours: string;
  moreHours: string;
  project: string;
  outcome: string;
  what: string;
  notes: string;
  evidence: string;
  takePhoto: string;
  saveMentor: string;
  saving: string;
  savedPhone: string;
  savedPhoneHelp: string;
  addAnother: string;
  consentTitle: string;
  consentSubtitle: string;
  whatTheyGet: string;
  sharing: string;
  withdrawn: string;
  declined: string;
  notAsked: string;
  withdraw: string;
  share: string;
  privacyLink: string;
};

const en: Copy = {
  passport: "Create your BUILD Passport",
  registerLearner: "Register a learner",
  assisted: "Assisted registration. Ask the learner for each consent choice. Do not decide for them.",
  stepYou: "You are a...",
  stepContact: "Verify phone/email",
  stepDetails: "Your details",
  stepConsent: "Sharing & consent",
  which: "Which one describes you best?",
  learner: "Learner",
  learnerD: "Apprentice, artisan or occupational learner (trade, QCTO, skills programme)",
  student: "Student",
  studentD: "University or TVET student who needs workplace hours",
  candidate: "Candidate",
  candidateD: "Graduate working towards a professional council",
  yourContact: "Your cellphone number or email",
  learnerContact: "Learner's cellphone or email",
  contactHelp: "We send a one-time code. No password needed.",
  assistedContactHelp: "The learner will sign in with it later.",
  sendCode: "Send code",
  sending: "Sending...",
  enterCode: "Enter the 6-digit code.",
  back: "Back",
  continue: "Continue",
  details: "A few details",
  detailsHelp: "We only ask what is needed for your logbook and for matching.",
  firstName: "First name",
  surname: "Surname",
  discipline: "Discipline / trade",
  level: "Qualification level",
  province: "Province",
  town: "Town / municipality",
  optional: "Optional",
  college: "College / university",
  notListed: "Not listed / none",
  choose: "Choose...",
  idSummary: "Optional: SA ID for the eligibility check",
  idHelp: "Your ID is checked, then stored only as a one-way code and the last 4 digits. We do not keep the full number.",
  gender: "Gender, if you want it recorded",
  preferNot: "Prefer not to say",
  female: "Female",
  male: "Male",
  guardian: "If this person is under 18, a parent or guardian agrees to this registration.",
  whoSees: "Who may see your record?",
  consentHelp: "Everything is off until you switch it on. You can change or withdraw this later. Each choice gets a receipt.",
  privacy: "Read the privacy notice",
  crossBorder: "I agree that this record may be stored in the United States until the database is hosted in South Africa.",
  createProfile: "Create my profile",
  creating: "Creating...",
  welcome: "Welcome to the cidb LMS",
  learnerRegistered: "Learner registered",
  already: "This phone or email is already registered. Use Sign in on the home page.",
  logbook: "My logbook",
  newEntry: "New logbook entry",
  date: "Date",
  hours: "Hours",
  lessHours: "Fewer hours",
  moreHours: "More hours",
  project: "Site / project",
  outcome: "Which section does this work count towards?",
  what: "What did you do?",
  notes: "Notes (optional)",
  evidence: "Evidence (photo or document)",
  takePhoto: "Take photo or choose a file",
  saveMentor: "Save and send to mentor",
  saving: "Saving...",
  savedPhone: "Saved on your phone",
  savedPhoneHelp: "No connection right now. This entry will be sent when you are back online.",
  addAnother: "Add another",
  consentTitle: "Sharing and consent",
  consentSubtitle: "You decide who sees your record. You can change it at any time. Every change gets a receipt.",
  whatTheyGet: "What they get",
  sharing: "Sharing",
  withdrawn: "Withdrawn",
  declined: "Declined",
  notAsked: "Not asked yet",
  withdraw: "Withdraw",
  share: "Share",
  privacyLink: "Privacy notice",
};

const zu: Copy = {
  ...en,
  passport: "Dala i-BUILD Passport yakho",
  registerLearner: "Bhalisa umfundi",
  assisted: "Ukubhalisa okusizwayo. Buza umfundi ngemvume ngayinye. Unganqumi ngaye.",
  stepYou: "Ungubani...",
  stepContact: "Qinisekisa ucingo/imeyili",
  stepDetails: "Imininingwane yakho",
  stepConsent: "Ukwabelana nemvume",
  which: "Yikuphi okukusho kahle?",
  learner: "Umfundi",
  learnerD: "Umfundi womsebenzi, i-artisan noma umfundi wohlelo lokufunda",
  student: "Umfundi wesikole",
  studentD: "Umfundi wasenyuvesi noma e-TVET odinga amahora emsebenzini",
  candidate: "Okhethelwe ukubhalisa",
  candidateD: "Oqeda izifundo, ufuna ukubhaliswa emkhandlwini",
  yourContact: "Inombolo yakho yocingo noma i-imeyili",
  learnerContact: "Ucingo noma i-imeyili yomfundi",
  contactHelp: "Sithumela ikhodi yesikhathi esisodwa. Akukho phasiwedi.",
  assistedContactHelp: "Umfundi uzongena ngayo kamuva.",
  sendCode: "Thumela ikhodi",
  sending: "Iyathunyelwa...",
  enterCode: "Faka ikhodi yezinombolo eziyisi-6.",
  back: "Emuva",
  continue: "Qhubeka",
  details: "Imininingwane embalwa",
  detailsHelp: "Sibuza lokho okudingekayo kubhukwana lakho nokufaniswa komsebenzi kuphela.",
  firstName: "Igama",
  surname: "Isibongo",
  discipline: "Umkhakha / umsebenzi",
  level: "Izinga lemfundo",
  province: "Isifundazwe",
  town: "Idolobha / umasipala",
  optional: "Akuphoqelekile",
  college: "Ikolishi / inyuvesi",
  notListed: "Ayikho ohlwini",
  choose: "Khetha...",
  idSummary: "Akuphoqelekile: i-ID yaseNingizimu Afrika",
  idHelp: "I-ID ihlolwa, bese igcinwa njengekhodi engabuyiseki nezinombolo zokugcina ezi-4. Asigcini inombolo ephelele.",
  gender: "Ubulili, uma ufuna bugcinwe",
  preferNot: "Ngikhetha ukungasho",
  female: "Owesifazane",
  male: "Owesilisa",
  guardian: "Uma lo muntu engaphansi kweminyaka eyi-18, umzali noma umnakekeli uyavuma lokhu kubhalisa.",
  whoSees: "Ubani ongabona irekhodi lakho?",
  consentHelp: "Konke kuvaliwe uze ukuvule. Ungakushintsha noma uhoxise kamuva. Ukukhetha ngakunye kuthola irisidi.",
  privacy: "Funda isaziso sobumfihlo",
  crossBorder: "Ngiyavuma ukuthi le rekhodi ingagcinwa e-United States kuze kube yilapho i-database isingathwa eNingizimu Afrika.",
  createProfile: "Dala iphrofayela yami",
  creating: "Iyadalwa...",
  welcome: "Siyakwamukela ku-cidb LMS",
  learnerRegistered: "Umfundi ubhalisiwe",
  already: "Le nombolo noma i-imeyili isivele ibhalisiwe. Sebenzisa Ukungena ekhasini lasekhaya.",
  logbook: "Ibhuqwana lami",
  newEntry: "Ukufaka okusha ebhukwaneni",
  date: "Usuku",
  hours: "Amahora",
  lessHours: "Amahora ambalwa",
  moreHours: "Amahora amaningi",
  project: "Isayithi / iphrojekthi",
  outcome: "Lo msebenzi ubalela kusiphi isigaba?",
  what: "Wenzeni?",
  notes: "Amanothi (akuphoqelekile)",
  evidence: "Ubufakazi (isithombe noma idokhumenti)",
  takePhoto: "Thatha isithombe noma ukhethe ifayela",
  saveMentor: "Londoloza bese uthumela kumeluleki",
  saving: "Iyalondolozwa...",
  savedPhone: "Ilondoloziwe ocingweni lwakho",
  savedPhoneHelp: "Ayikho i-inthanethi manje. Lokhu kuzothunyelwa uma ubuyile ku-inthanethi.",
  addAnother: "Engeza okunye",
  consentTitle: "Ukwabelana nemvume",
  consentSubtitle: "Wena unquma ukuthi ubani obona irekhodi lakho. Ungakushintsha noma nini. Ukushintsha ngakunye kuthola irisidi.",
  whatTheyGet: "Abakutholayo",
  sharing: "Uyabelana",
  withdrawn: "Kuhoxisiwe",
  declined: "Kunqatshiwe",
  notAsked: "Awukakubuzwa",
  withdraw: "Hoxisa",
  share: "Yabelana",
  privacyLink: "Isaziso sobumfihlo",
};

const af: Copy = {
  ...en,
  passport: "Skep jou BUILD-paspoort",
  registerLearner: "Registreer 'n leerder",
  assisted: "Bygestane registrasie. Vra die leerder vir elke toestemming. Moenie vir hulle besluit nie.",
  stepYou: "Jy is 'n...",
  stepContact: "Bevestig foon/e-pos",
  stepDetails: "Jou besonderhede",
  stepConsent: "Deling en toestemming",
  which: "Watter een beskryf jou die beste?",
  learner: "Leerder",
  learnerD: "Leerling, ambagsman of beroepstudent",
  student: "Student",
  studentD: "Universiteit- of TVET-student wat werkplekure nodig het",
  candidate: "Kandidaat",
  candidateD: "Gegradueerde wat by 'n professionele raad wil registreer",
  yourContact: "Jou selfoonnommer of e-pos",
  learnerContact: "Leerder se selfoon of e-pos",
  contactHelp: "Ons stuur 'n eenmalige kode. Geen wagwoord nie.",
  assistedContactHelp: "Die leerder sal later daarmee aanmeld.",
  sendCode: "Stuur kode",
  sending: "Stuur...",
  enterCode: "Voer die 6-syfer kode in.",
  back: "Terug",
  continue: "Gaan voort",
  details: "'n Paar besonderhede",
  detailsHelp: "Ons vra net wat nodig is vir jou logboek en passing.",
  firstName: "Naam",
  surname: "Van",
  discipline: "Vakgebied / ambag",
  level: "Kwalifikasievlak",
  province: "Provinsie",
  town: "Dorp / munisipaliteit",
  optional: "Opsioneel",
  college: "Kollege / universiteit",
  notListed: "Nie gelys nie",
  choose: "Kies...",
  idSummary: "Opsioneel: SA ID vir die geskiktheidstoets",
  idHelp: "Jou ID word nagegaan en dan net as 'n eenrigtingkode en die laaste 4 syfers gestoor. Ons hou nie die volle nommer nie.",
  gender: "Geslag, as jy wil hê dit aangeteken word",
  preferNot: "Verkies om nie te sê nie",
  female: "Vroulik",
  male: "Manlik",
  guardian: "As hierdie persoon onder 18 is, stem 'n ouer of voog tot hierdie registrasie in.",
  whoSees: "Wie mag jou rekord sien?",
  consentHelp: "Alles is af totdat jy dit aansit. Jy kan dit later verander of terugtrek. Elke keuse kry 'n kwitansie.",
  privacy: "Lees die privaatheidskennisgewing",
  crossBorder: "Ek stem in dat hierdie rekord in die Verenigde State gehou mag word totdat die databasis in Suid-Afrika gehuisves word.",
  createProfile: "Skep my profiel",
  creating: "Skep...",
  welcome: "Welkom by die cidb LMS",
  learnerRegistered: "Leerder geregistreer",
  already: "Hierdie foon of e-pos is reeds geregistreer. Gebruik Meld aan op die tuisblad.",
  logbook: "My logboek",
  newEntry: "Nuwe logboekinskrywing",
  date: "Datum",
  hours: "Ure",
  lessHours: "Minder ure",
  moreHours: "Meer ure",
  project: "Terrein / projek",
  outcome: "Vir watter afdeling tel hierdie werk?",
  what: "Wat het jy gedoen?",
  notes: "Notas (opsioneel)",
  evidence: "Bewys (foto of dokument)",
  takePhoto: "Neem 'n foto of kies 'n lêer",
  saveMentor: "Stoor en stuur aan die mentor",
  saving: "Stoor...",
  savedPhone: "Op jou foon gestoor",
  savedPhoneHelp: "Geen verbinding nie. Hierdie inskrywing sal gestuur word wanneer jy weer aanlyn is.",
  addAnother: "Voeg nog een by",
  consentTitle: "Deling en toestemming",
  consentSubtitle: "Jy besluit wie jou rekord sien. Jy kan dit enige tyd verander. Elke verandering kry 'n kwitansie.",
  whatTheyGet: "Wat hulle kry",
  sharing: "Deel",
  withdrawn: "Teruggetrek",
  declined: "Geweier",
  notAsked: "Nog nie gevra nie",
  withdraw: "Trek terug",
  share: "Deel",
  privacyLink: "Privaatheidskennisgewing",
};

const ALL: Record<Locale, Copy> = { en, zu, af };

export function copyFor(locale: Locale): Copy {
  return ALL[locale];
}

export function readLocale(value: string | undefined): Locale {
  return value === "zu" || value === "af" ? value : "en";
}
