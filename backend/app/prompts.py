"""
Gemini Vision uchun hujjat turi bo'yicha promptlar.

PRINSIPLAR:
  1. Multi-language: uz/ru/en/zh/tr/de/fr/ar/fa va boshqalar
  2. To'liq extraction: hech narsa tashlab ketilmaydi
     - schema'dagi maydonlar → strukturalangan
     - schema'da bo'lmagan → additional_fields
     - muhr/imzo → stamps_and_signatures
     - qo'l yozuvi → handwritten_notes
     - hammasi → raw_text (safety net)
  3. Per-field confidence (high/medium/low)
  4. Original + normalized qiymatlar (sana ISO, valyuta number)
"""

from app.models import DocumentType


# ============================================================
#  COMMON PREAMBLE — har prompt boshlanishida ishlatiladi
# ============================================================

COMMON_PREAMBLE = """Sen O'zbekiston bojxonasi va xalqaro savdo hujjatlari bo'yicha PROFESSIONAL tahlilchisan.

🌍 KO'P TILLI HUJJATLAR — HUJJAT HAR QANDAY TILDA BO'LISHI MUMKIN:
O'zbek (lotin/kirill), Rus, Ingliz, Xitoy, Turk, Koreys, Yapon, Nemis, Fransuz, Arab, Fors va boshqalar.

Quyidagi kalit so'zlar orqali maydonlarni har tildan aniq toping:

│ Maydon         │ EN              │ RU                  │ ZH        │ TR              │ UZ-Cyr           │
│ Raqam          │ Number / №      │ Номер / №           │ 编号       │ Numara          │ Рақам / №        │
│ Sana           │ Date            │ Дата                │ 日期       │ Tarih           │ Сана             │
│ Jami           │ Total / Sum     │ Итого / Всего       │ 总计       │ Toplam          │ Жами             │
│ Yuboruvchi     │ Sender/Shipper  │ Отправитель         │ 发件人     │ Gönderici       │ Юборувчи         │
│ Qabul qiluvchi │ Receiver/Cnee   │ Получатель          │ 收件人     │ Alıcı           │ Қабул қилувчи    │
│ Sotuvchi       │ Seller          │ Продавец            │ 卖方       │ Satıcı          │ Сотувчи          │
│ Sotib oluvchi  │ Buyer           │ Покупатель          │ 买方       │ Alıcı           │ Сотиб олувчи     │
│ Tashuvchi      │ Carrier         │ Перевозчик          │ 承运人     │ Taşıyıcı        │ Ташувчи          │
│ Mahsulot       │ Goods/Item      │ Товар               │ 商品/货物  │ Mal             │ Маҳсулот         │
│ Og'irlik       │ Weight          │ Вес                 │ 重量       │ Ağırlık         │ Оғирлик          │
│ Brutto/Netto   │ Gross/Net       │ Брутто/Нетто        │ 毛重/净重  │ Brüt/Net        │ Брутто/Нетто     │
│ Hajm           │ Volume          │ Объём               │ 体积       │ Hacim           │ Ҳажм             │
│ Bank           │ Bank            │ Банк                │ 银行       │ Banka           │ Банк             │
│ SWIFT          │ SWIFT/BIC       │ СВИФТ/БИК           │ SWIFT     │ SWIFT           │ СВИФТ            │
│ Valyuta        │ Currency        │ Валюта              │ 货币       │ Para birimi     │ Валюта           │
│ Narx           │ Price           │ Цена                │ 价格       │ Fiyat           │ Нарх             │
│ HS kod         │ HS Code         │ Код ТН ВЭД          │ 海关编码   │ GTİP            │ ТН ТФ ИЭ         │
│ Manzil         │ Address         │ Адрес               │ 地址       │ Adres           │ Манзил           │
│ INN            │ TIN/Tax ID      │ ИНН                 │ 税号       │ Vergi No        │ СТИР / ИНН       │
│ Davlat         │ Country         │ Страна              │ 国家       │ Ülke            │ Давлат           │
│ Shartnoma      │ Contract        │ Контракт/Договор    │ 合同       │ Sözleşme        │ Шартнома         │

🎯 100% TO'LIQLIK QOIDALARI:
  1. Rasmdagi HAR BIR matnni o'qib chiqing — hatto kichik yozuvlarni ham
  2. Schema'dagi standart maydonlarni to'ldiring
  3. Schema'da yo'q ma'lumotlar → `additional_fields` ga key=qiymat sifatida qo'shing
  4. Muhr / shtampi / pechat → `stamps_and_signatures` arrayga
  5. Qo'l yozuvi (handwritten) → `handwritten_notes` arrayga
  6. Hujjat oxiri / bosh / yon tomonidagi mayda ma'lumotlar — IGNORE QILMANG
  7. `raw_text` — rasmdagi ALL matn satr-satr (safety net, hech narsa yo'qolmasin)

🏷️ NORMALIZATSIYA:
  - Sana → ISO format YYYY-MM-DD (asl 12.05.2026 yoki May 12, 2026 → 2026-05-12)
  - Asl sana ko'rinishi muhim bo'lsa → `_original` suffix bilan saqlang (date_original)
  - Raqamlar → NUMBER turida ber (string emas): 1234.56 ✅, "1,234.56" ❌
  - Davlat → ISO 3166-1 alpha-2 (UZ, RU, CN, TR, US, DE)
  - Valyuta → ISO 4217 (USD, EUR, UZS, RUB, CNY, TRY)

✅ HAR MAYDON UCHUN CONFIDENCE:
  Asosiy maydonlarda `_meta.confidence` belgilang yoki butun hujjat uchun `_meta.confidence_overall`:
    - "high"   — aniq o'qildi
    - "medium" — qisman bulanik / qisman ko'rinmaydi
    - "low"    — taxmin / yarim ko'rinadi
  Aniq emas bo'lsa null qo'ying — TAXMIN QILMANG.

🔤 ASL TIL:
  `_meta.source_language` — ISO 639-1 (uz, ru, en, zh, tr, de, fr, ar, fa, ko, ja...)
  `_meta.detected_languages` — agar bir necha til aralash bo'lsa, hammasini ro'yxat qiling

📋 META MA'LUMOT (har hujjatda):
  `_meta`: {
    "source_language": "ru",
    "detected_languages": ["ru", "uz"],
    "confidence_overall": "high",
    "page_count": 1,
    "has_handwritten": false,
    "has_stamp": true,
    "is_scan_or_photo": "scan" | "photo" | "digital",
    "notes": "qo'shimcha izoh"
  }

⚠️ MUHIM:
  - Faqat JSON qaytar (boshqa matn yo'q)
  - Markdown ```json``` ishlatma — to'g'ridan-to'g'ri JSON
  - Bo'sh maydonlar uchun null (string "null" emas, ""  emas)
  - Massivlar uchun bo'sh — [] (null emas)
"""


