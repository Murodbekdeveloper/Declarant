"use client";

import { SelectField, SubCard, YesNoRow } from "@/components/wizard/fields";
import { TRANSPORT_TYPES, CUSTOMS_POSTS, COUNTRIES } from "@/lib/nav";
import { DECLARANT_TYPES, DECLARATION_CATEGORIES } from "@/lib/options";

export function Step1General() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <SelectField label="Transport turi" options={TRANSPORT_TYPES} fieldKey="transport_type" />
        <SelectField
          label="Jo‘natuvchi bojxona posti"
          options={CUSTOMS_POSTS}
          fieldKey="customs_post_sender"
        />
        <SelectField label="Yuk tashish boshlangan mamlakat" options={COUNTRIES} fieldKey="start_country" />
        <SelectField label="Yuk tashish tugallanadigan mamlakat" options={COUNTRIES} fieldKey="end_country" />
      </div>
      <div className="space-y-5">
        <SelectField label="Deklarant" options={DECLARANT_TYPES} fieldKey="declarant_type" />
        <SelectField
          label="Deklaratsiya bo‘limi"
          options={DECLARATION_CATEGORIES}
          fieldKey="declaration_category"
          placeholder="Avtomatik (transport turi bo‘yicha)"
          hint="Tanlanmasa: temir yo‘l transporti — «Temir yo‘l», qolganlari — «Avto transport» bo‘limiga tushadi."
        />
        <SubCard className="space-y-3">
          <YesNoRow question="Transport yuk bilanmi?" name="with-cargo" fieldKey="transport_with_cargo" />
          <YesNoRow question="Transport tovar sifatidami?" name="as-goods" fieldKey="transport_as_goods" />
          <YesNoRow
            question="Transport vazn va gabaritlari me’yorlarga mosmi?"
            name="gabarit"
            fieldKey="weight_gabarit_ok"
          />
        </SubCard>
      </div>
    </div>
  );
}
