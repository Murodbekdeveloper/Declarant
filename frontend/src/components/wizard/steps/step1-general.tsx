"use client";

import { SelectField } from "@/components/wizard/fields";
import { TRANSPORT_TYPES, CUSTOMS_POSTS, COUNTRIES } from "@/lib/nav";

export function Step1General() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <SelectField
          label="Transport turi"
          options={TRANSPORT_TYPES}
          fieldKey="transport_type"
        />
        {/* Jo'natuvchi bojxona posti — doimiy "Do'stlik" (03002) */}
        <SelectField
          label="Jo‘natuvchi bojxona posti"
          options={CUSTOMS_POSTS}
          defaultValue="03002"
        />
        <SelectField
          label="Yuk tashish boshlangan mamlakat"
          options={COUNTRIES}
          fieldKey="start_country"
        />
        <SelectField
          label="Yuk tashish tugallanadigan mamlakat"
          options={COUNTRIES}
          fieldKey="end_country"
        />
      </div>
    </div>
  );
}
