/**
 * Semantic Mapping Engine (Python `mapping_engine.py`).
 *
 * Yo'l:
 *   Extracted ma'lumotlar (har xil tildan, har xil hujjatdan)
 *               ↓
 *   Gemini AI — semantic mapping (+ ASL rasmlar, 100% aniqlik uchun)
 *               ↓
 *   Frontend forma uchun tayyor JSON:
 *     {
 *       "form_fields": { key: value, ... },
 *       "field_metadata": { key: { source_file, original_value, confidence, reasoning } },
 *       "stats": { ... }
 *     }
 */
import { Injectable, Logger } from '@nestjs/common';
import { AI_ERRORS, friendlyAiError } from '../gemini/friendly-error';
import { AppConfigService } from '../config/app-config.service';
import { parseJsonResponse } from '../common/utils/json-response.parser';
import { GeminiClientError, GeminiClientService } from '../gemini/gemini-client.service';
import { FileRecord, PageSplitterService, SourceImage } from '../pages/page-splitter.service';
import { FormField, FormSchema } from './form-schema.types';
import { getFlatFieldList, getFormSchema } from './form-schemas';
import { MAPPING_PROMPT } from './mapping-prompt.constant';

export class MappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MappingError';
  }
}

type Dict = Record<string, any>;

const isPlainObject = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Python `json.dumps(obj, ensure_ascii=False, indent=2)` bilan bir xil format. */
function pyJsonDumps(obj: unknown): string {
  return JSON.stringify(obj, null, 2) ?? 'null';
}

// ====================================================================
// Yordamchi: forma schema'ni AI ga compact ko'rinishda yuborish
// ====================================================================

/** Shuncha variantdan ko'p ro'yxatlar (davlatlar) har maydonda takrorlanmaydi — bir marta `shared_lists`da beriladi. */
const SHARED_LIST_MIN = 50;

function compactField(f: FormField, shared: Dict): Dict {
  const out: Dict = { key: f.key, label: f.label ?? '', type: f.type ?? 'text' };
  if (f.source_hints) out.source_hints = f.source_hints;
  if ((f.type === 'select' || f.type === 'radio') && f.options) {
    if (f.options.length >= SHARED_LIST_MIN) {
      // Hozircha yagona katta ro'yxat — davlatlar
      shared.countries ??= f.options.map((o) => [o.value, o.label, ...(o.synonyms ?? [])].join(' | '));
      out.allowed_values_ref = 'shared_lists.countries';
    } else {
      out.allowed_values = f.options.map((o) => ({ value: o.value, label: o.label, synonyms: o.synonyms ?? [] }));
    }
  }
  return out;
}

/** AI ga yuborish uchun compact ko'rinish (synonyms ham bor). */
export function buildCompactSchema(schema: FormSchema): Dict {
  const shared: Dict = {};
  const compactField_ = (f: FormField) => compactField(f, shared);
  const steps = (schema.steps ?? []).map((step) => {
    const stepObj: Dict = { id: step.id, label: step.label ?? '', fields: [] as Dict[] };
    if (step.fields) stepObj.fields = step.fields.map(compactField_);
    if (step.tabs) {
      stepObj.tabs = step.tabs.map((tab) => ({
        tab_id: tab.id,
        tab_label: tab.label ?? '',
        is_list: tab.is_list ?? false,
        list_source_hint: tab.list_source ?? null,
        fields: tab.fields.map(compactField_),
      }));
    }
    return stepObj;
  });
  // shared_lists.countries: har qator "kod | nom | sinonimlar..." — qiymat sifatida faqat KOD yoziladi
  return { steps, shared_lists: shared };
}

/**
 * Nested dict'ni flat keys'ga aylantiradi.
 *   { "transport": { "plate": "X" } } → { "transport.plate": "X" }
 * `goods` (list) o'zgartirilmaydi.
 */
export function flattenNested(obj: Dict, prefix = ''): Dict {
  const out: Dict = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'goods') {
      out[k] = v;
      continue;
    }
    const newKey = prefix ? `${prefix}.${k}` : k;
    if (isPlainObject(v)) {
      const sub = flattenNested(v, newKey);
      if (Object.keys(sub).length) Object.assign(out, sub);
      else out[newKey] = v;
    } else {
      out[newKey] = v;
    }
  }
  return out;
}

@Injectable()
export class MappingEngineService {
  private readonly logger = new Logger('MappingEngine');

  constructor(
    private readonly config: AppConfigService,
    private readonly client: GeminiClientService,
    private readonly splitter: PageSplitterService,
  ) {}

