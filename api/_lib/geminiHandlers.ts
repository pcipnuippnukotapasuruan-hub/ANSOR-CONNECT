import { GoogleGenAI } from '@google/genai';

export interface HandlerResult {
  status: number;
  body: Record<string, any>;
}

const VALID_INDEX_CODES = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']);

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  pebruari: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  may: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  agt: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nov: '11',
  nopember: '11',
  desember: '12',
  des: '12',
  dec: '12',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const status = Number(error?.status || error?.statusCode || 0);
      const message = String(error?.message || '').toLowerCase();
      const isRetryable =
        status === 429 ||
        status === 503 ||
        status === 502 ||
        message.includes('timeout') ||
        message.includes('econnreset') ||
        message.includes('temporarily unavailable');
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function extractJsonText(rawText: string | undefined): string {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return '{}';
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  return trimmed;
}

function normalizeIsoDate(raw?: string, fallbackToday = false): string {
  const value = (raw || '').trim();
  if (!value) {
    return fallbackToday ? new Date().toISOString().slice(0, 10) : '';
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const slashMatch = value.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, '0');
    const month = slashMatch[2].padStart(2, '0');
    const year = slashMatch[3];
    return `${year}-${month}-${day}`;
  }

  const indoMatch = value.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (indoMatch) {
    const day = indoMatch[1].padStart(2, '0');
    const month = INDONESIAN_MONTHS[indoMatch[2]];
    const year = indoMatch[3];
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  return fallbackToday ? new Date().toISOString().slice(0, 10) : '';
}

function normalizeOcrResult(rawData: Record<string, any>) {
  const rawCode = String(rawData.indexCode || '')
    .trim()
    .toUpperCase()
    .charAt(0);
  const indexCode = VALID_INDEX_CODES.has(rawCode) ? rawCode : 'A';

  const confidenceNum = Number(rawData.confidence);
  const confidence = Number.isFinite(confidenceNum)
    ? Math.max(0, Math.min(1, confidenceNum))
    : 0.85;

  const needsVerificationFields = Array.isArray(rawData.needsVerificationFields)
    ? rawData.needsVerificationFields
        .map((item) => String(item || '').trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    indexCode,
    letterNumber: String(rawData.letterNumber || '').trim().slice(0, 120),
    originOrg: String(rawData.originOrg || '').trim().slice(0, 200),
    destinationOrg: String(rawData.destinationOrg || '').trim().slice(0, 200),
    subject: String(rawData.subject || '').trim().slice(0, 300),
    activityName: String(rawData.activityName || '').trim().slice(0, 240),
    issueDate: normalizeIsoDate(rawData.issueDate, true),
    activityDate: normalizeIsoDate(rawData.activityDate, false),
    activityTime: String(rawData.activityTime || '').trim().slice(0, 80),
    activityLocation: String(rawData.activityLocation || '').trim().slice(0, 300),
    personInCharge: String(rawData.personInCharge || '').trim().slice(0, 160),
    signerName: String(rawData.signerName || '').trim().slice(0, 160),
    signerTitle: String(rawData.signerTitle || '').trim().slice(0, 160),
    attachments: String(rawData.attachments || '-').trim().slice(0, 500),
    summary: String(rawData.summary || '').trim().slice(0, 2000),
    confidence,
    needsVerificationFields,
  };
}

