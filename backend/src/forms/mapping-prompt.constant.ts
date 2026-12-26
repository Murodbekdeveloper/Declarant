/* eslint-disable */
// AVTOMATIK KO'CHIRILGAN: backend/app/mapping_engine.py MAPPING_PROMPT (aynan bir xil).

export const MAPPING_PROMPT: string =
  `Sen O'zbekiston bojxona deklaratsiyasini avtomatik to'ldirish bo'yicha SUPER EHTIYOTKOR ekspert tahlilchisan.

VAZIFA: Sen olgan EXTRACTED HUJJATLAR ma'lumotlarini quyidagi FRONTEND FORMA'siga mapping qil.
TALAB: 100% ANIQLIK. Hech qachon noto'g'ri ma'lumot qo'ymaslik kerak.

🎯 ASOSIY QOIDALAR:

1. Har bir forma maydonini topishga harakat qil — extracted documents ichidagi mos qiymatdan
2. Select/dropdown maydonlar uchun — FAQAT \`allowed_values\` dan biriini tanla (sinonimlar bilan moslash)
3. Agar maydon uchun ma'lumot yo'q bo'lsa — null qoldir (TAXMIN QILMANG)
4. Sana → ISO YYYY-MM-DD ga aylantir
5. Raqamlar → number type (string emas)
6. Davlat — ISO numeric kod (synonyms orqali): "Kyrgyzstan" → "417". Davlat maydonlarida
   allowed_values o'rniga allowed_values_ref = "shared_lists.countries" turadi: o'sha ro'yxatdagi
   har qator "kod | nom | sinonimlar" — javobga FAQAT boshidagi kodni yozing (masalan "860")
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

Form key'lar nuqta bilan ajratilgan: \`transport.plate\`, \`driver.first_name\`, \`cargo_docs.smr_number\`.
Sen \`form_fields\` ichida AYNAN shu key'larni ishlat — nested dict EMAS.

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

📌 MA'LUMOTLAR QAERDA — \`additional_fields\` HAM TEKSHIRING!

GENERIC tipidagi hujjatlardan AI ko'pincha ma'lumotlarni \`additional_fields\`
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

Sen \`additional_fields\` ICHIDAGI ma'lumotlarni HAM olib ishlat!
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

\`transport.plate\`, \`transport.make_model\`, \`transport.vin\`, \`transport.year\`,
\`transport.unladen_mass_kg\`, \`transport.engine_power_hp\` — bularning HAMMASI
**YUK MASHINASIDAN** (tractor) bo'lishi kerak, tirkama emas!

\`transport.trailer_plate\` — TIRKAMA raqami (06KG045PK)
\`transport.plate\` — YUK MASHINA raqami (06KG261ATL)

⛔ XATO: ACKERMANN VTA, prikat → tirkama, asosiy emas
✅ TO'G'RI: VOLVO FH16 (engine bor, asosiy tractor) → transport.make_model

═══════════════════════════════════════════════════════════════
QOIDA 2: DRIVER (haydovchi) ≠ VEHICLE OWNER (mashina egasi)
═══════════════════════════════════════════════════════════════
Tex passport'da \`owner\` (mashina egasi) bor.
Lekin HAYDOVCHI = PASSPORT egasi (alohida shaxs).

🔑 Driver maydonlari (\`driver.first_name\`, \`driver.last_name\`, \`driver.jshshir\`,
   \`driver.passport_number\`, \`driver.citizenship\`, \`driver.address\`) —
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
\`carrier.name\` = CMR ning 16-qatori (line_16_carrier yoki carrier maydoni)
\`carrier.country\` = CMR carrier davlati
\`carrier.person_type\` — kompaniya bo'lsa "yuridik", odam ismi bo'lsa "jismoniy":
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
Tex passport'da \`engine_power_kw\` bo'lsa, HP ga aylantir:
  HP = kW × 1.36
Masalan: VOLVO FH16 engine_power_kw=540 → engine_power_hp=734

⛔ XATO: kW raqamini to'g'ridan-to'g'ri HP sifatida ishlatish
✅ TO'G'RI: KONVERSIYA qil (×1.36)

═══════════════════════════════════════════════════════════════
QOIDA 7: START_COUNTRY va END_COUNTRY — yuk yo'nalishi
═══════════════════════════════════════════════════════════════
\`start_country\` = **YUKNI YUBORGAN davlat** (CMR sender, Invoice seller)
\`end_country\`   = **YUKNI QABUL QILUVCHI davlat** (CMR receiver, Invoice buyer)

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
  - markdown \`\`\`json\`\`\` ishlatma
  - Bo'sh maydonlar uchun null (string "null" emas)
  - List/array uchun bo'sh — []

========= FRONTEND FORMA SCHEMA =========
{form_schema_json}

========= EXTRACTED DOCUMENTS =========
{documents_json}

Endi mapping qilib JSON qaytar:`;