  /**
   * Extracted documents → form fields mapping (Gemini orqali).
   *
   * documents: [{ source_file, document_type, extracted_data }, ...]
   * sourceFiles: ASL rasmlar — berilsa, Gemini extracted data + rasmlarni birga ko'rib
   *              aniq mapping qiladi. Format: [{ rel_path, mime_type, original_filename }, ...]
   */
  async mapDocumentsToForm(
    documents: Dict[],
    formName = 'declaration_create',
    sourceFiles?: FileRecord[] | null,
  ): Promise<Dict> {
    if (!this.config.geminiApiKey) throw new MappingError(AI_ERRORS.noKey);

    const schema = getFormSchema(formName);
    const compactSchema = buildCompactSchema(schema);

    // Documents'ni ixchamlashtirish — raw_text qisqa, additional_fields TO'LIQ saqlanadi
    const compactDocs = documents.map((doc) => {
      let ed: Dict = doc.extracted_data || {};
      if (isPlainObject(ed) && 'raw_text' in ed) {
        ed = { ...ed, raw_text: String(ed.raw_text || '').slice(0, 300) + '...' };
      }
      return { source_file: doc.source_file ?? null, document_type: doc.document_type ?? null, data: ed };
    });

    // Python str.replace kabi — barcha uchrashuvlar; funksiya-replacer `$` belgilarini buzmasligi uchun
    let prompt = MAPPING_PROMPT.replaceAll('{form_schema_json}', () => pyJsonDumps(compactSchema)).replaceAll(
      '{documents_json}',
      () => pyJsonDumps(compactDocs),
    );

    // ASL RASMlarni mapping'ga qo'shish (100% aniqlik)
    let images: SourceImage[] = [];
    if (sourceFiles && sourceFiles.length) {
      try {
        const pages = await this.splitter.splitDocuments(sourceFiles);
        // Token tejash uchun max 8 sahifa
        images = pages.slice(0, 8).map((p) => p.image);
        this.logger.log(`Mapping: ${images.length} ta rasm ham yuborildi (extracted + images)`);
        prompt +=
          "\n\n📷 ASL RASMLAR HAM BERILDI: extracted data'da kamchilik bo'lsa, " +
          "rasmga qarab to'ldir. Multi-document rasm bo'lsa (passport + tex passport + visa stamps), " +
          "har birini ALOHIDA ko'rib chiq va o'z maydonlariga joylashtir.";
      } catch (e) {
        this.logger.warn(`Rasm yuklab bo'lmadi (mapping faqat extracted bilan): ${(e as Error).message}`);
        images = [];
      }
    }

    // Client o'zi key + model rotation qiladi (429 da avtomatik o'tadi)
    const start = Date.now();
    let response;
    try {
      response = await this.client.generateContent([prompt, ...images], {
        temperature: 0.0,
        response_mime_type: 'application/json',
        max_output_tokens: 32768,
      });
    } catch (e) {
      if (e instanceof GeminiClientError) {
        this.logger.warn(`Mapping AI fail: ${e.raw.slice(0, 300)}`);
        throw new MappingError(e.message);
      }
      throw new MappingError(friendlyAiError(String(e)));
    }

    const elapsedMs = Date.now() - start;
    this.logger.log(`Mapping AI: ${elapsedMs}ms (model=${response.model})`);

    if (!response.text) throw new MappingError("Mapping AI bo'sh javob qaytardi");

    let result: Dict;
    try {
      result = parseJsonResponse(response.text);
    } catch (e) {
      throw new MappingError((e as Error).message);
    }

    const tokens = (response.usage?.promptTokenCount ?? 0) + (response.usage?.candidatesTokenCount ?? 0);

    // Nested response'ni flat qilish: transport: {plate: "X"} → transport.plate: "X"
    const fields = flattenNested(isPlainObject(result.form_fields) ? result.form_fields : {});
    result.form_fields = fields;

    // Stats hisoblash
    const filled = Object.values(fields).filter(
      (v) =>
        v !== null &&
        v !== undefined &&
        v !== '' &&
        !(Array.isArray(v) && v.length === 0) &&
        !(isPlainObject(v) && Object.keys(v).length === 0),
    ).length;
    const totalFormFields = getFlatFieldList(schema).length;

    result.stats = {
      filled_count: filled,
      total_count: totalFormFields,
      fill_percent: Math.round((filled / Math.max(1, totalFormFields)) * 100 * 10) / 10,
      mapping_ms: elapsedMs,
      mapping_tokens: tokens,
      model_used: response.model,
    };

    return result;
  }
}