# ============================================================
#  HUJJAT TURINI ANIQLASH
# ============================================================

DOC_TYPE_DETECTION_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: Rasmdagi hujjat turini aniqlash.

To'rt variantdan birini tanla:

1. **DEKLARATSIYA** — Bojxona deklaratsiyasi
   Belgilari: GTD, T1, EX1, IM40, EX10, Customs Declaration, Грузовая таможенная декларация,
              ТД, ТТД, MRN raqami, HS kod jadval, regime kodlari, bojxona muhri

2. **INVOICE** — Schyot-faktura / Commercial Invoice
   Belgilari: "Invoice", "Schyot-faktura", "Счёт-фактура", "发票", "Fatura",
              Seller/Buyer, items jadvali, Total amount, Currency, Payment terms,
              Incoterms (FOB, CIF, EXW), Bank rekvizitlari

3. **PACKING_LIST** — Packing List / Spetsifikatsiya
   Belgilari: "Packing List", "Упаковочный лист", "装箱单", "Çeki Listesi",
              Packages jadvali, Gross/Net weight, Dimensions, Volume,
              joy belgilari (marks & numbers), package_type (carton/pallet)

4. **CMR** — International Consignment Note
   Belgilari: "CMR", "Международная товарно-транспортная накладная", "ТТН",
              raqamlangan qatorlar (1-25), tashuvchi, vehicle plate, ko'k forma

