import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { VIOLATION_CATEGORIES } from '../../shared/indiaGeography.ts';
import { normalizeIndianPlate } from '../domain/rules.ts';

let cachedAi: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

export interface EvidenceAiResult {
  detectedVehicle: string;
  detectedPlate: string | null;
  plateConfidence: number;
  multipleVehicles: boolean;
  candidateVehicles: { description: string; plate: string | null; confidence: number }[];
  suggestedViolation: string;
  violationConfidence: number;
  visualObservations: string;
  evidenceQualityScore: number;
  qualitySuggestions: string[];
  authenticityFlag: 'CLEAR' | 'REVIEW_RECOMMENDED' | 'SUSPICIOUS';
  authenticityNotes: string;
  videoSummary: string | null;
  neutralSummary: string;
  needsHumanReview: boolean;
}

export async function analyzeEvidenceWithGemini(params: {
  mediaParts: { mimeType: string; base64Data: string; mediaType: 'IMAGE' | 'VIDEO'; fileName: string }[];
  locationContext?: { state?: string; city?: string; address?: string };
  userNotes?: string;
}): Promise<EvidenceAiResult> {
  const ai = getGeminiClient();
  const allowedCategories = VIOLATION_CATEGORIES.map((v) => `${v.code} (${v.label})`).join(', ');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  for (const m of params.mediaParts) {
    parts.push({
      inlineData: {
        mimeType: m.mimeType,
        data: m.base64Data,
      },
    });
  }

  parts.push({
    text: `You are NAGARARAKSHA Civic Traffic Evidence Vision Analyst for India.
Analyze the attached traffic evidence (${params.mediaParts.map((m) => `${m.mediaType}:${m.fileName}`).join(', ')}).
Location context: ${params.locationContext?.city || 'Unknown City'}, ${params.locationContext?.state || 'India'} — ${params.locationContext?.address || 'Not provided'}.
Citizen notes: ${params.userNotes || 'None'}.

STRICT RULES:
1. AUTOMATIC NUMBER PLATE RECOGNITION: Extract only clearly readable characters of Indian vehicle plates (standard like AP39AB1234, MH01A1234, or BH-series like 22BH1234AA). NEVER invent or guess missing characters. If unreadable or absent, return null for detectedPlate and 0 for plateConfidence. If multiple vehicles are prominent, list each in candidateVehicles and set multipleVehicles=true.
2. VIOLATION CLASSIFICATION: Choose the closest code from ONLY: ${allowedCategories}. For NO_PARKING_ZONE, require visible signage or clear road markings; do NOT infer a violation merely from a parked car without visual cues—note uncertainty and set needsHumanReview=true.
3. PRIVACY: Do NOT perform facial recognition or identify any individuals.
4. AUTHENTICITY: Evaluate whether the image looks like a screen-capture, heavily edited photo, or unrelated non-traffic image. Never claim forensic certainty; use authenticityFlag ('CLEAR', 'REVIEW_RECOMMENDED', or 'SUSPICIOUS') with neutral review notes.
5. EVIDENCE QUALITY (0-100): Score clarity, plate visibility, vehicle visibility, lighting, violation visibility, and surrounding context. Provide 1-3 practical suggestions.
6. NEUTRAL SUMMARY: Provide an objective, non-accusatory summary suitable for human commissioner review (AI never declares legal guilt). If a video was supplied, include a concise videoSummary describing observed frames/moments.`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detectedVehicle: { type: Type.STRING },
          detectedPlate: { type: Type.STRING, nullable: true },
          plateConfidence: { type: Type.INTEGER },
          multipleVehicles: { type: Type.BOOLEAN },
          candidateVehicles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                plate: { type: Type.STRING, nullable: true },
                confidence: { type: Type.INTEGER },
              },
            },
          },
          suggestedViolation: { type: Type.STRING },
          violationConfidence: { type: Type.INTEGER },
          visualObservations: { type: Type.STRING },
          evidenceQualityScore: { type: Type.INTEGER },
          qualitySuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          authenticityFlag: { type: Type.STRING },
          authenticityNotes: { type: Type.STRING },
          videoSummary: { type: Type.STRING, nullable: true },
          neutralSummary: { type: Type.STRING },
          needsHumanReview: { type: Type.BOOLEAN },
        },
        required: [
          'detectedVehicle',
          'plateConfidence',
          'multipleVehicles',
          'suggestedViolation',
          'violationConfidence',
          'visualObservations',
          'evidenceQualityScore',
          'qualitySuggestions',
          'authenticityFlag',
          'authenticityNotes',
          'neutralSummary',
          'needsHumanReview',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText);

  const normalizedPlate = normalizeIndianPlate(parsed.detectedPlate);
  const flag =
    parsed.authenticityFlag === 'SUSPICIOUS' || parsed.authenticityFlag === 'REVIEW_RECOMMENDED'
      ? parsed.authenticityFlag
      : 'CLEAR';

  return {
    detectedVehicle: parsed.detectedVehicle || 'Unidentified motor vehicle',
    detectedPlate: normalizedPlate,
    plateConfidence: Math.max(0, Math.min(100, Number(parsed.plateConfidence) || 0)),
    multipleVehicles: Boolean(parsed.multipleVehicles),
    candidateVehicles: Array.isArray(parsed.candidateVehicles)
      ? parsed.candidateVehicles.map((c: { description?: string; plate?: string | null; confidence?: number }) => ({
          description: c.description || 'Visible vehicle',
          plate: normalizeIndianPlate(c.plate),
          confidence: Math.max(0, Math.min(100, Number(c.confidence) || 0)),
        }))
      : [],
    suggestedViolation: parsed.suggestedViolation || 'NO_PARKING_ZONE',
    violationConfidence: Math.max(0, Math.min(100, Number(parsed.violationConfidence) || 0)),
    visualObservations: parsed.visualObservations || 'Uploaded evidence analyzed for human review.',
    evidenceQualityScore: Math.max(0, Math.min(100, Number(parsed.evidenceQualityScore) || 60)),
    qualitySuggestions: Array.isArray(parsed.qualitySuggestions) ? parsed.qualitySuggestions : [],
    authenticityFlag: flag,
    authenticityNotes: parsed.authenticityNotes || 'Standard advisory check completed; human review required.',
    videoSummary: parsed.videoSummary || null,
    neutralSummary: parsed.neutralSummary || 'Traffic incident submitted for authorized officer review.',
    needsHumanReview: true, // Policy mandate: human review always required before enforcement
  };
}

