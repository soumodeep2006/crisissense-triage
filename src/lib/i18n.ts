export type UiLanguage = "en" | "bn" | "hi";

export interface UiDictionary {
  appTitle: string;
  appSubtitle: string;
  trustPanelBtn: string;
  simulateNightBtn: string;
  simulatingProgress: string;
  stopSimulationBtn: string;
  clearQueueBtn: string;
  exportSitrepBtn: string;
  sitrepCopiedToast: string;
  sitrepEmptyToast: string;
  confirmedMappedToast: string;
  confirmedUnmappedToast: string;
  quickSamplesLabel: string;
  inspectTraceBtn: string;
  hideTraceBtn: string;
  tracePipelineTitle: string;
  traceStageExtractor: string;
  traceStagePrioritizer: string;
  traceStageDeduper: string;
  traceStagePlanner: string;
  traceStageAuditor: string;
  tracePiiMaskedNote: string;
  tracePiiCleanNote: string;
  intakeTitle: string;
  intakeSubtitle: string;
  singleMode: string;
  bulkMode: string;
  inputPlaceholderSingle: string;
  inputPlaceholderBulk: string;
  voiceStart: string;
  voiceStop: string;
  voiceUnsupported: string;
  submitTriage: string;
  submittingTriage: string;
  statsTotal: string;
  statsCritical: string;
  statsNeedsVerification: string;
  statsVerifiedOnMap: string;
  queueTitle: string;
  queueEmpty: string;
  filterAll: string;
  filterCritical: string;
  filterHigh: string;
  filterMedium: string;
  filterLow: string;
  filterNeedsVerification: string;
  unknown: string;
  locationLabel: string;
  peopleLabel: string;
  injuriesLabel: string;
  languageLabel: string;
  confidenceLabel: string;
  mergedReports: string;
  priorityReasonLabel: string;
  suggestedResourcesLabel: string;
  advisoryOnlyNote: string;
  approveSuggestion: string;
  suggestionApproved: string;
  needsHumanVerification: string;
  operatorVerified: string;
  operatorRejected: string;
  confirmBtn: string;
  editBtn: string;
  rejectBtn: string;
  saveAndConfirmBtn: string;
  cancelBtn: string;
  auditTrailLabel: string;
  modeGemini: string;
  modeFallback: string;
  mapTitle: string;
  mapRuleBanner: string;
  mapVerifiedCount: string;
  mapExcludedCount: string;
  mapEmptyNotice: string;
  trustTitle: string;
  trustSubtitle: string;
  trustRunEval: string;
  trustRunningEval: string;
  trustAccuracy: string;
  trustHallucinationRate: string;
  trustCasesEvaluated: string;
  trustClose: string;
  trustExpected: string;
  trustActual: string;
  trustPass: string;
  trustMiss: string;
  trustHallucinatedTag: string;
}