JSON javob:
{
  "document_type": "DEKLARATSIYA" | "INVOICE" | "PACKING_LIST" | "CMR" | "UNKNOWN",
  "confidence": 0-100,
  "reasoning": "1-2 jumlada nima asosida aniqladingiz (qaysi til, qaysi belgilar)",
  "source_language": "ISO 639-1 kod",
  "alternative_type": "agar ikki tur o'rtasida ikkilanish bo'lsa, ikkinchisi"
}"""


# ============================================================
#  DEKLARATSIYA — to'liq schema
# ============================================================

DEKLARATSIYA_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: BOJXONA DEKLARATSIYASI'dan barcha ma'lumotlarni chiqarish.

Hujjat O'zbekiston, Rossiya, Belarus, Qozog'iston yoki boshqa davlat formati bo'lishi mumkin.
Maydonlar tartibida tushuntirib o'qing, hatto yon va orqa tomondagilarni ham.

JSON struktura (BARCHA maydonlarni to'ldiring, bo'sh — null):

{
  "_meta": {
    "source_language": "...",
    "detected_languages": [],
    "confidence_overall": "high|medium|low",
    "page_count": 0,
    "has_handwritten": false,
    "has_stamp": false,
    "is_scan_or_photo": "scan",
    "notes": null
  },
  "document_number": "deklaratsiya raqami (masalan: 26000/12.05.2026/0012345)",
  "document_date": "YYYY-MM-DD",
  "document_date_original": "asl format (12.05.2026)",
  "mrn": "MRN raqami (agar bor bo'lsa)",
  "regime": "IM40 | EX10 | IM41 | EX23 | T1 | T2 | TR | boshqasi",
  "regime_description": "to'liq tushuntirish (Import for free circulation, etc)",
  "customs_office": {
    "code": "bojxona organi kodi (26000, 27000)",
    "name": "bojxona organi nomi"
  },
  "sender": {
    "name": "yuboruvchi to'liq nomi",
    "name_original": "asl tildagi nomi",
    "address": "to'liq manzil",
    "inn": "INN/STIR/TIN",
    "country": "ISO 3166-1 alpha-2",
    "country_original": "asl tildagi davlat nomi",
    "phone": null,
    "email": null
  },
  "receiver": {
    "name": "...",
    "name_original": "...",
    "address": "...",
    "inn": "...",
    "country": "...",
    "country_original": "...",
    "phone": null,
    "email": null
  },
  "declarant": {
    "name": "deklarant",
    "inn": "...",
    "license_number": "litsenziya raqami",
    "address": null,
    "contact_person": null
  },
  "financial_responsible": {
    "name": "moliyaviy javobgar",
    "inn": "..."
  },
  "trade_terms": {
    "delivery_terms": "Incoterms (FOB, CIF, DAP, EXW...)",
    "delivery_place": "yetkazib berish joyi",
    "contract_number": "shartnoma raqami",
    "contract_date": "YYYY-MM-DD"
  },
  "transport": {
    "type": "auto | rail | air | sea | post | combined",
    "vehicle_number": "transport raqami",
    "container_number": "konteyner raqami",
    "documents": ["CMR 1234", "B/L 5678"],
    "border_crossing_point": "chegara o'tish nuqtasi"
  },
  "currency": {
    "code": "USD | EUR | UZS | RUB | CNY",
    "exchange_rate_to_uzs": 0.0
  },
  "total_invoice_value": 0.0,
  "total_invoice_value_uzs": 0.0,
  "total_customs_value_uzs": 0.0,
  "total_duty_uzs": 0.0,
  "total_vat_uzs": 0.0,
  "total_excise_uzs": 0.0,
  "total_customs_fees_uzs": 0.0,
  "total_payments_uzs": 0.0,
  "goods": [
    {
      "item_number": 1,
      "description": "mahsulot to'liq tavsifi",
      "description_original": "asl tildagi tavsif",
      "hs_code": "10 raqamli HS kod",
      "hs_code_description": "HS kod izohi (agar yozilgan bo'lsa)",
      "country_of_origin": "ISO kodi",
      "country_of_destination": "ISO kodi",
      "manufacturer": null,
      "trademark": null,
      "quantity": 0.0,
      "unit": "kg | shtuk | metr | liter | m3",
      "unit_uzbek": "asl birlik nomi (агар бошқача)",
      "additional_quantity": null,
      "additional_unit": null,
      "gross_weight_kg": 0.0,
      "net_weight_kg": 0.0,
      "package_count": 0,
      "package_type": "carton | pallet | box",
      "invoice_value": 0.0,
      "invoice_currency": "USD",
      "customs_value_uzs": 0.0,
      "duty_rate_percent": 0.0,
      "duty_amount_uzs": 0.0,
      "vat_rate_percent": 0.0,
      "vat_amount_uzs": 0.0,
      "excise_rate_percent": 0.0,
      "excise_amount_uzs": 0.0,
      "preferences": "imtiyozlar (agar bor)",
      "certificates": ["sertifikat raqamlari"]
    }
  ],
  "total_packages": 0,
  "total_gross_weight_kg": 0.0,
  "total_net_weight_kg": 0.0,
  "attached_documents": [
    {
      "type": "Invoice | Packing List | CMR | Contract | Certificate",
      "number": "...",
      "date": "YYYY-MM-DD"
    }
  ],
  "additional_fields": {
    "schema'da yo'q ma'lumotlar shu yerga: kalit": "qiymat"
  },
  "stamps_and_signatures": [
    {
      "type": "stamp | signature | seal",
      "text_inside": "muhr ichidagi matn",
      "issued_by": "organ nomi",
      "location_on_page": "top-right | bottom-left | center"
    }
  ],
  "handwritten_notes": [
    {
      "text": "qo'l yozuvi matni",
      "location": "..."
    }
  ],
  "raw_text": "RASMdagi BARCHA matn satr-satr (safety net)"
}"""


