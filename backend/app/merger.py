"""
Page-by-page natijalarni birlashtirish.

Qoidalar:
  - HEADER maydonlar (string/number, "_original" suffix bilan): non-null'ni eng erta sahifadan ol
  - ARRAY maydonlar (items, packages, goods): barchadan birlashtir
  - `_meta`: page_count = real, flag'lar OR, languages — union
  - `additional_fields`: barchadan birlashtir (dict merge)
  - `raw_text`: sahifa separatori bilan ulash
  - `stamps_and_signatures`, `handwritten_notes`: barchadan birlashtir
  - Items uchun GLOBAL renumber (item_number 1..N)
  - Totals: agar items'da qiymat bor bo'lsa qayta hisoblash (validation)
"""

import logging
from typing import Any

from app.models import DocumentType

logger = logging.getLogger(__name__)


# ===== Hujjat turi bo'yicha config =====

# Array maydonlar (har sahifadan barchasi birlashtiriladi)
ARRAY_FIELDS_BY_TYPE: dict[DocumentType, list[str]] = {
    DocumentType.DEKLARATSIYA: [
        "goods", "attached_documents",
        "stamps_and_signatures", "handwritten_notes",
    ],
    DocumentType.INVOICE: [
        "items", "reference_numbers",
        "stamps_and_signatures", "handwritten_notes",
    ],
    DocumentType.PACKING_LIST: [
        "packages", "summary_by_product",
        "stamps_and_signatures", "handwritten_notes",
    ],
    DocumentType.CMR: [
        "goods", "line_5_attached_documents", "line_17_successive_carriers",
        "stamps_and_signatures", "handwritten_notes",
    ],
    DocumentType.GENERIC: [
        "stamps_and_signatures", "handwritten_notes",
    ],
}

# Item numbering maydoni (hujjat turi → ro'yxat nomi)
ITEM_LIST_BY_TYPE: dict[DocumentType, str] = {
    DocumentType.DEKLARATSIYA: "goods",
    DocumentType.INVOICE: "items",
    DocumentType.PACKING_LIST: "packages",
    DocumentType.CMR: "goods",
}

# Item nomerlash maydoni (item ichida)
NUMBER_FIELD_BY_TYPE: dict[DocumentType, str] = {
    DocumentType.DEKLARATSIYA: "item_number",
    DocumentType.INVOICE: "item_number",
    DocumentType.PACKING_LIST: "package_number",
    DocumentType.CMR: "item_number",
}


# ===== Helpers =====

def _is_empty(v: Any) -> bool:
    if v is None:
        return True
    if isinstance(v, str) and v.strip() == "":
        return True
    if isinstance(v, (list, dict)) and len(v) == 0:
        return True
    return False


def _deep_merge_preferring_first(base: dict, addition: dict) -> dict:
    """
    base'dagi qiymatlar ustuvor. base'da bo'sh bo'lsa — addition'dan ol.
    Nested dict uchun rekursiv.
    """
    out = dict(base)
    for k, v in addition.items():
        if k not in out or _is_empty(out[k]):
            out[k] = v
        elif isinstance(out[k], dict) and isinstance(v, dict):
            out[k] = _deep_merge_preferring_first(out[k], v)
    return out


def _merge_meta(pages_meta: list[dict]) -> dict:
    """_meta'ni birlashtirish."""
    if not pages_meta:
        return {}

    languages = set()
    src_langs = set()
    has_handwritten = False
    has_stamp = False
    confidences = []
    is_scan_or_photo = None
    notes_parts = []

    for m in pages_meta:
        if not isinstance(m, dict):
            continue
        if m.get("source_language"):
            src_langs.add(m["source_language"])
        for l in (m.get("detected_languages") or []):
            languages.add(l)
        if m.get("has_handwritten"):
            has_handwritten = True
        if m.get("has_stamp"):
            has_stamp = True
        if m.get("confidence_overall"):
            confidences.append(m["confidence_overall"])
        if m.get("is_scan_or_photo") and is_scan_or_photo is None:
            is_scan_or_photo = m["is_scan_or_photo"]
        if m.get("notes"):
            notes_parts.append(str(m["notes"]))

    # Confidence: agar barchasi high → high; aks holda eng pasti
    if not confidences:
        confidence_overall = None
    elif all(c == "high" for c in confidences):
        confidence_overall = "high"
    elif any(c == "low" for c in confidences):
        confidence_overall = "low"
    else:
        confidence_overall = "medium"

    return {
        "source_language": next(iter(src_langs)) if src_langs else None,
        "detected_languages": sorted(languages),
        "confidence_overall": confidence_overall,
        "page_count": len(pages_meta),
        "has_handwritten": has_handwritten,
        "has_stamp": has_stamp,
        "is_scan_or_photo": is_scan_or_photo,
        "notes": " | ".join(notes_parts) if notes_parts else None,
    }


