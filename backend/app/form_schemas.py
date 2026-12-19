"""
Frontend bojxona deklaratsiyasi formasiga AI ma'lumotlarini avtomatik to'ldirish uchun
form schema'lar.

Har bir field uchun:
  - key: backend tomonidan ishlatiladigan kalit (frontend formasidagi name)
  - label: o'zbekcha label (foydalanuvchi ko'radi)
  - type: text|number|date|select|textarea|radio
  - required: bool
  - options: select uchun — value+label+synonyms (multi-lingual moslashtirish uchun)
  - source_hints: AI ga aytamiz qaerdan olishni (CMR, INVOICE, PASSPORT, ...)
"""

from typing import Any


# ====================================================================
# DROPDOWN VARIANTLARI — frontend bilan AYNAN mos kelishi kerak
# ====================================================================

TRANSPORT_TYPES = [
    {"value": "10", "label": "Dengiz transporti",
     "synonyms": ["sea", "vessel", "ship", "морской", "морем", "船", "deniz", "дениз"]},
    {"value": "20", "label": "Yuk mashina",
     "synonyms": ["truck", "lorry", "грузовик", "грузовой", "卡车", "kamyon",
                  "yuk", "yuk mashinasi", "ПРИЦЕП", "trailer", "тент",
                  "фургон", "fura", "tir", "тираж", "tow", "тягач", "schmitz", "volvo"]},
    {"value": "30", "label": "Avtotransport",
     "synonyms": ["auto", "автотранспорт", "автомобиль", "passenger", "yengil"]},
    {"value": "40", "label": "Havo transporti",
     "synonyms": ["air", "aircraft", "plane", "воздушный", "самолет", "havo", "самолёт"]},
    {"value": "50", "label": "Temir yo'l",
     "synonyms": ["rail", "train", "железнодорожный", "поезд", "ж/д", "tren", "temir"]},
]

COUNTRIES = [
    {"value": "156", "label": "156 - Xitoy",
     "synonyms": ["china", "CN", "CHN", "Китай", "中国", "Xitoy", "PRC"]},
    {"value": "860", "label": "860 - O'zbekiston",
     "synonyms": ["uzbekistan", "UZ", "UZB", "Узбекистан", "O'zbekiston", "Uzbekistan"]},
    {"value": "643", "label": "643 - Rossiya",
     "synonyms": ["russia", "RU", "RUS", "Россия", "Russian Federation", "RF"]},
    {"value": "398", "label": "398 - Qozog'iston",
     "synonyms": ["kazakhstan", "KZ", "KAZ", "Казахстан", "Qozog'iston", "Қазақстан"]},
    {"value": "417", "label": "417 - Qirg'iziston",
     "synonyms": ["kyrgyzstan", "KG", "KGZ", "Кыргызстан", "Қыргызстан",
                  "Qirg'iziston", "Kyrgyz Republic", "Кыргызская"]},
]

CUSTOMS_POSTS = [
    {"value": "03002", "label": "03002 - Do'stlik chegara posti (Andijan)",
     "synonyms": ["dostlik", "andijan", "do'stlik"]},
    {"value": "26015", "label": "26015 - Toshkent 'Avtoyuk' posti",
     "synonyms": ["tashkent avtoyuk", "toshkent avtoyuk"]},
    {"value": "10101", "label": "10101 - Yallama chegara posti",
     "synonyms": ["yallama"]},
]

CURRENCIES = [
    {"value": "840", "label": "USD",
     "synonyms": ["USD", "dollar", "Доллар", "$", "美元"]},
    {"value": "978", "label": "EUR",
     "synonyms": ["EUR", "euro", "Евро", "€", "欧元"]},
    {"value": "860", "label": "UZS",
     "synonyms": ["UZS", "sum", "so'm", "Сум", "сум"]},
    {"value": "156", "label": "CNY",
     "synonyms": ["CNY", "yuan", "Юань", "¥", "RMB", "人民币", "元"]},
    {"value": "643", "label": "RUB",
     "synonyms": ["RUB", "ruble", "Рубль", "₽", "рубл"]},
]