export const UI_TRANSLATIONS: Record<UiLanguage, UiDictionary> = {
  en: {
    appTitle: "CrisisSense: AI Emergency Triage Command Center",
    appSubtitle:
      "Multi-agent decision-support intake for West Bengal disaster response (English / বাংলা / हिन्दी)",
    trustPanelBtn: "Trust & Eval Panel",
    simulateNightBtn: "Simulate Night (12)",
    simulatingProgress: "Simulating Night Stream",
    stopSimulationBtn: "Stop Simulation",
    clearQueueBtn: "Clear Queue",
    exportSitrepBtn: "Export SITREP",
    sitrepCopiedToast: "SITREP copied to clipboard & downloaded for confirmed incidents.",
    sitrepEmptyToast: "Confirm at least one incident before exporting a SITREP.",
    confirmedMappedToast: "Incident confirmed & glowing pin plotted on tactical map.",
    confirmedUnmappedToast: "Incident confirmed (no resolved WB coordinates for map pin).",
    quickSamplesLabel: "Quick Intake Samples",
    inspectTraceBtn: "Inspect 5-Agent Trace",
    hideTraceBtn: "Hide 5-Agent Trace",
    tracePipelineTitle: "5-Agent Decision & Safety Trace",
    traceStageExtractor: "1. Extractor",
    traceStagePrioritizer: "2. Prioritizer",
    traceStageDeduper: "3. Deduper",
    traceStagePlanner: "4. Planner",
    traceStageAuditor: "5. Auditor",
    tracePiiMaskedNote: "PII sanitized & masked before LLM ingestion",
    tracePiiCleanNote: "HTML/delimiter sanitized; no phone/email PII detected",
    intakeTitle: "Citizen Distress Intake",
    intakeSubtitle:
      "Submit single reports, paste newline-separated bulk messages, or dictate via microphone.",
    singleMode: "Single Report",
    bulkMode: "Bulk (Newline-Separated)",
    inputPlaceholderSingle:
      "e.g. SOS! Durgachak Haldia te jol bere geche, 5 jon chhat e atke ache...",
    inputPlaceholderBulk:
      "Paste multiple citizen messages, one per line...",
    voiceStart: "Voice Input",
    voiceStop: "Stop Listening",
    voiceUnsupported: "Web Speech API is unavailable in this browser.",
    submitTriage: "Run Triage Pipeline",
    submittingTriage: "Running 5-Agent Pipeline...",
    statsTotal: "Total Cards",
    statsCritical: "Critical",
    statsNeedsVerification: "Needs Verification",
    statsVerifiedOnMap: "Verified Map Pins",
    queueTitle: "Prioritized Triage Queue",
    queueEmpty:
      "No triage reports yet. Submit a citizen message or click \"Simulate Night\" to replay a disaster stream.",
    filterAll: "All",
    filterCritical: "Critical",
    filterHigh: "High",
    filterMedium: "Medium",
    filterLow: "Low",
    filterNeedsVerification: "Needs Verification",
    unknown: "Unknown",
    locationLabel: "Location",
    peopleLabel: "People Affected",
    injuriesLabel: "Injuries",
    languageLabel: "Detected Lang",
    confidenceLabel: "Confidence",
    mergedReports: "Merged Reports",
    priorityReasonLabel: "Priority Rationale",
    suggestedResourcesLabel: "Suggested Teams & Relief Resources",
    advisoryOnlyNote: "Advisory recommendation only — never auto-dispatched.",
    approveSuggestion: "Approve Suggestion",
    suggestionApproved: "Suggestion Approved",
    needsHumanVerification: "Needs Human Verification",
    operatorVerified: "Operator Verified",
    operatorRejected: "Rejected / Dismissed",
    confirmBtn: "Confirm",
    editBtn: "Edit",
    rejectBtn: "Reject",
    saveAndConfirmBtn: "Save & Confirm",
    cancelBtn: "Cancel",
    auditTrailLabel: "Auditor & Safety Notes",
    modeGemini: "Gemini Pipeline",
    modeFallback: "Deterministic Fallback",
    mapTitle: "Verified Incident Map (West Bengal / Haldia)",
    mapRuleBanner:
      "Safety Gate: Pins plot ONLY for reports with a valid resolved location AND explicit operator confirmation.",
    mapVerifiedCount: "Verified & Plotted",
    mapExcludedCount: "Excluded (Unverified / No Coords)",
    mapEmptyNotice:
      "No operator-confirmed incidents with mappable locations yet. Confirm a located card in the queue to plot it.",
    trustTitle: "Trust & Ground-Truth Evaluation Panel",
    trustSubtitle:
      "Evaluates the live triage pipeline against 10 labelled multilingual & adversarial test cases.",
    trustRunEval: "Run 10-Case Evaluation",
    trustRunningEval: "Evaluating Dataset",
    trustAccuracy: "Pipeline Accuracy",
    trustHallucinationRate: "Hallucination Rate",
    trustCasesEvaluated: "Cases Evaluated",
    trustClose: "Close",
    trustExpected: "Expected",
    trustActual: "Observed",
    trustPass: "Aligned",
    trustMiss: "Mismatch",
    trustHallucinatedTag: "Hallucination Detected",
  },
  bn: {
    appTitle: "CrisisSense: এআই জরুরি ট্রায়াজ কমান্ড সেন্টার",
    appSubtitle:
      "পশ্চিমবঙ্গ দুর্যোগ মোকাবিলায় বহু-এজেন্ট সিদ্ধান্ত-সহায়ক ব্যবস্থা (English / বাংলা / हिन्दी)",
    trustPanelBtn: "ট্রাস্ট ও মূল্যায়ন প্যানেল",
    simulateNightBtn: "নাইট সিমুলেশন (১২টি বার্তা)",
    simulatingProgress: "নাইট স্ট্রিম চলছে",
    stopSimulationBtn: "সিমুলেশন থামান",
    clearQueueBtn: "তালিকা মুছুন",
    exportSitrepBtn: "SITREP রপ্তানি",
    sitrepCopiedToast: "নিশ্চিতকৃত ঘটনার SITREP ক্লিপবোর্ডে কপি ও ডাউনলোড হয়েছে।",
    sitrepEmptyToast: "SITREP রপ্তানি করতে অন্তত একটি ঘটনা নিশ্চিত করুন।",
    confirmedMappedToast: "ঘটনা নিশ্চিত হয়েছে এবং ম্যাপে পিন যুক্ত হয়েছে।",
    confirmedUnmappedToast: "ঘটনা নিশ্চিত হয়েছে (ম্যাপ পিনের জন্য বৈধ অবস্থান নেই)।",
    quickSamplesLabel: "দ্রুত নমুনা বার্তা",
    inspectTraceBtn: "৫-এজেন্ট ট্রেস দেখুন",
    hideTraceBtn: "৫-এজেন্ট ট্রেস লুকান",
    tracePipelineTitle: "৫-এজেন্ট সিদ্ধান্ত ও সুরক্ষা ট্রেস",
    traceStageExtractor: "১. এক্সট্র্যাক্টর",
    traceStagePrioritizer: "২. প্রায়োরিটাইজার",
    traceStageDeduper: "৩. ডিডিউপার",
    traceStagePlanner: "৪. প্ল্যানার",
    traceStageAuditor: "৫. অডিটর",
    tracePiiMaskedNote: "LLM বিশ্লেষণের আগে ব্যক্তিগত তথ্য (PII) মাস্ক করা হয়েছে",
    tracePiiCleanNote: "HTML ও ডেলিমিটার নিরাপদ; কোনো ফোন/ইমেল PII নেই",
    intakeTitle: "নাগরিক জরুরি বার্তা গ্রহণ",
    intakeSubtitle:
      "একটি বার্তা লিখুন, নতুন লাইনে একাধিক বার্তা দিন, অথবা মাইক্রোফোনে বলুন।",
    singleMode: "একক বার্তা",
    bulkMode: "একাধিক (প্রতি লাইনে একটি)",
    inputPlaceholderSingle:
      "যেমন: SOS! দুর্গাচক হলদিয়ায় জল বেড়েছে, ছাদে ৫ জন আটকে আছে...",
    inputPlaceholderBulk:
      "প্রতি লাইনে একটি করে একাধিক নাগরিক বার্তা পেস্ট করুন...",
    voiceStart: "ভয়েস ইনপুট",
    voiceStop: "শোনা বন্ধ করুন",
    voiceUnsupported: "এই ব্রাউজারে ওয়েব স্পিচ এপিআই সমর্থিত নয়।",
    submitTriage: "ট্রায়াজ চালান",
    submittingTriage: "৫-এজেন্ট বিশ্লেষণ চলছে...",
    statsTotal: "মোট রিপোর্ট",
    statsCritical: "অতি জরুরি",
    statsNeedsVerification: "যাচাই প্রয়োজন",
    statsVerifiedOnMap: "ম্যাপে যাচাইকৃত পিন",
    queueTitle: "অগ্রাধিকার ভিত্তিক ট্রায়াজ তালিকা",
    queueEmpty:
      "এখনও কোনো রিপোর্ট নেই। একটি বার্তা পাঠান অথবা \"নাইট সিমুলেশন\" বোতামে ক্লিক করুন।",
    filterAll: "সব",
    filterCritical: "অতি জরুরি",
    filterHigh: "উচ্চ",
    filterMedium: "মাঝারি",
    filterLow: "নিম্ন",
    filterNeedsVerification: "যাচাই প্রয়োজন",
    unknown: "অজানা (Unknown)",
    locationLabel: "অবস্থান",
    peopleLabel: "আক্রান্ত মানুষ",
    injuriesLabel: "আঘাত",
    languageLabel: "শনাক্ত ভাষা",
    confidenceLabel: "নিশ্চয়তা",
    mergedReports: "একত্রিত রিপোর্ট",
    priorityReasonLabel: "অগ্রাধিকারের কারণ",
    suggestedResourcesLabel: "প্রস্তাবিত দল ও ত্রাণ সামগ্রী",
    advisoryOnlyNote: "শুধুমাত্র পরামর্শ — স্বয়ংক্রিয়ভাবে পাঠানো হয় না।",
    approveSuggestion: "পরামর্শ অনুমোদন করুন",
    suggestionApproved: "পরামর্শ অনুমোদিত",
    needsHumanVerification: "মানব যাচাই প্রয়োজন",
    operatorVerified: "অপারেটর যাচাইকৃত",
    operatorRejected: "বাতিলকৃত",
    confirmBtn: "নিশ্চিত করুন",
    editBtn: "সম্পাদনা",
    rejectBtn: "বাতিল",
    saveAndConfirmBtn: "সংরক্ষণ ও নিশ্চিত",
    cancelBtn: "বাতিল করুন",
    auditTrailLabel: "নিরীক্ষণ ও নিরাপত্তা নোট",
    modeGemini: "জেমিনি এআই",
    modeFallback: "নিয়ম-ভিত্তিক ফলব্যাক",
    mapTitle: "যাচাইকৃত ঘটনার মানচিত্র (পশ্চিমবঙ্গ / হলদিয়া)",
    mapRuleBanner:
      "সুরক্ষা নিয়ম: শুধুমাত্র বৈধ অবস্থান এবং অপারেটর দ্বারা নিশ্চিতকৃত রিপোর্টই ম্যাপে দেখানো হবে।",
    mapVerifiedCount: "যাচাইকৃত ও প্রদর্শিত",
    mapExcludedCount: "বাদ দেওয়া হয়েছে",
    mapEmptyNotice:
      "ম্যাপে দেখানোর মতো কোনো অপারেটর-যাচাইকৃত ঘটনা এখনও নেই। তালিকার একটি রিপোর্ট নিশ্চিত করুন।",
    trustTitle: "ট্রাস্ট ও গ্রাউন্ড-ট্রুথ মূল্যায়ন প্যানেল",
    trustSubtitle:
      "১০টি লেবেলযুক্ত বহুভাষিক ও প্রতিকূল পরীক্ষার মাধ্যমে সিস্টেমের নির্ভুলতা যাচাই করুন।",
    trustRunEval: "১০-টি টেস্ট চালান",
    trustRunningEval: "মূল্যায়ন চলছে",
    trustAccuracy: "সঠিকতা (Accuracy)",
    trustHallucinationRate: "ভ্রান্তি হার (Hallucination)",
    trustCasesEvaluated: "পরীক্ষিত কেস",
    trustClose: "বন্ধ করুন",
    trustExpected: "প্রত্যাশিত",
    trustActual: "প্রাপ্ত ফল",
    trustPass: "সঠিক",
    trustMiss: "অমিল",
    trustHallucinatedTag: "ভ্রান্ত তথ্য শনাক্ত",
  },
  hi: {
    appTitle: "CrisisSense: एआई आपातकालीन ट्राइएज कमांड सेंटर",
    appSubtitle:
      "पश्चिम बंगाल आपदा प्रतिक्रिया के लिए बहु-एजेंट निर्णय-सहायता प्रणाली (English / বাংলা / हिन्दी)",
    trustPanelBtn: "ट्रस्ट और मूल्यांकन पैनल",
    simulateNightBtn: "नाइट सिमुलेशन (12 संदेश)",
    simulatingProgress: "नाइट स्ट्रीम जारी है",
    stopSimulationBtn: "सिमुलेशन रोकें",
    clearQueueBtn: "सूची साफ़ करें",
    exportSitrepBtn: "SITREP निर्यात",
    sitrepCopiedToast: "पुष्ट घटनाओं की SITREP क्लिपबोर्ड पर कॉपी और डाउनलोड की गई।",
    sitrepEmptyToast: "SITREP निर्यात करने से पहले कम से कम एक घटना की पुष्टि करें।",
    confirmedMappedToast: "घटना पुष्ट हुई और मानचित्र पर पिन जोड़ा गया।",
    confirmedUnmappedToast: "घटना पुष्ट हुई (मानचित्र पिन के लिए वैध स्थान उपलब्ध नहीं)।",
    quickSamplesLabel: "त्वरित नमूना संदेश",
    inspectTraceBtn: "5-एजेंट ट्रेस देखें",
    hideTraceBtn: "5-एजेंट ट्रेस छिपाएं",
    tracePipelineTitle: "5-एजेंट निर्णय और सुरक्षा ट्रेस",
    traceStageExtractor: "1. एक्सट्रैक्टर",
    traceStagePrioritizer: "2. प्रायोरिटाइज़र",
    traceStageDeduper: "3. डिड्यूपर",
    traceStagePlanner: "4. प्लानर",
    traceStageAuditor: "5. ऑडिटर",
    tracePiiMaskedNote: "LLM से पहले PII मास्क और सैनिटाइज़ किया गया",
    tracePiiCleanNote: "HTML/डिलीमीटर सुरक्षित; कोई फ़ोन/ईमेल PII नहीं",
    intakeTitle: "नागरिक आपातकालीन संदेश इनपुट",
    intakeSubtitle:
      "एक संदेश भेजें, नई लाइन में कई संदेश पेस्ट करें, या माइक्रोफ़ोन से बोलें।",
    singleMode: "एकल संदेश",
    bulkMode: "बल्क (प्रति लाइन एक)",
    inputPlaceholderSingle:
      "जैसे: SOS! हल्दिया दुर्गाचक में पानी भर गया है, छत पर 5 लोग फंसे हैं...",
    inputPlaceholderBulk:
      "प्रति लाइन एक नागरिक संदेश पेस्ट करें...",
    voiceStart: "वॉइस इनपुट",
    voiceStop: "सुनना बंद करें",
    voiceUnsupported: "इस ब्राउज़र में Web Speech API उपलब्ध नहीं है।",
    submitTriage: "ट्राइएज चलाएं",
    submittingTriage: "5-एजेंट विश्लेषण जारी...",
    statsTotal: "कुल रिपोर्ट",
    statsCritical: "अति गंभीर",
    statsNeedsVerification: "सत्यापन आवश्यक",
    statsVerifiedOnMap: "मानचित्र पर सत्यापित पिन",
    queueTitle: "प्राथमिकता ट्राइएज कतार",
    queueEmpty:
      "अभी कोई रिपोर्ट नहीं है। संदेश भेजें या \"नाइट सिमुलेशन\" चलाएं।",
    filterAll: "सभी",
    filterCritical: "अति गंभीर",
    filterHigh: "उच्च",
    filterMedium: "मध्यम",
    filterLow: "निम्न",
    filterNeedsVerification: "सत्यापन आवश्यक",
    unknown: "अज्ञात (Unknown)",
    locationLabel: "स्थान",
    peopleLabel: "प्रभावित लोग",
    injuriesLabel: "चोटें",
    languageLabel: "पहचानी गई भाषा",
    confidenceLabel: "विश्वसनीयता",
    mergedReports: "संयुक्त रिपोर्ट",
    priorityReasonLabel: "प्राथमिकता का कारण",
    suggestedResourcesLabel: "सुझाई गई टीमें और राहत संसाधन",
    advisoryOnlyNote: "केवल सुझाव — कभी स्वतः डिस्पैच नहीं किया जाता।",
    approveSuggestion: "सुझाव स्वीकृत करें",
    suggestionApproved: "सुझाव स्वीकृत",
    needsHumanVerification: "मानव सत्यापन आवश्यक",
    operatorVerified: "ऑपरेटर सत्यापित",
    operatorRejected: "अस्वीकृत",
    confirmBtn: "पुष्टि करें",
    editBtn: "संपादित करें",
    rejectBtn: "अस्वीकार करें",
    saveAndConfirmBtn: "सहेजें और पुष्टि करें",
    cancelBtn: "रद्द करें",
    auditTrailLabel: "ऑडिटर और सुरक्षा नोट्स",
    modeGemini: "जेमिनी एआई",
    modeFallback: "नियम-आधारित फ़ॉलबैक",
    mapTitle: "सत्यापित घटना मानचित्र (पश्चिम बंगाल / हल्दिया)",
    mapRuleBanner:
      "सुरक्षा नियम: पिन केवल वैध स्थान और ऑपरेटर द्वारा स्पष्ट पुष्टि के बाद ही दिखेंगे।",
    mapVerifiedCount: "सत्यापित और प्रदर्शित",
    mapExcludedCount: "छोड़े गए (असत्यापित / स्थान नहीं)",
    mapEmptyNotice:
      "मानचित्र पर दिखाने के लिए अभी कोई सत्यापित स्थान वाली घटना नहीं है। कतार में किसी कार्ड की पुष्टि करें।",
    trustTitle: "ट्रस्ट और ग्राउंड-ट्रुथ मूल्यांकन पैनल",
    trustSubtitle:
      "10 लेबल किए गए बहुभाषी और प्रतिकूल परीक्षण मामलों पर पाइपलाइन का मूल्यांकन करें।",
    trustRunEval: "10-केस मूल्यांकन चलाएं",
    trustRunningEval: "मूल्यांकन जारी है",
    trustAccuracy: "पाइपलाइन सटीकता",
    trustHallucinationRate: "भ्रम (Hallucination) दर",
    trustCasesEvaluated: "मूल्यांकित मामले",
    trustClose: "बंद करें",
    trustExpected: "अपेक्षित",
    trustActual: "प्राप्त",
    trustPass: "सही",
    trustMiss: "अंतर",
    trustHallucinatedTag: "भ्रमित डेटा मिला",
  },
};