export async function runCitizenAssistant(params: {
  question: string;
  language: 'en' | 'hi' | 'te';
  citizenContext: {
    fullName: string;
    city: string;
    state: string;
    points: number;
    streakDays: number;
    recentReports: { reportCode: string; category: string; status: string; rejectionReason?: string | null }[];
  };
}): Promise<string> {
  const ai = getGeminiClient();
  const langLabel =
    params.language === 'hi' ? 'Hindi (Devanagari)' : params.language === 'te' ? 'Telugu' : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Citizen Profile: ${params.citizenContext.fullName} from ${params.citizenContext.city}, ${params.citizenContext.state}.
Points: ${params.citizenContext.points}, Streak: ${params.citizenContext.streakDays} days.
Recent Reports: ${JSON.stringify(params.citizenContext.recentReports)}.
User Question: ${params.question}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction: `You are the NAGARARAKSHA Citizen Reporting Assistant for India.
Respond clearly, concisely, and practically in ${langLabel}.
Help citizens choose accurate violation categories (No Parking Zone, Footpath Parking, Double Parking, Blocking Fire Exit, Blocking Driveway, Parking on Divider, Wrong-Side Parking, No Number Plate, Fake/Tampered Plate, Covered Plate, Partial Plate), capture clear readable number plates safely, understand why a report was rejected, and check status/points rules (+15 pts verified, +5 pts fine bonus, +25 pts 7-day streak).
Never expose private data of other citizens or claim AI can issue legal fines directly.`,
    },
  });

  return (response.text ?? '').trim() || 'Unable to generate guidance right now. Please try again.';
}

export async function runAuthorityAssistant(params: {
  question: string;
  language: 'en' | 'hi' | 'te';
  officialScope: {
    fullName: string;
    role: string;
    jurisdictionLevel: string;
    state?: string | null;
    district?: string | null;
    city?: string | null;
  };
  authorizedMetricsSnapshot: Record<string, unknown>;
}): Promise<string> {
  const ai = getGeminiClient();
  const langLabel =
    params.language === 'hi' ? 'Hindi (Devanagari)' : params.language === 'te' ? 'Telugu' : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Authorized Official: ${params.officialScope.fullName} (${params.officialScope.role}, Scope: ${params.officialScope.jurisdictionLevel} — ${params.officialScope.city || params.officialScope.district || params.officialScope.state || 'All India'}).
Pre-filtered Authorized Jurisdiction Data Snapshot (strictly from PostgreSQL):
${JSON.stringify(params.authorizedMetricsSnapshot)}

Official Query: ${params.question}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction: `You are the NAGARARAKSHA Government Traffic Enforcement Intelligence Assistant.
Respond professionally in ${langLabel} using ONLY the verified jurisdiction-scoped data snapshot provided above.
Never fabricate statistics, never claim certainty for predictive patterns, always note data sample coverage when discussing trends, and never assert legal guilt without human officer verification.
Format concise executive summaries, tables or bullet points suitable for a Traffic Commissioner briefing.`,
    },
  });

  return (response.text ?? '').trim() || 'Unable to generate intelligence briefing at this moment.';
}

export async function translateDocumentText(params: {
  text: string;
  targetLanguage: 'en' | 'hi' | 'te';
}): Promise<{ originalText: string; translatedText: string; targetLanguage: string }> {
  const ai = getGeminiClient();
  const langLabel =
    params.targetLanguage === 'hi' ? 'Hindi (Devanagari)' : params.targetLanguage === 'te' ? 'Telugu' : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate the following civic traffic report summary accurately and neutrally into ${langLabel}. Keep registration numbers and codes unchanged:\n\n${params.text}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction: 'Return only the clean translated text without commentary.',
    },
  });

  return {
    originalText: params.text,
    translatedText: (response.text ?? params.text).trim(),
    targetLanguage: params.targetLanguage,
  };
}