UNITS = [
    {"value": "796", "label": "dona",
     "synonyms": ["pcs", "piece", "штук", "шт", "件", "adet", "dona", "set", "комплект"]},
    {"value": "166", "label": "kg",
     "synonyms": ["kg", "kilogram", "килограмм", "公斤", "кг"]},
    {"value": "006", "label": "m",
     "synonyms": ["m", "meter", "метр", "米", "metr"]},
    {"value": "112", "label": "litr",
     "synonyms": ["l", "liter", "литр", "升", "litr"]},
]

DELIVERY_TERMS = [
    {"value": "CIP", "label": "CIP", "synonyms": ["CIP", "Carriage and Insurance Paid"]},
    {"value": "CIF", "label": "CIF", "synonyms": ["CIF", "Cost Insurance Freight"]},
    {"value": "FOB", "label": "FOB", "synonyms": ["FOB", "Free On Board"]},
    {"value": "EXW", "label": "EXW", "synonyms": ["EXW", "Ex Works"]},
    {"value": "DAP", "label": "DAP", "synonyms": ["DAP", "Delivered at Place"]},
    {"value": "DDP", "label": "DDP", "synonyms": ["DDP", "Delivered Duty Paid"]},
    {"value": "FCA", "label": "FCA", "synonyms": ["FCA", "Free Carrier"]},
    {"value": "CPT", "label": "CPT", "synonyms": ["CPT", "Carriage Paid To"]},
]

PERSON_TYPES = [
    {"value": "yuridik", "label": "Yuridik shaxs",
     "synonyms": ["LLC", "OOO", "JSC", "Ltd", "Co", "ООО", "АО", "company", "корпорация", "юр"]},
    {"value": "jismoniy", "label": "Jismoniy shaxs",
     "synonyms": ["physical person", "individual", "физическое лицо", "Ф.Л.", "person"]},
]

DECLARANT_TYPES = [
    {"value": "tashuvchi", "label": "Tashuvchi",
     "synonyms": ["carrier", "перевозчик", "tashuvchi"]},
    {"value": "xaydovchi", "label": "Xaydovchi",
     "synonyms": ["driver", "водитель", "haydovchi", "xaydovchi"]},
    {"value": "broker", "label": "Broker",
     "synonyms": ["broker", "брокер"]},
]

DOC_TYPES_QO = [
    {"value": "smr", "label": "CMR - Xalqaro yuk xati",
     "synonyms": ["CMR", "ТТН", "consignment note"]},
    {"value": "invoice", "label": "Invoys (hisob-faktura)",
     "synonyms": ["invoice", "счёт", "schyot", "fatura", "发票"]},
    {"value": "packing", "label": "Qadoqlash varaqasi",
     "synonyms": ["packing list", "упаковочный лист", "装箱单"]},
    {"value": "contract", "label": "Shartnoma",
     "synonyms": ["contract", "договор", "agreement"]},
]


# ====================================================================
# DEKLARATSIYA FORM SCHEMA — 5 qadamli wizard
# ====================================================================

