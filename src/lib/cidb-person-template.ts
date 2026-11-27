// Generated from the official cidb PersonUpload_TemplateV1.xlsx (supporting documents, 27 Nov 2026).
// Column keys (row 1) and display labels (row 2) are kept exactly as cidb publishes them.

export const PERSON_UPLOAD_COLUMNS = [
  {
    "key": "IDNumber",
    "label": "ID Number"
  },
  {
    "key": "AlternateIDType",
    "label": "Alternate ID Type"
  },
  {
    "key": "Title",
    "label": "Title"
  },
  {
    "key": "FirstName",
    "label": "First Name"
  },
  {
    "key": "MiddleName",
    "label": "Middle Name"
  },
  {
    "key": "Surname",
    "label": "Surname"
  },
  {
    "key": "Initials",
    "label": "Initials"
  },
  {
    "key": "DateOfBirth",
    "label": "Date of Birth - e.g 15/11/1990"
  },
  {
    "key": "Gender",
    "label": "Gender"
  },
  {
    "key": "Equity",
    "label": "Equity"
  },
  {
    "key": "DisabilityStatus",
    "label": "Disability Status"
  },
  {
    "key": "HomeLanguage",
    "label": "Home Language"
  },
  {
    "key": "Nationality",
    "label": "Nationality"
  },
  {
    "key": "CitizenResidenceStatus",
    "label": "Citizen Residence Status"
  },
  {
    "key": "EmploymentStatus",
    "label": "Employment Status"
  },
  {
    "key": "TelephoneNumber",
    "label": "Contact Telephone Number"
  },
  {
    "key": "CellPhoneNumber",
    "label": "Contact Cell Phone Number"
  },
  {
    "key": "FaxNumber",
    "label": "Contact Fax Number"
  },
  {
    "key": "Email",
    "label": "Contact E-mail"
  },
  {
    "key": "AddressPreference",
    "label": "Address Preference"
  },
  {
    "key": "PhysicalCurrentAddress1",
    "label": "Physical Current Address 1"
  },
  {
    "key": "PhysicalCurrentAddress2",
    "label": "Physical Current Address 2"
  },
  {
    "key": "PhysicalCurrentAddress3",
    "label": "Physical Current Address 3"
  },
  {
    "key": "PhysicalCurrentCode",
    "label": "Physical Current Code"
  },
  {
    "key": "PhysicalCurrentMunicipality",
    "label": "Municipality"
  },
  {
    "key": "PhysicalCurrentUrbanRural",
    "label": "Urban / Rural"
  },
  {
    "key": "PhysicalCurrentProvince",
    "label": "Physical Current Province"
  },
  {
    "key": "PhysicalHomeAddress1",
    "label": "Physical Home Address 1"
  },
  {
    "key": "PhysicalHomeAddress2",
    "label": "Physical Home Address 2"
  },
  {
    "key": "PhysicalHomeAddress3",
    "label": "Physical Home Address 3"
  },
  {
    "key": "PhysicalHomeCode",
    "label": "Physical Home Code"
  },
  {
    "key": "PhysicalHomeMunicipality",
    "label": "Municipality"
  },
  {
    "key": "PhysicalHomeUrbanRural",
    "label": "Urban / Rural"
  },
  {
    "key": "PhysicalHomeProvince",
    "label": "Physical Home Province"
  },
  {
    "key": "PostalAddress1",
    "label": "Postal Address 1"
  },
  {
    "key": "PostalAddress2",
    "label": "Postal Address 2"
  },
  {
    "key": "PostalAddress3",
    "label": "Postal Address 3"
  },
  {
    "key": "PostalCode",
    "label": "Postal Code"
  },
  {
    "key": "PostalMunicipality",
    "label": "Municipality"
  },
  {
    "key": "PostalUrbanRural",
    "label": "Urban / Rural"
  },
  {
    "key": "PostalProvince",
    "label": "Postal Province"
  }
] as const;

export type PersonUploadKey = (typeof PERSON_UPLOAD_COLUMNS)[number]["key"];