function mapGeminiErrorMessage(error: any): { status: number; message: string } {
  const rawMessage = String(error?.message || 'Gagal memproses dokumen dengan layanan AI.');
  const status = Number(error?.status || error?.statusCode || 0);
  const lower = rawMessage.toLowerCase();

  if (status === 400 || lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return {
      status: 400,
      message: 'API key layanan AI tidak valid atau format dokumen tidak dapat dibaca.',
    };
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return {
      status: 403,
      message: 'Akses layanan AI ditolak. Periksa konfigurasi GEMINI_API_KEY di Secrets/Environment.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Kuota permintaan AI sedang penuh (429). Tunggu beberapa saat lalu pindai ulang.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

export function getHealthPayload(): Record<string, any> {
  return {
    status: 'ok',
    app: 'ANSOR CONNECT',
    organization: 'PC GP ANSOR Kota Pasuruan',
    time: new Date().toISOString(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
  };
}

export async function processSmartLetterOcr(payload: {
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<HandlerResult> {
  const { fileBase64, mimeType, fileName } = payload || {};

  if (!fileBase64 || typeof fileBase64 !== 'string' || !mimeType || typeof mimeType !== 'string') {
    return {
      status: 400,
      body: { success: false, error: 'Data dokumen (base64) dan tipe MIME wajib disediakan.' },
    };
  }

  const normalizedMime = mimeType.trim().toLowerCase();
  const isPdf = normalizedMime === 'application/pdf';
  const isSupportedImage = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
  ].includes(normalizedMime);

  if (!isPdf && !isSupportedImage) {
    return {
      status: 400,
      body: {
        success: false,
        error: `Format berkas (${mimeType}) tidak didukung. Gunakan gambar JPG/PNG/WEBP atau PDF.`,
      },
    };
  }

  const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    return {
      status: 400,
      body: { success: false, error: 'Isi berkas dokumen kosong dan tidak dapat dipindai.' },
    };
  }

  if (cleanBase64.length > 5_200_000) {
    return {
      status: 413,
      body: {
        success: false,
        error: 'Ukuran berkas terlalu besar untuk diproses AI OCR. Gunakan PDF/gambar di bawah 3 MB.',
      },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 500,
      body: {
        success: false,
        error: 'GEMINI_API_KEY belum terkonfigurasi di environment server.',
      },
    };
  }

  try {
    const resolvedImageMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;
    const mediaBlock = isPdf
      ? {
          type: 'document' as const,
          mime_type: 'application/pdf',
          data: cleanBase64,
        }
      : {
          type: 'image' as const,
          mime_type: resolvedImageMime,
          data: cleanBase64,
        };

    const systemInstruction = `Anda adalah asisten AI OCR spesialis administrasi persuratan Gerakan Pemuda Ansor (GP ANSOR) Kota Pasuruan (meliputi PC GP ANSOR Kota Pasuruan, 5 PAC: Panggungrejo, Gadingrejo, Purworejo, Bugul Kidul, Bangilan, dan 34 PR Kelurahan se-Kota Pasuruan).
Baca dokumen surat resmi (foto, scan gambar, atau PDF) dengan teliti dan ekstrak ke JSON sesuai skema.
Jangan pernah mengarang data yang tidak terlihat; isi string kosong "" dan cantumkan nama field ke needsVerificationFields bila tidak jelas/tidak ada.
Gunakan format tanggal YYYY-MM-DD untuk issueDate dan activityDate.`;

    const promptText = `Ekstrak seluruh informasi surat resmi berikut:
Standar Kode Indeks GP ANSOR (satu huruf A-L):
- A: Organisasi & SK Kepengurusan
- B: Kaderisasi & Banser (PKD, PKL, Diklatsar Banser, Susbalan)
- C: MDS Rijalul Ansor & Dakwah
- D: Pengembangan Organisasi & Ranting
- E: Administrasi & Kesekretariatan
- F: Keuangan & Kemandirian Ekonomi
- G: Hubungan Eksternal & Forkopimda
- H: Kegiatan & Harlah GP Ansor
- I: Rekomendasi & Pengesahan
- J: Undangan Resmi
- K: Permohonan & Audiensi
- L: Laporan & LPJ

Field yang diekstrak:
indexCode, letterNumber, originOrg, destinationOrg, subject, activityName, issueDate (YYYY-MM-DD), activityDate (YYYY-MM-DD), activityTime, activityLocation, personInCharge, signerName, signerTitle, attachments, summary, confidence (0.0-1.0), needsVerificationFields.`;

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: systemInstruction,
        input: [
          mediaBlock,
          {
            type: 'text',
            text: promptText,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              indexCode: { type: 'string', description: 'Kode indeks surat (A-L)' },
              letterNumber: { type: 'string', description: 'Nomor resmi surat' },
              originOrg: { type: 'string', description: 'Asal atau instansi pengirim surat' },
              destinationOrg: { type: 'string', description: 'Tujuan atau instansi penerima surat' },
              subject: { type: 'string', description: 'Perihal atau subjek surat' },
              activityName: { type: 'string', description: 'Nama kegiatan jika ada' },
              issueDate: { type: 'string', description: 'Tanggal terbit surat format YYYY-MM-DD' },
              activityDate: { type: 'string', description: 'Tanggal pelaksanaan kegiatan format YYYY-MM-DD' },
              activityTime: { type: 'string', description: 'Waktu pelaksanaan kegiatan' },
              activityLocation: { type: 'string', description: 'Tempat atau lokasi kegiatan' },
              personInCharge: { type: 'string', description: 'Penanggung jawab atau narahubung' },
              signerName: { type: 'string', description: 'Nama penandatangan surat' },
              signerTitle: { type: 'string', description: 'Jabatan penandatangan' },
              attachments: { type: 'string', description: 'Lampiran surat' },
              summary: { type: 'string', description: 'Ringkasan singkat isi surat' },
              confidence: { type: 'number', description: 'Skor keyakinan ekstraksi 0.0 sampai 1.0' },
              needsVerificationFields: {
                type: 'array',
                items: { type: 'string' },
                description: 'Daftar nama field yang buram atau perlu dicek ulang',
              },
            },
            required: ['indexCode', 'letterNumber', 'subject', 'confidence', 'needsVerificationFields'],
          },
        },
      })
    );

    const jsonText = extractJsonText(interaction.output_text);
    const parsedRaw = JSON.parse(jsonText);
    const normalized = normalizeOcrResult(parsedRaw);

    return {
      status: 200,
      body: {
        success: true,
        data: normalized,
        fileName,
      },
    };
  } catch (error: any) {
    console.error('Error in smart-letter/ocr:', error);
    const mapped = mapGeminiErrorMessage(error);
    return {
      status: mapped.status,
      body: {
        success: false,
        error: mapped.message,
      },
    };
  }
}

