"""
Semantic Mapping Engine.

Yo'l:
  Extracted ma'lumotlar (har xil tildan, har xil hujjatdan)
              ↓
  Gemini AI — semantic mapping
              ↓
  Frontend forma uchun tayyor JSON:
    {
      "form_fields": { key: value, ... },         ← darrov forma'ga qo'yiladi
      "field_metadata": {
        key: {
          source_file: "CMR.pdf",
          source_field: "cmr_number",
          original_value: "026298",
          confidence: "high",
          reasoning: "..."
        }
      }
    }

Mapping qoidalari:
  - Select/dropdown — synonyms ro'yxatidan eng mos kelganini tanlash
  - Date — ISO formatga aylantirish
  - Number — string'dan number ga
  - Text — eng aniq manbadan olish (priority hint asosida)
  - List (items) — har itemga alohida mapping
"""

import json
import logging
import re
import time
from typing import Any

from app.config import settings
from app.form_schemas import get_form_schema, get_flat_field_list
from app.gemini_client import get_client, GeminiClientError
from app.page_splitter import split_documents, PageImage

logger = logging.getLogger(__name__)


class MappingError(Exception):
    pass


# ====================================================================
# Yordamchi: forma schema'ni AI ga compact ko'rinishda yuborish
# ====================================================================

def _build_compact_schema(form_schema: dict) -> dict:
    """AI ga yuborish uchun compact ko'rinish (synonyms ham bor)."""
    out_steps = []
    for step in form_schema.get("steps", []):
        step_obj = {"id": step["id"], "label": step.get("label", ""), "fields": []}
        if "fields" in step:
            for f in step["fields"]:
                step_obj["fields"].append(_compact_field(f))
        if "tabs" in step:
            for tab in step["tabs"]:
                tab_obj = {
                    "tab_id": tab["id"],
                    "tab_label": tab.get("label", ""),
                    "is_list": tab.get("is_list", False),
                    "list_source_hint": tab.get("list_source"),
                    "fields": [_compact_field(f) for f in tab["fields"]],
                }
                step_obj.setdefault("tabs", []).append(tab_obj)
        out_steps.append(step_obj)
    return {"steps": out_steps}


def _flatten_nested(obj: dict, prefix: str = "") -> dict:
    """
    Nested dict'ni flat keys'ga aylantiradi.
      { "transport": { "plate": "X" } } → { "transport.plate": "X" }
    `goods` (list) o'zgartirilmaydi.
    """
    out: dict = {}
    for k, v in obj.items():
        if k == "goods":
            out[k] = v
            continue
        new_key = f"{prefix}.{k}" if prefix else k
        if isinstance(v, dict):
            sub = _flatten_nested(v, new_key)
            # Agar dict bo'sh emas — flat keys qo'sh
            if sub:
                out.update(sub)
            else:
                out[new_key] = v
        else:
            out[new_key] = v
    return out


def _compact_field(f: dict) -> dict:
    out = {
        "key": f["key"],
        "label": f.get("label", ""),
        "type": f.get("type", "text"),
    }
    if "source_hints" in f:
        out["source_hints"] = f["source_hints"]
    if f.get("type") in ("select", "radio") and "options" in f:
        out["allowed_values"] = [
            {"value": o["value"], "label": o["label"], "synonyms": o.get("synonyms", [])}
            for o in f["options"]
        ]
    return out


# ====================================================================
# Asosiy mapping funksiya — Gemini AI bilan
# ====================================================================