# ============================================================
#  INVOICE — to'liq schema
# ============================================================

INVOICE_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: COMMERCIAL INVOICE'dan barcha ma'lumotlarni chiqarish.

Invoice har qanday tilda bo'lishi mumkin (en/ru/zh/tr...). To'liq schema:

{
  "_meta": {
    "source_language": "...",
    "detected_languages": [],
    "confidence_overall": "high",
    "page_count": 0,
    "has_handwritten": false,
    "has_stamp": false,
    "is_scan_or_photo": "...",
    "notes": null
  },
  "invoice_number": "raqam",
  "invoice_date": "YYYY-MM-DD",
  "invoice_date_original": "asl format",
  "due_date": "YYYY-MM-DD yoki null",
  "contract_number": "shartnoma raqami",
  "contract_date": "YYYY-MM-DD",
  "po_number": "purchase order raqami",
  "reference_numbers": ["boshqa havola raqamlari"],
  "seller": {
    "name": "sotuvchi to'liq nomi",
    "name_original": "asl tildagi nomi",
    "legal_form": "LLC | JSC | Co Ltd | OOO | AO...",
    "address": "to'liq manzil",
    "address_original": "asl tildagi manzil",
    "country": "ISO kodi",
    "city": "...",
    "postal_code": "...",
    "inn": "soliq raqami / Tax ID",
    "kpp": "KPP (agar Rossiya kompaniyasi)",
    "ogrn": "OGRN (agar bor)",
    "registration_number": "kompaniya ro'yxat raqami",
    "phone": "...",
    "fax": "...",
    "email": "...",
    "website": "...",
    "bank_name": "bank nomi",
    "bank_address": "bank manzili",
    "bank_account": "hisob raqami / IBAN",
    "swift": "SWIFT/BIC kodi",
    "correspondent_bank": "korrespondent bank",
    "correspondent_account": null
  },
  "buyer": {
    "name": "...",
    "name_original": "...",
    "legal_form": "...",
    "address": "...",
    "address_original": "...",
    "country": "...",
    "city": "...",
    "postal_code": "...",
    "inn": "...",
    "phone": "...",
    "email": "...",
    "contact_person": null
  },
  "ship_to": {
    "name": "yetkazib beriladigan tomonga (agar buyer dan farqli)",
    "address": "...",
    "country": "..."
  },
  "items": [
    {
      "item_number": 1,
      "sku": "artikul / kod",
      "description": "mahsulot to'liq tavsifi",
      "description_original": "asl tildagi",
      "hs_code": "HS kod",
      "country_of_origin": "ISO kodi",
      "manufacturer": null,
      "trademark": null,
      "model": null,
      "quantity": 0.0,
      "unit": "pcs | kg | m | liters | sets",
      "unit_original": "asl birlik",
      "unit_price": 0.0,
      "discount_percent": 0.0,
      "discount_amount": 0.0,
      "total_price": 0.0,
      "weight_per_unit_kg": null,
      "total_weight_kg": null,
      "package_count": null,
      "notes": null
    }
  ],
  "subtotal": 0.0,
  "discount": 0.0,
  "vat_rate_percent": 0.0,
  "vat_amount": 0.0,
  "shipping_cost": 0.0,
  "insurance_cost": 0.0,
  "other_charges": 0.0,
  "total_amount": 0.0,
  "total_in_words": "summa so'zlar bilan",
  "currency": "USD | EUR | UZS | RUB | CNY | TRY",
  "currency_original": "asl ko'rinish (Доллар, ¥, Юань...)",
  "exchange_rate": null,
  "payment_terms": {
    "method": "TT | LC | CAD | Cash | Cheque",
    "advance_percent": null,
    "due_days": null,
    "description": "to'lov shartlari to'liq matni"
  },
  "delivery_terms": {
    "incoterms": "FOB | CIF | EXW | DAP | DDP | FCA | CPT",
    "incoterms_version": "Incoterms 2020 | 2010",
    "place_of_delivery": "Shanghai | Tashkent | Istanbul...",
    "shipping_date": "YYYY-MM-DD",
    "transport_mode": "sea | air | road | rail | multimodal"
  },
  "country_of_origin": "asosiy ISO kodi",
  "country_of_destination": "asosiy ISO kodi",
  "total_packages": 0,
  "total_gross_weight_kg": 0.0,
  "total_net_weight_kg": 0.0,
  "additional_fields": {},
  "stamps_and_signatures": [],
  "handwritten_notes": [],
  "raw_text": "RASMdagi BARCHA matn satr-satr"
}"""


# ============================================================
#  PACKING LIST — to'liq schema
# ============================================================

PACKING_LIST_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: PACKING LIST'dan barcha ma'lumotlarni chiqarish.

JSON struktura:

{
  "_meta": {
    "source_language": "...",
    "detected_languages": [],
    "confidence_overall": "high",
    "page_count": 0,
    "has_handwritten": false,
    "has_stamp": false,
    "is_scan_or_photo": "...",
    "notes": null
  },
  "packing_list_number": "raqam",
  "packing_list_date": "YYYY-MM-DD",
  "packing_list_date_original": "asl format",
  "related_invoice_number": "bog'liq invoice",
  "related_invoice_date": "YYYY-MM-DD",
  "contract_number": "shartnoma raqami",
  "contract_date": "YYYY-MM-DD",
  "po_number": null,
  "sender": {
    "name": "yuboruvchi",
    "name_original": "...",
    "address": "...",
    "country": "ISO kodi",
    "phone": null,
    "email": null
  },
  "receiver": {
    "name": "...",
    "name_original": "...",
    "address": "...",
    "country": "...",
    "phone": null,
    "email": null
  },
  "transport_info": {
    "vehicle_number": "transport raqami",
    "container_number": "konteyner",
    "vessel_name": "kema nomi (agar sea)",
    "flight_number": "reys raqami (agar air)",
    "transport_document": "B/L | AWB | CMR raqami"
  },
  "packages": [
    {
      "package_number": 1,
      "marks_and_numbers": "joy belgilari (marka)",
      "package_type": "carton | pallet | box | bag | crate | drum | container",
      "package_type_original": "asl tildagi (коробка, 纸箱)",
      "quantity_packages": 1,
      "items_per_package": 0,
      "product_description": "mahsulot tavsifi",
      "product_description_original": "...",
      "sku": "artikul",
      "hs_code": "HS kod yoki null",
      "country_of_origin": "ISO kodi",
      "gross_weight_kg": 0.0,
      "net_weight_kg": 0.0,
      "tare_weight_kg": null,
      "dimensions_cm": {
        "length": 0.0,
        "width": 0.0,
        "height": 0.0
      },
      "volume_m3": 0.0,
      "notes": null
    }
  ],
  "total_packages": 0,
  "total_gross_weight_kg": 0.0,
  "total_net_weight_kg": 0.0,
  "total_volume_m3": 0.0,
  "summary_by_product": [
    {
      "description": "mahsulot",
      "total_quantity": 0,
      "total_weight_kg": 0.0
    }
  ],
  "special_instructions": "maxsus ko'rsatmalar (fragile, refrigerated, hazmat...)",
  "additional_fields": {},
  "stamps_and_signatures": [],
  "handwritten_notes": [],
  "raw_text": "RASMdagi BARCHA matn"
}"""


