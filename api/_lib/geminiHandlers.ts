import { GoogleGenAI, Type } from '@google/genai';

export interface HandlerResult {
  status: number;
  body: Record<string, any>;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

export function getHealthPayload(): Record<string, any> {
  return {
    status: 'ok',
    app: 'ANSOR CONNECT',
    organization: 'PC GP ANSOR Kota Pasuruan',
    time: new Date().toISOString(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
  };
}

export async function processSmartLetterOcr(payload: {
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<HandlerResult> {
  const { fileBase64, mimeType, fileName } = payload || {};

  if (!fileBase64 || !mimeType) {
    return {
      status: 400,
      body: { success: false, error: 'Data dokumen dan tipe MIME wajib disediakan.' },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 500,
      body: {
        success: false,
        error: 'GEMINI_API_KEY belum terkonfigurasi di server environment.',
      },
    };
  }

  try {
    const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '');

    const documentPart = {
      inlineData: {
        mimeType,
        data: cleanBase64,
      },
    };

    const promptText = `
Anda adalah asisten AI OCR spesialis administrasi persuratan Gerakan Pemuda Ansor (GP ANSOR) Kota Pasuruan, meliputi PC GP ANSOR Kota Pasuruan, 4 PAC (Bugul Kidul, Gadingrejo, Panggungrejo, Purworejo), dan 34 Pimpinan Ranting (PR) Kelurahan.
Tugas Anda adalah membaca dan menganalisis dokumen surat resmi berikut (foto, scan, atau PDF surat masuk/keluar) dan mengekstrak informasi secara akurat ke dalam format JSON terstruktur.

Standar Kode Indeks Surat GP ANSOR:
- A: Organisasi & SK Kepengurusan
- B: Kaderisasi (PKD, PKL, Diklatsar Banser, Susbalan)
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

Petunjuk Ekstraksi:
1. Ekstrak data nyata dari dokumen:
   - indexCode (Kode Indeks A-L)
   - letterNumber (Nomor Surat lengkap, contoh: "042/PC/XII-09/J/X/2026")
   - originOrg (Asal Surat / Pengirim, contoh: "PC GP ANSOR Kota Pasuruan" atau "PAC GP ANSOR Panggungrejo")
   - destinationOrg (Tujuan Surat)
   - subject (Perihal Surat)
   - activityName (Nama Kegiatan/Acara jika ada)
   - issueDate (Tanggal terbit surat format YYYY-MM-DD)
   - activityDate (Tanggal pelaksanaan kegiatan format YYYY-MM-DD jika ada)
   - activityTime (Waktu kegiatan, contoh: "08.00 WIB - selesai")
   - activityLocation (Tempat/lokasi kegiatan)
   - personInCharge (Penanggung jawab / narahubung)
   - signerName (Nama penandatangan surat)
   - signerTitle (Jabatan penandatangan, contoh: "Ketua", "Sekretaris", "Kasatkorcab Banser")
   - attachments (Jumlah / rincian lampiran atau "-")
   - summary (Ringkasan singkat isi surat)
   - confidence (Tingkat keyakinan ekstraksi 0.0 sampai 1.0)
   - needsVerificationFields (Daftar nama field yang buram atau perlu verifikasi manual)

2. PENTING: JANGAN mengarang data. Jika suatu field tidak terbaca di dokumen, berikan string kosong "" dan masukkan nama field tersebut ke needsVerificationFields.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [documentPart, { text: promptText }],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            indexCode: { type: Type.STRING, description: 'Kode indeks surat (A-L)' },
            letterNumber: { type: Type.STRING, description: 'Nomor resmi surat' },
            originOrg: { type: Type.STRING, description: 'Asal atau pengirim surat' },
            destinationOrg: { type: Type.STRING, description: 'Tujuan atau penerima surat' },
            subject: { type: Type.STRING, description: 'Perihal surat' },
            activityName: { type: Type.STRING, description: 'Nama kegiatan jika ada' },
            issueDate: { type: Type.STRING, description: 'Tanggal surat format YYYY-MM-DD' },
            activityDate: { type: Type.STRING, description: 'Tanggal kegiatan format YYYY-MM-DD' },
            activityTime: { type: Type.STRING, description: 'Waktu kegiatan' },
            activityLocation: { type: Type.STRING, description: 'Tempat kegiatan' },
            personInCharge: { type: Type.STRING, description: 'Penanggung jawab kegiatan' },
            signerName: { type: Type.STRING, description: 'Nama penandatangan' },
            signerTitle: { type: Type.STRING, description: 'Jabatan penandatangan' },
            attachments: { type: Type.STRING, description: 'Lampiran' },
            summary: { type: Type.STRING, description: 'Ringkasan isi surat' },
            confidence: { type: Type.NUMBER, description: 'Skor keyakinan 0 - 1' },
            needsVerificationFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Field yang butuh verifikasi manual',
            },
          },
          required: ['indexCode', 'letterNumber', 'subject', 'confidence', 'needsVerificationFields'],
        },
      },
    });

    const resultText = response.text || '{}';
    const parsedData = JSON.parse(resultText);

    return {
      status: 200,
      body: {
        success: true,
        data: parsedData,
        fileName,
      },
    };
  } catch (error: any) {
    console.error('Error in smart-letter/ocr:', error);
    return {
      status: 500,
      body: {
        success: false,
        error: error?.message || 'Gagal memproses dokumen surat dengan AI OCR.',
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
Anda adalah AI Talent Matching Consultant untuk PC GP ANSOR Kota Pasuruan.
Analisis kesesuaian antara Peluang Kemitraan (Kerja/Magang/Beasiswa/Pelatihan) berikut dengan kandidat kader GP ANSOR Kota Pasuruan yang diajukan.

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              candidateId: { type: Type.STRING },
              candidateName: { type: Type.STRING },
              matchScore: { type: Type.NUMBER },
              suitabilityRating: { type: Type.STRING },
              rationale: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendationPriority: { type: Type.INTEGER },
            },
            required: ['candidateId', 'candidateName', 'matchScore', 'suitabilityRating', 'rationale'],
          },
        },
      },
    });

    const parsedResult = JSON.parse(response.text || '[]');
    return {
      status: 200,
      body: { success: true, matches: parsedResult },
    };
  } catch (error: any) {
    console.error('Error in talent/match:', error);
    return {
      status: 500,
      body: { success: false, error: error?.message || 'Gagal mencocokkan talenta.' },
    };
  }
}