MAPPING_PROMPT = """Sen O'zbekiston bojxona deklaratsiyasini avtomatik to'ldirish bo'yicha SUPER EHTIYOTKOR ekspert tahlilchisan.

VAZIFA: Sen olgan EXTRACTED HUJJATLAR ma'lumotlarini quyidagi FRONTEND FORMA'siga mapping qil.
TALAB: 100% ANIQLIK. Hech qachon noto'g'ri ma'lumot qo'ymaslik kerak.

🎯 ASOSIY QOIDALAR:

1. Har bir forma maydonini topishga harakat qil — extracted documents ichidagi mos qiymatdan
2. Select/dropdown maydonlar uchun — FAQAT `allowed_values` dan biriini tanla (sinonimlar bilan moslash)
3. Agar maydon uchun ma'lumot yo'q bo'lsa — null qoldir (TAXMIN QILMANG)
4. Sana → ISO YYYY-MM-DD ga aylantir
5. Raqamlar → number type (string emas)
6. Davlat — ISO numeric kod (synonyms orqali): "Kyrgyzstan" → "417"
7. Items ro'yxati uchun (Step 3, Goods tab) — har item alohida obyekt

📋 SEMANTIC MAPPING MISOLLARI:
  - "ПРИЦЕП, ТЕНТ"  →  transport_type = "20" (Yuk mashina)  ✅
  - "Kyrgyzstan"     →  country = "417"                       ✅
  - "ZAOZHUANG ... CHINA" → country = "156"                   ✅
  - "USD"            →  currency = "840"                       ✅
  - "12.05.2026"     →  date = "2026-05-12"                    ✅
  - "VOLVO FH16"     →  make_model = "VOLVO FH16"              ✅
  - Engine kW → HP: kW × 1.36 = HP (masalan 540 kW = 734 HP)

📌 OUTPUT FORMAT — KEY'LARNI ANIQ ISHLATING:

Form key'lar nuqta bilan ajratilgan: `transport.plate`, `driver.first_name`, `cargo_docs.smr_number`.
Sen `form_fields` ichida AYNAN shu key'larni ishlat — nested dict EMAS.

✅ TO'G'RI:
{
  "form_fields": {
    "transport.plate": "06KG261ATL",
    "transport.make_model": "VOLVO FH16",
    "driver.last_name": "KANDYBAEV",
    "driver.first_name": "ZAMIRBEK",
    "cargo_docs.smr_number": "026298"
  }
}

❌ NOTO'G'RI:
{
  "form_fields": {
    "transport": { "plate": "...", "make_model": "..." },
    "driver": { "last_name": "..." }
  }
}

📌 MA'LUMOTLAR QAERDA — `additional_fields` HAM TEKSHIRING!

GENERIC tipidagi hujjatlardan AI ko'pincha ma'lumotlarni `additional_fields`
ichiga joylashtiradi. Misol:

EXTRACTED data (GENERIC):
{
  "subject": { "name": "...", ... },
  "additional_fields": {
    "passport": {
      "surname": "KANDYBAEV",          ← driver.last_name uchun!
      "given_names": "ZAMIRBEK",       ← driver.first_name uchun!
      "personal_number": "20405...",   ← driver.jshshir uchun!
      "document_number": "AC2876242",  ← driver.passport_number uchun!
    },
    "vehicle_registration_certificate_1": {
      "make": "ACKERMANN",             ← tirkama (skip — tractor emas)
      "license_plate_number": "06KG045PK"  ← transport.trailer_plate uchun!
    },
    "vehicle_registration_certificate_2": {
      "make": "VOLVO",                 ← TRACTOR! transport.make_model uchun
      "model": "FH16",
      "engine_capacity_cm3": 16123,    ← engine bor → asosiy mashina
      "year_of_manufacture": 2014,     ← transport.year uchun
      "vin": "YV2RZZ0C1EA758240",      ← transport.vin uchun
      "unladen_mass_kg": 12725,        ← transport.unladen_mass_kg uchun
      "license_plate_number": "06KG261ATL"
    }
  }
}

Sen `additional_fields` ICHIDAGI ma'lumotlarni HAM olib ishlat!
Passport, vehicle_registration_certificate — bularning HAR BIRINI ko'rib chiq.

🚨🚨🚨 KRITIK QOIDALAR — XATO BO'LMASLIGI UCHUN:

═══════════════════════════════════════════════════════════════
QOIDA 1: TRACTOR (yuk mashina) vs TRAILER (tirkama) FARQI
═══════════════════════════════════════════════════════════════
Sahifada 2 ta avtomobil bo'lishi mumkin (tex passport'lar):
  - TIRKAMA (trailer): "прицеп", "trailer", "ACKERMANN", "SCHMITZ", "тент"
  - YUK MASHINA (tractor): "грузовой", "truck", "VOLVO", "DAF", "MAN", "Scania", "Mercedes Actros"

🔑 ASOSIY belgi: tirkamada **dvigatel YO'Q** (engine_capacity=0, engine_power=0/null)
                yuk mashinada **dvigatel BOR** (engine_capacity > 0)

`transport.plate`, `transport.make_model`, `transport.vin`, `transport.year`,
`transport.unladen_mass_kg`, `transport.engine_power_hp` — bularning HAMMASI
**YUK MASHINASIDAN** (tractor) bo'lishi kerak, tirkama emas!

`transport.trailer_plate` — TIRKAMA raqami (06KG045PK)
`transport.plate` — YUK MASHINA raqami (06KG261ATL)

⛔ XATO: ACKERMANN VTA, prikat → tirkama, asosiy emas
✅ TO'G'RI: VOLVO FH16 (engine bor, asosiy tractor) → transport.make_model

═══════════════════════════════════════════════════════════════
QOIDA 2: DRIVER (haydovchi) ≠ VEHICLE OWNER (mashina egasi)
═══════════════════════════════════════════════════════════════
Tex passport'da `owner` (mashina egasi) bor.
Lekin HAYDOVCHI = PASSPORT egasi (alohida shaxs).

🔑 Driver maydonlari (`driver.first_name`, `driver.last_name`, `driver.jshshir`,
   `driver.passport_number`, `driver.citizenship`, `driver.address`) —
   BU **PASSPORT DOCUMENT'dan** olinishi kerak, tex passport owner'idan emas!

Passport hujjati belgilari:
  - MRZ qatorlari (P<KGZ...)
  - "PASSPORT", "ПАСПОРТ"
  - photo, sex, date_of_birth, place_of_birth
  - "national passport", "millat passport"

Tex passport owner — bu mashina egasi, haydovchi BO'LMASLIGI mumkin!

⛔ XATO: "Ablaev Keneshbek" (mashina egasi) → driver.last_name
✅ TO'G'RI: "KANDYBAEV" (passport surname) → driver.last_name
✅ TO'G'RI: "ZAMIRBEK" (passport given names) → driver.first_name
✅ TO'G'RI: "AC2876242" (passport number) → driver.passport_number
✅ TO'G'RI: passport.personal_number → driver.jshshir

═══════════════════════════════════════════════════════════════
QOIDA 3: FAMILY/NAME ajratish
═══════════════════════════════════════════════════════════════
Passport'da odatda:
  - surname / familiya = familiya (BIR so'z, masalan KANDYBAEV)
  - given_names / ism = ism (BIR yoki BIR NECHA so'z, masalan ZAMIRBEK)
  - Ba'zida "F.I.SH." formatida: "KANDYBAEV ZAMIRBEK SHAVKATOVICH"
    → last_name = "KANDYBAEV"
    → first_name = "ZAMIRBEK" (sharifi inobatga olinmasin)

⛔ XATO: "Ablaev Keneshbek Abdimazhitovich" → last_name="Ablaev Keneshbek Abd"
✅ TO'G'RI: faqat familiyani ol — alohida so'z

═══════════════════════════════════════════════════════════════
QOIDA 4: CARRIER (tashuvchi) — CMR LINE 16
═══════════════════════════════════════════════════════════════
`carrier.name` = CMR ning 16-qatori (line_16_carrier yoki carrier maydoni)
`carrier.country` = CMR carrier davlati
`carrier.person_type` — kompaniya bo'lsa "yuridik", odam ismi bo'lsa "jismoniy":
  - "OOO", "LLC", "ООО", "JSC", "ИП" → yuridik
  - "Ablaev Keneshbek" (faqat ism-familiya) → jismoniy
  - "ПУТ КГ-ЛОГИСТИК" → yuridik

⛔ XATO: bo'sh qoldirish
✅ TO'G'RI: CMR'dagi tashuvchi nomidan tashuvchi turini aniqlash

═══════════════════════════════════════════════════════════════
QOIDA 5: RAQAMLI QIYMATLAR — ANIQ KO'CHIRISH
═══════════════════════════════════════════════════════════════
Invoice raqami, SMR raqami, VIN, plate — raqamlar va belgilarni
**HARFMA-HARF** ko'chirib qo'y. Hech qaysi raqamni qo'shma yoki olib tashlama.

⛔ XATO: "GZ-2026050" → "GZ-20260501" (1 raqam ortiqcha)
✅ TO'G'RI: ekstrakt qilingan qiymatni aynan ko'chir

═══════════════════════════════════════════════════════════════
QOIDA 6: ENGINE POWER KONVERSIYA (kW → HP)
═══════════════════════════════════════════════════════════════
Tex passport'da `engine_power_kw` bo'lsa, HP ga aylantir:
  HP = kW × 1.36
Masalan: VOLVO FH16 engine_power_kw=540 → engine_power_hp=734

⛔ XATO: kW raqamini to'g'ridan-to'g'ri HP sifatida ishlatish
✅ TO'G'RI: KONVERSIYA qil (×1.36)

═══════════════════════════════════════════════════════════════
QOIDA 7: START_COUNTRY va END_COUNTRY — yuk yo'nalishi
═══════════════════════════════════════════════════════════════
`start_country` = **YUKNI YUBORGAN davlat** (CMR sender, Invoice seller)
`end_country`   = **YUKNI QABUL QILUVCHI davlat** (CMR receiver, Invoice buyer)

⛔ XATO: Tashuvchi (carrier) davlatini start_country qilish
   Tashuvchi (KG transport kompaniyasi) ≠ yuk yuborgan davlat (CN)
✅ TO'G'RI: Yuk Xitoydan keladi → start_country=156 (CN)
✅ TO'G'RI: Yuk O'zbekistonga keladi → end_country=860 (UZ)

Misol: Xitoylik sotuvchi Zaozhuang Trading + O'zbekistonlik xaridor GUKE BUILD:
  start_country = 156 (CN)   ← seller country
  end_country   = 860 (UZ)   ← buyer country
  carrier.country = 417 (KG) ← tashuvchi davlat (alohida)

═══════════════════════════════════════════════════════════════
QOIDA 8: DECLARANT_TYPE va PERSON_TYPE default
═══════════════════════════════════════════════════════════════
Agar hujjatlardan aniq olib bo'lmasa:
  - declarant_type = "broker" (default — odatda broker yuboradi)
  - carrier.person_type, broker.person_type — kompaniya nomidan aniqla
═══════════════════════════════════════════════════════════════

📊 OUTPUT JSON:
{
  "form_fields": {
    "transport_type": "20",
    "start_country": "417",
    "end_country": "860",
    "cargo_docs.smr_number": "026298",
    "cargo_docs.smr_date": "2026-05-18",
    "transport.plate": "06KG261ATL",
    "transport.vin": "YV2RZZ0C1EA758240",
    ...
    "goods": [
      {
        "hs_code": "8474390000",
        "name": "Dry powder mortar equipment",
        "quantity": 1,
        "currency": "840",
        ...
      }
    ]
  },
  "field_metadata": {
    "transport_type": {
      "source_file": "06KG261ATL PASPORT.pdf",
      "original_value": "ПРИЦЕП, ТЕНТ",
      "confidence": "high",
      "reasoning": "Vehicle type 'PRITSEP TENT' is a trailer-type truck"
    },
    ...
  },
  "filled_fields_count": 0,
  "unfilled_fields_count": 0,
  "notes": "qisqa izoh — qaerda muammo bo'ldi"
}

⚠️ MUHIM:
  - Faqat JSON qaytar
  - markdown ```json``` ishlatma
  - Bo'sh maydonlar uchun null (string "null" emas)
  - List/array uchun bo'sh — []

========= FRONTEND FORMA SCHEMA =========
{form_schema_json}

========= EXTRACTED DOCUMENTS =========
{documents_json}

Endi mapping qilib JSON qaytar:"""