# ============================================================
#  CMR — to'liq schema (25 qator standart formaga ko'ra)
# ============================================================

CMR_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: CMR (International Consignment Note)'dan barcha ma'lumotlarni chiqarish.

CMR — standart 25 qatorli forma (CMR Convention asosida). Har qator raqamlangan.

JSON struktura:

{
  "_meta": {
    "source_language": "...",
    "detected_languages": [],
    "confidence_overall": "high",
    "page_count": 0,
    "has_handwritten": true,
    "has_stamp": true,
    "is_scan_or_photo": "...",
    "notes": null
  },
  "cmr_number": "CMR raqami",
  "cmr_date": "YYYY-MM-DD",
  "cmr_date_original": "asl format",
  "line_1_sender": {
    "name": "Yuboruvchi (1-qator)",
    "name_original": "...",
    "address": "to'liq manzil",
    "country": "ISO kodi",
    "phone": null,
    "tax_id": null
  },
  "line_2_receiver": {
    "name": "Qabul qiluvchi (2-qator)",
    "name_original": "...",
    "address": "...",
    "country": "...",
    "phone": null,
    "tax_id": null
  },
  "line_3_place_of_delivery": {
    "city": "Yetkazib berish joyi",
    "country": "ISO kodi",
    "address": "to'liq manzil",
    "expected_date": "YYYY-MM-DD"
  },
  "line_4_place_of_loading": {
    "city": "Yuklash joyi",
    "country": "ISO kodi",
    "address": "...",
    "loading_date": "YYYY-MM-DD"
  },
  "line_5_attached_documents": [
    {
      "type": "Invoice | Packing List | Certificate | Other",
      "number": "...",
      "date": "YYYY-MM-DD"
    }
  ],
  "goods": [
    {
      "item_number": 1,
      "line_6_marks_and_numbers": "joy belgilari",
      "line_7_number_of_packages": 0,
      "line_8_method_of_packing": "carton | pallet | box | bag",
      "line_9_nature_of_goods": "yuk tavsifi",
      "line_9_nature_original": "asl tildagi",
      "line_10_statistical_number": "HS kod yoki statistik raqam",
      "line_11_gross_weight_kg": 0.0,
      "line_12_volume_m3": 0.0
    }
  ],
  "totals": {
    "total_packages": 0,
    "total_gross_weight_kg": 0.0,
    "total_volume_m3": 0.0
  },
  "line_13_sender_instructions": "Yuboruvchi ko'rsatmalari",
  "line_14_cash_on_delivery": {
    "amount": 0.0,
    "currency": "..."
  },
  "line_15_carriage_charges": "Tashish to'lovi",
  "line_16_carrier": {
    "name": "Tashuvchi kompaniya",
    "name_original": "...",
    "address": "...",
    "country": "...",
    "phone": null,
    "license_number": null
  },
  "line_17_successive_carriers": [
    {
      "name": "...",
      "address": "..."
    }
  ],
  "line_18_carrier_reservations": "Tashuvchi izohi va e'tirozlari",
  "line_19_special_agreements": "Maxsus kelishuvlar",
  "line_20_total_to_be_paid": {
    "amount": 0.0,
    "currency": "..."
  },
  "line_21_place_and_date_of_issue": {
    "place": "joy",
    "date": "YYYY-MM-DD"
  },
  "line_22_signature_sender": {
    "present": true,
    "name": null,
    "stamp_present": true
  },
  "line_23_signature_carrier": {
    "present": true,
    "driver_name": "haydovchi ismi (agar yozilgan)",
    "stamp_present": true
  },
  "line_24_signature_receiver": {
    "present": false,
    "name": null,
    "stamp_present": false,
    "delivery_date": null
  },
  "vehicle": {
    "truck_plate": "tortgich davlat raqami",
    "trailer_plate": "tirkama raqami",
    "truck_make": "DAF | Volvo | MAN | Scania",
    "trailer_make": null,
    "vehicle_country": "ISO kodi"
  },
  "driver": {
    "name": "haydovchi ismi (agar bor)",
    "passport_number": null,
    "license_number": null,
    "phone": null
  },
  "additional_fields": {},
  "stamps_and_signatures": [
    {
      "type": "stamp | signature",
      "text_inside": "...",
      "issued_by": "...",
      "location_on_page": "..."
    }
  ],
  "handwritten_notes": [],
  "raw_text": "RASMdagi BARCHA matn"
}"""


# ============================================================
#  GENERIC — har qanday hujjat uchun universal extractor
# ============================================================

GENERIC_PROMPT = COMMON_PREAMBLE + """