/** Drop-down lists from the template's lookup sheet */
export const PERSON_UPLOAD_LISTS: Record<string, string[]> = {
  "AlternateIDType": [
    "Passport Number",
    "Birth Certificate Number",
    "Student Number",
    "Employee Number",
    "Drivers Licence",
    "ETQA Record Number",
    "Refugee Number",
    "Temporary ID Number",
    "Work Permit Number",
    "HSRC Register Number",
    "SAQA Member ID"
  ],
  "Title": [
    "Mr",
    "Ms",
    "Mrs",
    "Miss",
    "Dr",
    "Adv",
    "Prof",
    "Rev"
  ],
  "Gender": [
    "Male",
    "Female"
  ],
  "Equity": [
    "Black: African",
    "Black: Coloured",
    "Black: Indian/Asian",
    "White"
  ],
  "DisabilityStatus": [
    "None",
    "Sight (even with glasses)",
    "Hearing (even with a hearing aid)",
    "Communication (talking, listening)",
    "Physical (moving, standing, grasping)",
    "Intellectual (difficulties in learning); retardation",
    "Emotional (behavioural or psychological)",
    "Multiple",
    "Disabled but unspecified",
    "Albinism",
    "Facial Disfigurement",
    "Psychiatric"
  ],
  "HomeLanguage": [
    "English",
    "Afrikaans",
    "Other",
    "South African Sign Language",
    "sePedi [also known as Northern Sotho / Sesotho sa Lebowa]",
    "seSotho",
    "seTswana",
    "siSwati",
    "tshiVenda",
    "isiXhosa",
    "xiTsonga",
    "isiZulu",
    "isiNdebele"
  ],
  "Nationality": [
    "South Africa",
    "SADC except SA  (i.e. NAM to ZAI)",
    "Namibia",
    "Botswana",
    "Zimbabwe",
    "Angola",
    "Mozambique",
    "Lesotho",
    "Swaziland",
    "Malawi",
    "Zambia",
    "Mauritius",
    "Tanzania",
    "Seychelles",
    "Zaire",
    "Rest of Africa",
    "European Countries",
    "Asian Countries",
    "North American Countries",
    "Central and South American Countries",
    "Australia and New Zealand",
    "Other and rest of Oceania",
    "N/A: Institution"
  ],
  "CitizenResidenceStatus": [
    "South Africa",
    "Other",
    "Dual (SA plus other)",
    "Permanent Resident"
  ],
  "EmploymentStatus": [
    "Employed",
    "Unemployed"
  ],
  "AddressPreference": [
    "Physical Current Address",
    "Physical Home Address",
    "Postal Address"
  ],
  "Municipality": [
    "Abaqulusi",
    "Aberdeen Plain",
    "Aganang",
    "Albert Luthuli",
    "Amahlathi",
    "Ba-Phalaborwa",
    "Baviaans",
    "Beaufort West",
    "Bela-Bela",
    "Benede Oranje",
    "Bergrivier",
    "Bitou",
    "Blouberg",
    "Blouberg",
    "Blue Crane Route",
    "Breede River",
    "Breede River/Winelands",
    "Breede Valley",
    "Buffalo City",
    "Bushbuckridge",
    "Camdeboo",
    "Cape Agulhas",
    "Cape Town Metro",
    "Cederberg",
    "Central Karoo",
    "Dannhauser",
    "Delmas",
    "Diamondfields",
    "Dihlabeng",
    "Dikgatlong",
    "Dipaleseng",
    "Ditsobotla",
    "Dr JS Moroka",
    "Drakenstein",
    "eDumbe",
    "Ekurhuleni Metro",
    "Elundini",
    "Emalahleni EC",
    "Emalahleni MP",
    "Emfuleni",
    "Emnambithi-Ladysmith",
    "Emthanjeni",
    "eNdondakusuka",
    "Endumeni",
    "Engcobo",
    "eThekwini Metro",
    "Ezingoleni",
    "Fetakgomo",
    "Gaints Game Reserve",
    "Gamagara",
    "Gariep",
    "Ga-Segonyana",
    "George",
    "Govan Mbeki",
    "Great Kei",
    "Greater Giyani",
    "Greater Groblersdal",
    "Greater Kokstad",
    "Greater Letaba",
    "Greater Marble Hall",
    "Greater Taung",
    "Greater Tubatse",
    "Greater Tzaneen",
    "Hantam",
    "Hessequa",
    "Hibiscus Coast",
    "Highlands",
    "Hlabisa",
    "Ikwezi",
    "Imbabazane",
    "Impendle",
    "Indaka",
    "Ingwe",
    "Inkwanca",
    "Intsika Yethu",
    "Inxuba Yethemba",
    "Johannesburg Metro",
    "Jozini",
    "Kagisano",
    "Kai Garib",
    "Kalahari",
    "Kamiesberg",
    "Kannaland",
    "Kareeberg",
    "Karoo Hoogland",
    "Kgatelopele",
    "Kgetlengrivier",
    "Kh?i-Ma",
    "Khara Hais",
    "Kheis",
    "King Sabata Dalindyebo",
    "Knysna",
    "Kopanong",
    "Kouga",
    "Kou-Kamma",
    "Kruger National Park",
    "Kungwini",
    "Kwa Sani",
    "KwaDukuza",
    "Laingsburg",
    "Lekwa",
    "Lekwa-Teemane",
    "Lepele-Nkumpi",
    "Lephalale",
    "Lesedi",
    "Letsemeng",
    "Lowveld",
    "Lukanji",
    "Madibeng",
    "Mafikeng",
    "Mafube",
    "Magareng",
    "Makana",
    "Makhado",
    "Makhuduthamaga",
    "Maletswai",
    "Maluti a Phofung",
    "Mamusa",
    "Mangaung",
    "Mantsopa",
    "Maphumulo",
    "Maquassi Hills",
    "Maruleng",
    "Masilonyana",
    "Matatiele",
    "Matjhabeng",
    "Matlosana",
    "Matzikama",
    "Mbhashe",
    "Mbizana",
    "Mbombela",
    "Mbonambi",
    "Merafong City",
    "Metsimaholo",
    "Mhlontlo",
    "Midvaal",
    "Mier",
    "Mkhambathini",
    "Mkhomazi Wilderness Area",
    "Mkhondo",
    "Mnquma",
    "Modimolle",
    "Mogalakwena",
    "Mogale City",
    "Mohokare",
    "Molemole",
    "Molopo",
    "Mooi Mpofana",
    "Mookgopong",
    "Moqhaka",
    "Moretele",
    "Moses Kotane",
    "Moshaweng",
    "Mossel Bay",
    "Msinga",
    "Msukaligwa",
    "Msunduzi",
    "Mthonjaneni",
    "Mtubatuba",
    "Musina",
    "Mutale",
    "Nala",
    "Naledi FS",
    "Naledi NW",
    "Nama Khoi",
    "Ndlambe",
    "Ndwedwe",
    "Nelson Mandela Metro",
    "Newcastle",
    "Ngqushwa",
    "Ngwathe",
    "Nkandla",
    "Nketoana",
    "Nkomazi",
    "Nkonkobe",
    "Nokeng tsa Taemane",
    "Nongoma",
    "Nquthu",
    "Ntabankulu",
    "Ntambanana",
    "Nxuba",
    "Nyandeni",
    "Okhahlamba",
    "Oudtshoorn",
    "Overberg",
    "Overstrand",
    "Phokwane",
    "Phumelela",
    "Pixley Ka Seme",
    "Polokwane",
    "Port St Johns",
    "Potchefstroom",
    "Prince Albert",
    "Qaukeni",
    "Ramotshere Moiloa",
    "Randfontein",
    "Ratlou",
    "Renosterberg",
    "Richmond",
    "Richtersveld",
    "Rustenburg",
    "Sakhisizwe",
    "Saldanha Bay",
    "Senqu",
    "Setsoto",
    "Siyancuma",
    "Siyathemba",
    "Sol Plaatjie",
    "South Cape",
    "St Lucia Park",
    "Stellenbosch",
    "Steve Tshwete",
    "Sunday's River Valley",
    "Swartland",
    "Swellendam",
    "Thaba Chweu",
    "Thabazimbi",
    "The Big Five False Bay",
    "Theewaterskloof",
    "Thembelihle",
    "Thembisile",
    "Thulamela",
    "Tokologo",
    "Tsantsabane",
    "Tshwane Metro",
    "Tsolwana",
    "Tswaing",
    "Tswelopele",
    "Ubuhlebezwe",
    "Ubuntu",
    "Ulundi",
    "Umdoni",
    "Umhlabuyalingana",
    "uMhlathuze",
    "Umjindi",
    "uMlalazi",
    "uMngeni",
    "uMshwathi",
    "Umsobomvu",
    "Umtshezi",
    "UMuziwabantu",
    "Umvoti",
    "Umzimkhulu",
    "Umzimvubu",
    "Umzumbe",
    "UPhongolo",
    "Utrecht",
    "Ventersdorp",
    "Vulamehlo",
    "West Coast",
    "Westonaria",
    "Witzenberg"
  ],
  "UrbanRural": [
    "Urban",
    "Rural"
  ],
  "Province": [
    "Western Cape",
    "Eastern Cape",
    "Northern Cape",
    "Freestate",
    "KwaZulu-Natal",
    "North West",
    "Gauteng",
    "Mpumalanga",
    "Limpopo"
  ]
};