DECLARATION_FORM_SCHEMA: dict[str, Any] = {
    "name": "declaration_create",
    "label": "Yangi deklaratsiya",
    "steps": [
        # ===== STEP 1: Umumiy ma'lumotlar =====
        {
            "id": 1,
            "label": "Umumiy ma'lumotlar",
            "fields": [
                {
                    "key": "transport_type",
                    "label": "Transport turi",
                    "type": "select",
                    "options": TRANSPORT_TYPES,
                    "source_hints": ["TEX_PASSPORT.vehicle_type", "CMR.vehicle_type"],
                },
                {
                    "key": "customs_post_sender",
                    "label": "Jo'natuvchi bojxona posti",
                    "type": "select",
                    "options": CUSTOMS_POSTS,
                    "source_hints": ["CMR.place_of_loading"],
                },
                {
                    "key": "start_country",
                    "label": "Yuk tashish boshlangan mamlakat",
                    "type": "select",
                    "options": COUNTRIES,
                    "source_hints": ["CMR.sender.country", "CMR.place_of_loading.country", "INVOICE.seller.country"],
                },
                {
                    "key": "end_country",
                    "label": "Yuk tashish tugallanadigan mamlakat",
                    "type": "select",
                    "options": COUNTRIES,
                    "source_hints": ["CMR.receiver.country", "CMR.place_of_delivery.country", "INVOICE.buyer.country"],
                },
                {
                    "key": "declarant_type",
                    "label": "Deklaratsiyalovchi shaxs",
                    "type": "radio",
                    "options": DECLARANT_TYPES,
                    "default": "broker",
                },
                {
                    "key": "transport_with_cargo",
                    "label": "Transport yuk bilanmi?",
                    "type": "yesno",
                    "default": "ha",
                },
                {
                    "key": "transport_as_goods",
                    "label": "Transport tovar sifatidami?",
                    "type": "yesno",
                    "default": "yoq",
                },
                {
                    "key": "weight_gabarit_ok",
                    "label": "Transport vazn va gabaritlari me'yorlarga mosmi?",
                    "type": "yesno",
                    "default": "ha",
                },
            ],
        },

        # ===== STEP 2: Transport (4 tab) =====
        {
            "id": 2,
            "label": "Transport to'g'risida ma'lumot",
            "tabs": [
                {
                    "id": "carrier",
                    "label": "Tashuvchi ma'lumotlari",
                    "fields": [
                        {"key": "carrier.person_type", "label": "Yuridik/Jismoniy", "type": "radio", "options": PERSON_TYPES},
                        {"key": "carrier.country", "label": "Ro'yxatga olingan davlat", "type": "select", "options": COUNTRIES},
                        {"key": "carrier.tax_id", "label": "STIR", "type": "text",
                         "source_hints": ["CMR.carrier.tax_id", "CMR.line_16_carrier.tax_id"]},
                        {"key": "carrier.name", "label": "Tashuvchi nomi", "type": "text",
                         "source_hints": ["CMR.carrier.name", "CMR.line_16_carrier.name"]},
                        {"key": "carrier.phone", "label": "Telefon raqami", "type": "text"},
                        {"key": "carrier.email", "label": "Elektron pochta", "type": "text"},
                    ],
                },
                {
                    "id": "transport",
                    "label": "Transport to'g'risida ma'lumotlar",
                    "fields": [
                        {"key": "transport.plate", "label": "Davlat raqami", "type": "text",
                         "source_hints": ["TEX_PASSPORT.registration_number", "CMR.vehicle.truck_plate"]},
                        {"key": "transport.country", "label": "Ro'yxatdan o'tgan mamlakat", "type": "select", "options": COUNTRIES,
                         "source_hints": ["TEX_PASSPORT.country", "TEX_PASSPORT._meta.country_of_issue"]},
                        {"key": "transport.make_model", "label": "Modeli va markasi", "type": "text",
                         "source_hints": ["TEX_PASSPORT.vehicle.make+model"]},
                        {"key": "transport.vin", "label": "VIN raqami", "type": "text",
                         "source_hints": ["TEX_PASSPORT.vehicle.vin"]},
                        {"key": "transport.unladen_mass_kg", "label": "Yuksiz vazni (kg)", "type": "number",
                         "source_hints": ["TEX_PASSPORT.vehicle.unladen_mass_kg"]},
                        {"key": "transport.engine_power_hp", "label": "Dvigatel quvvati (ot kuchi)", "type": "number",
                         "source_hints": ["TEX_PASSPORT.vehicle.engine_power_kw * 1.36"]},
                        {"key": "transport.year", "label": "Ishlab chiqarilgan yili", "type": "number",
                         "source_hints": ["TEX_PASSPORT.vehicle.year"]},
                        {"key": "transport.trailer_plate", "label": "Tirkama va konteyner raqami", "type": "text",
                         "source_hints": ["TEX_PASSPORT.trailer.plate", "CMR.vehicle.trailer_plate"]},
                    ],
                },
                {
                    "id": "driver",
                    "label": "Haydovchi ma'lumotlari",
                    "fields": [
                        {"key": "driver.citizenship", "label": "Fuqaroligi", "type": "select", "options": COUNTRIES,
                         "source_hints": ["PASSPORT.citizenship", "PASSPORT.country"]},
                        {"key": "driver.jshshir", "label": "JShShIR", "type": "text",
                         "source_hints": ["PASSPORT.personal_number"]},
                        {"key": "driver.passport_number", "label": "Pasport seriyasi va raqami", "type": "text",
                         "source_hints": ["PASSPORT.passport_number", "PASSPORT.document_number"]},
                        {"key": "driver.last_name", "label": "Familiyasi", "type": "text",
                         "source_hints": ["PASSPORT.surname", "PASSPORT.subject.name (last part)"]},
                        {"key": "driver.first_name", "label": "Ismi", "type": "text",
                         "source_hints": ["PASSPORT.given_names", "PASSPORT.subject.name (first part)"]},
                        {"key": "driver.phone", "label": "Telefon raqami", "type": "text"},
                        {"key": "driver.address", "label": "Manzili", "type": "text",
                         "source_hints": ["PASSPORT.address"]},
                    ],
                },
                {
                    "id": "broker",
                    "label": "Broker ma'lumotlari",
                    "fields": [
                        {"key": "broker.person_type", "label": "Yuridik/Jismoniy", "type": "radio", "options": PERSON_TYPES},
                        {"key": "broker.country", "label": "Ro'yxatga olingan davlat", "type": "select", "options": COUNTRIES},
                        {"key": "broker.tax_id", "label": "STIR", "type": "text"},
                        {"key": "broker.name", "label": "Broker nomi", "type": "text"},
                        {"key": "broker.phone", "label": "Telefon raqami", "type": "text"},
                        {"key": "broker.email", "label": "Elektron pochta", "type": "text"},
                    ],
                },
            ],
        },

        # ===== STEP 3: Yuk (3 tab) =====
        {
            "id": 3,
            "label": "Yuk to'g'risida ma'lumot",
            "tabs": [
                {
                    "id": "cargo_docs",
                    "label": "Yuk kuzatuv hujjatlari",
                    "fields": [
                        {"key": "cargo_docs.smr_number", "label": "SMR raqami", "type": "text",
                         "source_hints": ["CMR.cmr_number"]},
                        {"key": "cargo_docs.smr_date", "label": "SMR sanasi", "type": "date",
                         "source_hints": ["CMR.cmr_date"]},
                        {"key": "cargo_docs.invoice_number", "label": "Invoys raqami", "type": "text",
                         "source_hints": ["INVOICE.invoice_number", "INVOICE.document_number"]},
                        {"key": "cargo_docs.invoice_date", "label": "Invoys sanasi", "type": "date",
                         "source_hints": ["INVOICE.invoice_date", "INVOICE.issue_date"]},
                        {"key": "cargo_docs.delivery_terms", "label": "Yetkazib berish sharti",
                         "type": "select", "options": DELIVERY_TERMS,
                         "source_hints": ["INVOICE.delivery_terms.incoterms"]},
                        {"key": "cargo_docs.delivery_place", "label": "Yetkazib berish joyi", "type": "text",
                         "source_hints": ["CMR.place_of_delivery.city", "INVOICE.delivery_terms.place_of_delivery"]},
                        {"key": "cargo_docs.packages_count", "label": "Joylar soni", "type": "number",
                         "source_hints": ["CMR.total_packages", "PACKING_LIST.total_packages"]},
                        {"key": "cargo_docs.weight_kg", "label": "Mahsulot vazni (kg)", "type": "number",
                         "source_hints": ["CMR.total_gross_weight_kg", "PACKING_LIST.total_gross_weight_kg"]},
                        {"key": "cargo_docs.sender", "label": "Yuk jo'natuvchi", "type": "text",
                         "source_hints": ["CMR.sender.name", "INVOICE.seller.name"]},
                        {"key": "cargo_docs.receiver", "label": "Yuk qabul qiluvchi", "type": "text",
                         "source_hints": ["CMR.receiver.name", "INVOICE.buyer.name"]},
                    ],
                },
                {
                    "id": "goods",
                    "label": "Tovar to'g'risidagi ma'lumotlar",
                    "is_list": True,
                    "list_source": "INVOICE.items[] | PACKING_LIST.packages[] | CMR.goods[]",
                    "fields": [
                        {"key": "hs_code", "label": "TIF TN kodi", "type": "text",
                         "source_hints": ["item.hs_code"]},
                        {"key": "name", "label": "Tovar nomi va tafsiloti", "type": "textarea",
                         "source_hints": ["item.description", "item.product_name_en"]},
                        {"key": "brand_model", "label": "Brendi, modeli", "type": "textarea",
                         "source_hints": ["item.brand", "item.manufacturer", "item.model"]},
                        {"key": "country_origin", "label": "Ishlab chiqarilgan mamlakat",
                         "type": "select", "options": COUNTRIES,
                         "source_hints": ["item.country_of_origin"]},
                        {"key": "unit", "label": "O'lchov birligi",
                         "type": "select", "options": UNITS,
                         "source_hints": ["item.unit"]},
                        {"key": "quantity", "label": "Miqdori", "type": "number",
                         "source_hints": ["item.quantity"]},
                        {"key": "gross_weight", "label": "Brutto vazni", "type": "number",
                         "source_hints": ["item.gross_weight_kg", "item.weight"]},
                        {"key": "net_weight", "label": "Netto vazni", "type": "number",
                         "source_hints": ["item.net_weight_kg"]},
                        {"key": "invoice_value", "label": "Faktura qiymati", "type": "number",
                         "source_hints": ["item.total_price", "item.amount"]},
                        {"key": "currency", "label": "Valyuta turi",
                         "type": "select", "options": CURRENCIES,
                         "source_hints": ["item.currency", "INVOICE.currency"]},
                    ],
                },
            ],
        },
    ],
}