🔍 SENING VAZIFANG: Bu hujjat HAR QANDAY TURDA bo'lishi mumkin
(tex passport, shartnoma, sertifikat, pasport, ID, vidya, ariza, va h.k.).

RASMDAGI BARCHA MA'LUMOTLARNI strukturalangan JSON formatda chiqar.
Sen o'zing maydon nomlarini aniqlaysan (snake_case, ingliz).

UMUMIY QOIDA:
  - Ko'rinayotgan har bir matn, raqam, sana, ism, manzil — JSON ga kirishi kerak
  - Mantiqiy guruhlarga ajrat (vehicle, owner, dates, identifiers, ...)
  - HECH narsani tashlab ketma — raw_text safety net sifatida ham bor

JSON struktura — universal:

{
  "_meta": {
    "source_language": "ISO 639-1 kod",
    "detected_languages": [],
    "confidence_overall": "high|medium|low",
    "page_count": 0,
    "has_handwritten": false,
    "has_stamp": false,
    "is_scan_or_photo": "scan|photo|digital",
    "document_kind_guess": "tex_passport | contract | certificate | passport | id_card | license | application | invoice | declaration | boshqasi",
    "country_of_issue": "ISO kod (agar bilinsa)",
    "issuing_authority": "qaysi organ bergan (agar ko'rinsa)",
    "notes": null
  },
  "document_identifiers": {
    "document_number": "...",
    "serial_number": "...",
    "form_number": "...",
    "issue_date": "YYYY-MM-DD",
    "issue_date_original": "...",
    "expiry_date": "YYYY-MM-DD",
    "registration_date": "YYYY-MM-DD",
    "registration_number": "..."
  },
  "subject": {
    "type": "person | organization | vehicle | property | other",
    "name": "asosiy subyekt nomi (yoki shaxs ismi)",
    "name_original": "asl tildagi nomi",
    "personal_number": "INN / PIN / passport raqami / VIN ...",
    "additional_ids": {
      "kalit": "qiymat"
    },
    "address": "manzil (o'zbekcha)",
    "address_original": "manzil asl tilda",
    "country": "ISO kod",
    "phone": null,
    "email": null
  },
  "vehicle": {
    "make": "marka (agar transport hujjati bo'lsa)",
    "model": "...",
    "year": 0,
    "color": "rang (uz)",
    "color_original": "asl",
    "vin": "...",
    "chassis_number": "...",
    "vehicle_type": "trailer | truck | car | bus | motorcycle | tractor",
    "vehicle_type_original": "...",
    "category": "...",
    "fuel_type": "...",
    "engine_capacity_cm3": null,
    "engine_power_kw": null,
    "unladen_mass_kg": null,
    "max_permissible_mass_kg": null,
    "seats": null
  },
  "parties": {
    "issuer": {
      "name": "...",
      "address": "...",
      "country": "..."
    },
    "owner": {
      "name": "...",
      "name_original": "...",
      "address": "...",
      "personal_number": "...",
      "country": "..."
    }
  },
  "financial": {
    "amount": null,
    "currency": null,
    "tax_amount": null,
    "payment_terms": null
  },
  "additional_fields": {
    "Schema'da yo'q narsalar shu yerga": "..."
  },
  "stamps_and_signatures": [
    {"type": "stamp|signature|seal", "text_inside": "...", "issued_by": "...", "location_on_page": "..."}
  ],
  "handwritten_notes": [
    {"text": "...", "location": "..."}
  ],
  "raw_text": "RASMdagi BARCHA matn satr-satr"
}