export async function processTalentMatch(payload: {
  opportunity?: any;
  candidates?: any[];
}): Promise<HandlerResult> {
  const { opportunity, candidates } = payload || {};

  if (!opportunity || !candidates || !Array.isArray(candidates)) {
    return {
      status: 400,
      body: { success: false, error: 'Data peluang dan daftar kader wajib disediakan.' },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 500,
      body: { success: false, error: 'GEMINI_API_KEY belum terkonfigurasi.' },
    };
  }

  try {
    const promptText = `
Analisis kesesuaian antara Peluang Kemitraan berikut dengan kandidat kader GP ANSOR Kota Pasuruan yang diajukan.

Data Peluang Kemitraan:
${JSON.stringify(opportunity, null, 2)}

Daftar Kandidat Kader:
${JSON.stringify(candidates.slice(0, 10), null, 2)}

Berikan evaluasi untuk masing-masing kandidat:
- matchScore (skor 0-100)
- suitabilityRating ('Sangat Cocok' | 'Cocok' | 'Cukup' | 'Kurang Cocok')
- rationale (alasan rekomendasi berbasis kompetensi, pendidikan, dan pengalaman kader)
- strengths (keunggulan utama kandidat dalam bentuk array string singkat)
- recommendationPriority (1 untuk terbaik, dst)
`;

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: 'Anda adalah AI Talent Matching Consultant untuk PC GP ANSOR Kota Pasuruan.',
        input: promptText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                candidateId: { type: 'string' },
                candidateName: { type: 'string' },
                matchScore: { type: 'number' },
                suitabilityRating: { type: 'string' },
                rationale: { type: 'string' },
                strengths: { type: 'array', items: { type: 'string' } },
                recommendationPriority: { type: 'integer' },
              },
              required: ['candidateId', 'candidateName', 'matchScore', 'suitabilityRating', 'rationale'],
            },
          },
        },
      })
    );

    const parsedResult = JSON.parse(extractJsonText(interaction.output_text || '[]'));
    return {
      status: 200,
      body: { success: true, matches: Array.isArray(parsedResult) ? parsedResult : [] },
    };
  } catch (error: any) {
    console.error('Error in talent/match:', error);
    const mapped = mapGeminiErrorMessage(error);
    return {
      status: mapped.status,
      body: { success: false, error: mapped.message },
    };
  }
}
