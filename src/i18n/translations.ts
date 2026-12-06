export type AppLanguage = 'en' | 'hi' | 'te';

export interface TranslationDict {
  brandName: string;
  tagline: string;
  citizenPortal: string;
  authorityPortal: string;
  nav: {
    dashboard: string;
    reportViolation: string;
    myReports: string;
    rewards: string;
    leaderboard: string;
    notifications: string;
    aiAssistant: string;
    profile: string;
    help: string;
    signOut: string;
  };
  auth: {
    citizenLoginTitle: string;
    citizenRegisterTitle: string;
    emailOrPhone: string;
    password: string;
    rememberMe: string;
    forgotPassword: string;
    signIn: string;
    signInGoogle: string;
    createAccount: string;
    fullName: string;
    phone: string;
    email: string;
    state: string;
    district: string;
    city: string;
    privacyConsent: string;
    sendOtp: string;
    verifyOtp: string;
    otpCode: string;
  };
  dashboard: {
    quickReportCta: string;
    totalReports: string;
    verified: string;
    pending: string;
    rejected: string;
    points: string;
    streak: string;
    badges: string;
    weeklyActivity: string;
    recentHistory: string;
    nationalImpact: string;
  };
  reportForm: {
    title: string;
    uploadEvidence: string;
    aiExtractPlate: string;
    vehicleNumber: string;
    noPlateOption: string;
    violationCategory: string;
    detectGps: string;
    address: string;
    notes: string;
    submitReport: string;
    analyzingEvidence: string;
    qualityScore: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    filter: string;
    search: string;
    exportCsv: string;
    noData: string;
    language: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  en: {
    brandName: 'NAGARARAKSHA',
    tagline: 'Smarter Citizens. Safer Roads. Stronger India.',
    citizenPortal: 'Citizen Portal',
    authorityPortal: 'Government Portal',
    nav: {
      dashboard: 'Dashboard',
      reportViolation: 'Report Violation',
      myReports: 'My Reports',
      rewards: 'Points & Rewards',
      leaderboard: 'Leaderboard',
      notifications: 'Notifications',
      aiAssistant: 'AI Guide',
      profile: 'Profile & Privacy',
      help: 'Help Center',
      signOut: 'Sign Out',
    },
    auth: {
      citizenLoginTitle: 'Citizen Portal Sign In',
      citizenRegisterTitle: 'Register as a Civic Reporter',
      emailOrPhone: 'Email or Mobile Number',
      password: 'Password',
      rememberMe: 'Keep me signed in',
      forgotPassword: 'Forgot password?',
      signIn: 'Sign In',
      signInGoogle: 'Continue with Google',
      createAccount: 'Create Citizen Account',
      fullName: 'Full Name',
      phone: 'Mobile Number (+91)',
      email: 'Email Address',
      state: 'State / Union Territory',
      district: 'District',
      city: 'City / Town',
      privacyConsent: 'I consent to civic data processing under the Digital Personal Data Protection (DPDP) Act and Google Maps End User Terms.',
      sendOtp: 'Send Verification OTP',
      verifyOtp: 'Verify OTP & Complete',
      otpCode: '6-Digit Verification OTP',
    },
    dashboard: {
      quickReportCta: 'Report a Traffic Violation',
      totalReports: 'Total Reports',
      verified: 'Verified',
      pending: 'Pending Review',
      rejected: 'Rejected',
      points: 'Civic Points',
      streak: 'Active Streak',
      badges: 'Earned Badges',
      weeklyActivity: 'Weekly Reporting Activity',
      recentHistory: 'Recent Submissions',
      nationalImpact: 'Anonymized National Road Impact',
    },
    reportForm: {
      title: 'Submit Traffic Violation Evidence',
      uploadEvidence: 'Upload up to 3 Photos or Videos (JPG/PNG ≤ 10MB, MP4/MOV ≤ 50MB)',
      aiExtractPlate: 'AI Extract Plate & Analyze',
      vehicleNumber: 'Vehicle Registration Number',
      noPlateOption: 'No Number Plate Visible',
      violationCategory: 'Violation Category',
      detectGps: 'Detect Current GPS',
      address: 'Road / Street Address',
      notes: 'Additional Context Notes',
      submitReport: 'Submit Verified Report',
      analyzingEvidence: 'Analyzing with Gemini Vision...',
      qualityScore: 'Evidence Quality Score',
    },
    common: {
      loading: 'Loading data...',
      save: 'Save Changes',
      cancel: 'Cancel',
      filter: 'Filter',
      search: 'Search',
      exportCsv: 'Export CSV',
      noData: 'No records found.',
      language: 'Language',
    },
  },
  hi: {
    brandName: 'नगररक्षा (NAGARARAKSHA)',
    tagline: 'जागरूक नागरिक। सुरक्षित सड़कें। सशक्त भारत।',
    citizenPortal: 'नागरिक पोर्टल',
    authorityPortal: 'सरकारी पोर्टल',
    nav: {
      dashboard: 'डैशबोर्ड',
      reportViolation: 'उल्लंघन रिपोर्ट करें',
      myReports: 'मेरी रिपोर्ट्स',
      rewards: 'अंक और पुरस्कार',
      leaderboard: 'लीडरबोर्ड',
      notifications: 'सूचनाएं',
      aiAssistant: 'एआई मार्गदर्शक',
      profile: 'प्रोफ़ाइल और गोपनीयता',
      help: 'सहायता केंद्र',
      signOut: 'साइन आउट',
    },
    auth: {
      citizenLoginTitle: 'नागरिक पोर्टल लॉगिन',
      citizenRegisterTitle: 'नागरिक रिपोर्टर पंजीकरण',
      emailOrPhone: 'ईमेल या मोबाइल नंबर',
      password: 'पासवर्ड',
      rememberMe: 'मुझे लॉगिन रखें',
      forgotPassword: 'पासवर्ड भूल गए?',
      signIn: 'लॉगिन करें',
      signInGoogle: 'Google के साथ जारी रखें',
      createAccount: 'नागरिक खाता बनाएं',
      fullName: 'पूरा नाम',
      phone: 'मोबाइल नंबर (+91)',
      email: 'ईमेल पता',
      state: 'राज्य / केंद्र शासित प्रदेश',
      district: 'ज़िला',
      city: 'शहर / नगर',
      privacyConsent: 'मैं DPDP अधिनियम और Google Maps उपयोगकर्ता शर्तों के अंतर्गत नागरिक डेटा प्रसंस्करण की सहमति देता/देती हूँ।',
      sendOtp: 'OTP भेजें',
      verifyOtp: 'OTP सत्यापित करें',
      otpCode: '6-अंकीय OTP कोड',
    },
    dashboard: {
      quickReportCta: 'यातायात उल्लंघन की रिपोर्ट करें',
      totalReports: 'कुल रिपोर्ट्स',
      verified: 'सत्यापित',
      pending: 'समीक्षाधीन',
      rejected: 'अस्वीकृत',
      points: 'नागरिक अंक',
      streak: 'सक्रिय स्ट्रीक',
      badges: 'अर्जित बैज',
      weeklyActivity: 'साप्ताहिक रिपोर्टिंग गतिविधि',
      recentHistory: 'हालिया सबमिशन',
      nationalImpact: 'राष्ट्रीय सड़क सुरक्षा प्रभाव',
    },
    reportForm: {
      title: 'यातायात उल्लंघन प्रमाण जमा करें',
      uploadEvidence: 'अधिकतम 3 फ़ोटो या वीडियो अपलोड करें (JPG/PNG ≤ 10MB, MP4/MOV ≤ 50MB)',
      aiExtractPlate: 'AI से नंबर प्लेट पहचानें',
      vehicleNumber: 'वाहन पंजीकरण संख्या',
      noPlateOption: 'नंबर प्लेट उपलब्ध नहीं',
      violationCategory: 'उल्लंघन श्रेणी',
      detectGps: 'वर्तमान GPS प्राप्त करें',
      address: 'सड़क / स्थान का पता',
      notes: 'अतिरिक्त विवरण',
      submitReport: 'रिपोर्ट जमा करें',
      analyzingEvidence: 'Gemini Vision विश्लेषण जारी...',
      qualityScore: 'प्रमाण गुणवत्ता स्कोर',
    },
    common: {
      loading: 'डेटा लोड हो रहा है...',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      filter: 'फ़िल्टर',
      search: 'खोजें',
      exportCsv: 'CSV निर्यात करें',
      noData: 'कोई रिकॉर्ड नहीं मिला।',
      language: 'भाषा',
    },
  },
  te: {
    brandName: 'నగరరక్ష (NAGARARAKSHA)',
    tagline: 'తెలివైన పౌరులు. సురక్షిత రహదారులు. శక్తివంతమైన భారత్.',
    citizenPortal: 'పౌర పోర్టల్',
    authorityPortal: 'ప్రభుత్వ పోర్టల్',
    nav: {
      dashboard: 'డాష్‌బోర్డ్',
      reportViolation: 'ఉల్లంఘన నివేదించండి',
      myReports: 'నా నివేదికలు',
      rewards: 'పాయింట్లు & రివార్డులు',
      leaderboard: 'లీడర్‌బోర్డ్',
      notifications: 'నోటిఫికేషన్లు',
      aiAssistant: 'AI సహాయకుడు',
      profile: 'ప్రొఫైల్ & గోప్యత',
      help: 'సహాయ కేంద్రం',
      signOut: 'సైన్ అవుట్',
    },
    auth: {
      citizenLoginTitle: 'పౌర పోర్టల్ లాగిన్',
      citizenRegisterTitle: 'పౌర రిపోర్టర్ నమోదు',
      emailOrPhone: 'ఇమెయిల్ లేదా మొబైల్ నంబర్',
      password: 'పాస్‌వర్డ్',
      rememberMe: 'నన్ను లాగిన్ చేసి ఉంచండి',
      forgotPassword: 'పాస్‌వర్డ్ మర్చిపోయారా?',
      signIn: 'లాగిన్ చేయండి',
      signInGoogle: 'Google తో కొనసాగండి',
      createAccount: 'పౌర ఖాతా సృష్టించండి',
      fullName: 'పూర్తి పేరు',
      phone: 'మొబైల్ నంబర్ (+91)',
      email: 'ఇమెయిల్ చిరునామా',
      state: 'రాష్ట్రం / కేంద్ర పాలిత ప్రాంతం',
      district: 'జిల్లా',
      city: 'నగరం / పట్టణం',
      privacyConsent: 'DPDP చట్టం మరియు Google Maps నిబంధనల ప్రకారం డేటా ప్రాసెసింగ్‌కు నేను అంగీకరిస్తున్నాను.',
      sendOtp: 'OTP పంపండి',
      verifyOtp: 'OTP ధృవీకరించండి',
      otpCode: '6-అంకెల OTP కోడ్',
    },
    dashboard: {
      quickReportCta: 'ట్రాఫిక్ ఉల్లంఘనను నివేదించండి',
      totalReports: 'మొత్తం నివేదికలు',
      verified: 'ధృవీకరించబడినవి',
      pending: 'పరిశీలనలో ఉన్నవి',
      rejected: 'తిరస్కరించబడినవి',
      points: 'పౌర పాయింట్లు',
      streak: 'నిరంతర స్ట్రీక్',
      badges: 'పొందిన బ్యాడ్జ్‌లు',
      weeklyActivity: 'వారపు నివేదిక కార్యకలాపం',
      recentHistory: 'ఇటీవలి నివేదికలు',
      nationalImpact: 'జాతీయ రహదారి భద్రతా ప్రభావం',
    },
    reportForm: {
      title: 'ట్రాఫిక్ ఉల్లంఘన ఆధారాలు సమర్పించండి',
      uploadEvidence: 'గరిష్టంగా 3 ఫోటోలు లేదా వీడియోలు అప్‌లోడ్ చేయండి',
      aiExtractPlate: 'AI నంబర్ ప్లేట్ గుర్తింపు',
      vehicleNumber: 'వాహన రిజిస్ట్రేషన్ నంబర్',
      noPlateOption: 'నంబర్ ప్లేట్ లేదు',
      violationCategory: 'ఉల్లంఘన వర్గం',
      detectGps: 'ప్రస్తుత GPS గుర్తించండి',
      address: 'రోడ్డు / వీధి చిరునామా',
      notes: 'అదనపు వివరాలు',
      submitReport: 'నివేదిక సమర్పించండి',
      analyzingEvidence: 'Gemini Vision విశ్లేషణ జరుగుతోంది...',
      qualityScore: 'ఆధార నాణ్యత స్కోరు',
    },
    common: {
      loading: 'డేటా లోడ్ అవుతోంది...',
      save: 'సేవ్ చేయండి',
      cancel: 'రద్దు చేయండి',
      filter: 'ఫిల్టర్',
      search: 'వెతకండి',
      exportCsv: 'CSV ఎగుమతి',
      noData: 'రికార్డులు కనుగొనబడలేదు.',
      language: 'భాష',
    },
  },
};