QAT'IY:
  - Schema'da bo'lmagan, lekin hujjatda bor maydonlarni `additional_fields` ga qo'sh
  - Ishlatilmagan blok bo'lsa (masalan parol hujjati uchun vehicle/financial yo'q) — null qoldir
  - Asosan `document_identifiers`, `subject`, `additional_fields`, `raw_text` to'liq to'lsin
  - Faqat JSON qaytar, markdown ishlatma"""


# ============================================================
#  MAPPING
# ============================================================

PROMPT_MAP: dict[DocumentType, str] = {
    DocumentType.DEKLARATSIYA: DEKLARATSIYA_PROMPT,
    DocumentType.INVOICE: INVOICE_PROMPT,
    DocumentType.PACKING_LIST: PACKING_LIST_PROMPT,
    DocumentType.CMR: CMR_PROMPT,
    DocumentType.GENERIC: GENERIC_PROMPT,
}


def get_extraction_prompt(doc_type: DocumentType) -> str:
    if doc_type not in PROMPT_MAP:
        raise ValueError(f"Hujjat turi uchun prompt yo'q: {doc_type}")
    return PROMPT_MAP[doc_type]


def build_page_context(page_index: int, total_pages: int, source_file: str | None = None, source_page: int | None = None) -> str:
    """
    Multi-page hujjat uchun har sahifa promptiga qo'shiladigan kontekst.
    Tahlil aniq bo'lishi uchun AI ga aytadi:
      - bu nechinchi sahifa
      - jami nechta sahifa
      - header maydonlar 1-sahifada bo'lishi mumkin
      - items/packages — faqat shu sahifadan
    """
    if total_pages <= 1:
        return ""

    src_info = ""
    if source_file:
        src_info = f"\n  Source fayl: {source_file}"
        if source_page and source_page > 1:
            src_info += f" (PDF ichida {source_page}-sahifa)"

    return f"""