def map_documents_to_form(
    documents: list[dict],
    form_name: str = "declaration_create",
    source_files: list[dict] | None = None,
) -> dict:
    """
    Extracted documents → form fields mapping (Gemini orqali).

    documents: [
      { "source_file": "...", "document_type": "CMR", "extracted_data": {...} },
      ...
    ]
    source_files: ASL rasmlar — agar berilsa, Gemini extracted data + rasmlarni
                  birga ko'rib aniq mapping qiladi (100% aniqlik uchun).
                  Format: [{rel_path, mime_type, original_filename}, ...]

    Returns: { "form_fields": {...}, "field_metadata": {...}, "stats": {...} }
    """
    if not settings.gemini_api_key:
        raise MappingError("GEMINI_API_KEY o'rnatilmagan")

    schema = get_form_schema(form_name)
    compact_schema = _build_compact_schema(schema)

    # Documents'ni ixchamlashtirish — raw_text qisqa, additional_fields TO'LIQ saqlanadi
    compact_docs = []
    for doc in documents:
        ed = doc.get("extracted_data") or {}
        if isinstance(ed, dict) and "raw_text" in ed:
            ed = {**ed, "raw_text": (ed.get("raw_text") or "")[:300] + "..."}
        # additional_fields, subject, vehicle, parties — TO'LIQ saqlanadi (mapping uchun muhim!)
        compact_docs.append({
            "source_file": doc.get("source_file"),
            "document_type": doc.get("document_type"),
            "data": ed,
        })

    prompt = MAPPING_PROMPT \
        .replace("{form_schema_json}", json.dumps(compact_schema, ensure_ascii=False, indent=2)) \
        .replace("{documents_json}", json.dumps(compact_docs, ensure_ascii=False, indent=2))

    # ASL RASMlarni mapping'ga qo'shish (100% aniqlik)
    images = []
    if source_files:
        try:
            pages: list[PageImage] = split_documents(source_files)
            # Token tejash uchun max 8 sahifa
            for p in pages[:8]:
                images.append(p.image)
            logger.info("Mapping: %d ta rasm ham yuborildi (extracted + images)", len(images))
            prompt += (
                "\n\n📷 ASL RASMLAR HAM BERILDI: extracted data'da kamchilik bo'lsa, "
                "rasmga qarab to'ldir. Multi-document rasm bo'lsa (passport + tex passport + visa stamps), "
                "har birini ALOHIDA ko'rib chiq va o'z maydonlariga joylashtir."
            )
        except Exception as e:
            logger.warning("Rasm yuklab bo'lmadi (mapping faqat extracted bilan): %s", e)
            images = []

    # Client o'zi key + model rotation qiladi (429 da avtomatik o'tadi)
    client = get_client()
    start_ms = time.time() * 1000
    try:
        contents = [prompt] + images
        response = client.generate_content(
            contents,
            generation_config={
                "temperature": 0.0,
                "response_mime_type": "application/json",
                "max_output_tokens": 32768,
            },
        )
    except GeminiClientError as e:
        raise MappingError(f"Mapping AI fail: {str(e)[:300]}")

    elapsed_ms = int((time.time() * 1000) - start_ms)
    used_model = settings.gemini_model  # client o'zi tanlaydi
    logger.info("Mapping AI: %dms", elapsed_ms)

    if not response.text:
        raise MappingError("Mapping AI bo'sh javob qaytardi")

    # JSON parse (gemini_service'dagi parser'ni ishlatish)
    from app.gemini_service import _parse_json_response
    result = _parse_json_response(response.text)

    # Tokens
    tokens = 0
    try:
        meta = response.usage_metadata
        tokens = (meta.prompt_token_count or 0) + (meta.candidates_token_count or 0)
    except Exception:
        tokens = 0

    # Nested response'ni flat qilish: transport: {plate: "X"} → transport.plate: "X"
    fields = result.get("form_fields", {})
    flat_fields = _flatten_nested(fields)
    result["form_fields"] = flat_fields

    # Stats hisoblash
    fields = result.get("form_fields", {})
    filled = sum(1 for k, v in fields.items()
                 if v is not None and v != "" and v != [] and v != {})
    total_form_fields = len(get_flat_field_list(schema))

    result["stats"] = {
        "filled_count": filled,
        "total_count": total_form_fields,
        "fill_percent": round(filled / max(1, total_form_fields) * 100, 1),
        "mapping_ms": elapsed_ms,
        "mapping_tokens": tokens,
        "model_used": used_model,
    }

    return result