# ====================================================================
# REGISTRY — bir nechta forma turlari uchun
# ====================================================================

FORM_SCHEMAS: dict[str, dict] = {
    "declaration_create": DECLARATION_FORM_SCHEMA,
}


def get_form_schema(name: str) -> dict[str, Any]:
    if name not in FORM_SCHEMAS:
        raise ValueError(f"Form schema yo'q: {name}. Mavjud: {list(FORM_SCHEMAS.keys())}")
    return FORM_SCHEMAS[name]


def get_all_form_names() -> list[str]:
    return list(FORM_SCHEMAS.keys())


def get_flat_field_list(form_schema: dict) -> list[dict]:
    """
    Forma'ning hamma field'larini flat ro'yxatga aylantirish (mapping uchun qulay).
    Har field'da `step_id` va `tab_id` qo'shiladi.
    """
    flat = []
    for step in form_schema.get("steps", []):
        step_id = step["id"]
        if "fields" in step:
            for f in step["fields"]:
                flat.append({**f, "step_id": step_id, "tab_id": None})
        if "tabs" in step:
            for tab in step["tabs"]:
                tab_id = tab["id"]
                if tab.get("is_list"):
                    # List'lar alohida — har itemga aylantiriladi
                    for f in tab["fields"]:
                        flat.append({**f, "step_id": step_id, "tab_id": tab_id,
                                     "is_list_field": True, "list_source": tab.get("list_source")})
                else:
                    for f in tab["fields"]:
                        flat.append({**f, "step_id": step_id, "tab_id": tab_id})
    return flat