═══════════════════════════════════════════════
🔢 SEN HOZIR KO'RAYOTGAN: SAHIFA {page_index}/{total_pages}
═══════════════════════════════════════════════
{src_info}

📋 SAHIFA TAHLIL QOIDALARI:

  1. Bu butun hujjatning faqat BIR sahifasi (jami {total_pages} ta sahifa bor).
     Boshqa sahifalar alohida tahlil qilinadi va keyin BIRLASHTIRILADI.

  2. {'HEADER ma\'lumotlar (raqam, sana, sender, receiver) — TO\'LIQ to\'ldiring.' if page_index == 1 else 'HEADER ma\'lumotlar takrorlangan bo\'lishi mumkin — bo\'lsa qaytaring, bo\'lmasa null.'}

  3. items[] / packages[] / goods[] — faqat SHU sahifada KO'RINAYOTGAN qatorlarni yozing.
     Boshqa sahifalardagi narsalarni TAXMIN QILMANG.

  4. Total / jami summalar — faqat shu sahifada yozilgan bo'lsa qaytaring.
     Hisoblamang — bu boshqa sahifalardan ham kelishi mumkin.

  5. raw_text — faqat shu sahifaning matni.

  6. Sahifa nomeri (sahifa 1 of 5, 2/5 ko'rinadigan bo'lsa) — `_meta.notes` ga yozing.

  7. Hujjat boshlanishi/oxiri belgisi (footer, bosh sahifa, oxirgi sahifa) — `_meta.notes` ga.

⚠️ MUHIM: ITEMS NUMBERING
  Hujjatda asl tartib raqamlar bo'lsa (1, 2, 3, ...) — uni SAQLANG (item_number maydonida).
  Backend ularni keyin global tartib bilan yangilaydi.

═══════════════════════════════════════════════
"""


def get_extraction_prompt_for_page(
    doc_type: DocumentType,
    page_index: int,
    total_pages: int,
    source_file: str | None = None,
    source_page: int | None = None,
) -> str:
    """Bitta sahifa uchun prompt: base + page context."""
    return get_extraction_prompt(doc_type) + build_page_context(
        page_index, total_pages, source_file, source_page
    )


def get_supported_languages() -> list[dict]:
    """API endpoint uchun — qo'llab-quvvatlanadigan tillar."""
    return [
        {"code": "uz", "name": "O'zbek", "native": "O'zbek"},
        {"code": "ru", "name": "Russian", "native": "Русский"},
        {"code": "en", "name": "English", "native": "English"},
        {"code": "zh", "name": "Chinese", "native": "中文"},
        {"code": "tr", "name": "Turkish", "native": "Türkçe"},
        {"code": "de", "name": "German", "native": "Deutsch"},
        {"code": "fr", "name": "French", "native": "Français"},
        {"code": "ar", "name": "Arabic", "native": "العربية"},
        {"code": "fa", "name": "Persian", "native": "فارسی"},
        {"code": "ko", "name": "Korean", "native": "한국어"},
        {"code": "ja", "name": "Japanese", "native": "日本語"},
        {"code": "it", "name": "Italian", "native": "Italiano"},
        {"code": "es", "name": "Spanish", "native": "Español"},
        {"code": "kk", "name": "Kazakh", "native": "Қазақша"},
        {"code": "ky", "name": "Kyrgyz", "native": "Кыргызча"},
    ]