def _merge_additional_fields(pages: list[dict]) -> dict:
    out: dict = {}
    for p in pages:
        af = p.get("additional_fields") or {}
        if isinstance(af, dict):
            for k, v in af.items():
                if k not in out or _is_empty(out[k]):
                    out[k] = v
    return out


def _renumber_items(items: list, number_field: str) -> list:
    """Items'ni GLOBAL tartib bilan qayta nomerlash, asl raqamni saqlash."""
    if not items:
        return items
    out = []
    for i, item in enumerate(items, start=1):
        if isinstance(item, dict):
            it = dict(item)
            original = it.get(number_field)
            if original is not None and original != i:
                it[f"{number_field}_original"] = original
            it[number_field] = i
            out.append(it)
        else:
            out.append(item)
    return out


# ===== Main merger =====

def merge_pages(page_results: list[dict], doc_type: DocumentType) -> dict[str, Any]:
    """
    Page-by-page natijalardan yagona hujjat JSON yasash.

    page_results: list[dict] — har dict bir sahifaning AI javobi
    doc_type: DocumentType — array maydonlarini aniqlash uchun
    """
    if not page_results:
        return {}

    if len(page_results) == 1:
        # 1 sahifa — faqat clean qilish
        result = dict(page_results[0])
        if "_meta" in result and isinstance(result["_meta"], dict):
            result["_meta"]["page_count"] = 1
        return result

    array_fields = set(ARRAY_FIELDS_BY_TYPE.get(doc_type, []))
    item_list_field = ITEM_LIST_BY_TYPE.get(doc_type)
    number_field = NUMBER_FIELD_BY_TYPE.get(doc_type, "item_number")

    # 1. HEADER maydonlar — birinchi sahifadan boshlab to'ldirish
    headers: dict = {}
    for page in page_results:
        if not isinstance(page, dict):
            continue
        for k, v in page.items():
            if k in array_fields or k in ("_meta", "additional_fields", "raw_text"):
                continue
            if k not in headers or _is_empty(headers[k]):
                headers[k] = v
            elif isinstance(headers[k], dict) and isinstance(v, dict):
                # nested dict (masalan sender, buyer) — bo'sh maydonlarni to'ldirish
                headers[k] = _deep_merge_preferring_first(headers[k], v)

    # 2. ARRAY maydonlar — barchadan birlashtirish
    arrays: dict = {f: [] for f in array_fields}
    for page in page_results:
        for f in array_fields:
            v = page.get(f, [])
            if isinstance(v, list):
                arrays[f].extend(v)

    # 3. _meta merge
    pages_meta = [p.get("_meta") for p in page_results if isinstance(p.get("_meta"), dict)]
    meta = _merge_meta(pages_meta)

    # 4. additional_fields merge
    additional = _merge_additional_fields(page_results)

    # 5. raw_text — sahifa separatori
    raw_parts = []
    for i, page in enumerate(page_results, start=1):
        text = page.get("raw_text") or ""
        if text:
            raw_parts.append(f"━━━ PAGE {i} ━━━\n{text}")
    raw_text = "\n\n".join(raw_parts)

    # 6. Build merged dict
    merged: dict = {}
    merged["_meta"] = meta
    merged.update(headers)
    merged.update(arrays)
    merged["additional_fields"] = additional
    merged["raw_text"] = raw_text

    # 7. Items'ni global renumber
    if item_list_field and item_list_field in merged:
        items = merged[item_list_field]
        if isinstance(items, list):
            merged[item_list_field] = _renumber_items(items, number_field)

    return merged


# ===== Validatsiya helper'lari =====

def validate_invoice_totals(data: dict) -> dict[str, Any]:
    """
    Invoice items'dan total'ni tekshirish. Returns: {is_consistent, computed, stated, diff}
    """
    items = data.get("items") or []
    if not items:
        return {"is_consistent": None, "reason": "Items yo'q"}

    computed = 0.0
    for item in items:
        if isinstance(item, dict):
            total = item.get("total_price")
            if isinstance(total, (int, float)):
                computed += float(total)

    stated = data.get("total_amount")
    if stated is None or not isinstance(stated, (int, float)):
        return {"is_consistent": None, "computed": round(computed, 2), "reason": "total_amount yo'q"}

    diff = abs(computed - float(stated))
    return {
        "is_consistent": diff < 0.01,
        "computed": round(computed, 2),
        "stated": float(stated),
        "diff": round(diff, 2),
    }


def validate_packing_totals(data: dict) -> dict[str, Any]:
    packages = data.get("packages") or []
    if not packages:
        return {"is_consistent": None, "reason": "Packages yo'q"}

    gross = sum(
        float(p.get("gross_weight_kg") or 0) for p in packages if isinstance(p, dict)
    )
    net = sum(
        float(p.get("net_weight_kg") or 0) for p in packages if isinstance(p, dict)
    )

    return {
        "computed_gross_kg": round(gross, 3),
        "computed_net_kg": round(net, 3),
        "stated_gross_kg": data.get("total_gross_weight_kg"),
        "stated_net_kg": data.get("total_net_weight_kg"),
    }
