import { useEffect, useMemo, useState } from "react";
import Select, { SingleValue } from "react-select";
import { api, unwrap } from "../../api/client";
import type { ProductVariantOption } from "../../types/models";

type Option = {
  value: number;
  label: string;
  row: ProductVariantOption;
};

type ProductVariantSelectProps = {
  label: string;
  value: number;
  companyId: number;
  onChange: (value: number, option?: ProductVariantOption) => void;
};

export function ProductVariantSelect({
  label,
  value,
  companyId,
  onChange,
}: ProductVariantSelectProps) {
  const [searchText, setSearchText] = useState("");
  const [rows, setRows] = useState<ProductVariantOption[]>([]);
  const [selectedOption, setSelectedOption] = useState<Option | null>(null);
  const [loading, setLoading] = useState(false);

  const options = useMemo<Option[]>(
    () =>
      rows.map((row) => ({
        value: row.id,
        label: `${row.productCode} / ${row.variantCode} - ${row.variantName || row.productName}`,
        row,
      })),
    [rows],
  );

  useEffect(() => {
    const keyword = searchText.trim();
    if (!companyId || keyword.length < 3) {
      setRows([]);
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(() => {
      setLoading(true);
      api
        .get("/Procurement/product-variants", {
          params: { companyId, q: keyword },
          signal: controller.signal,
        })
        .then((response) => setRows(unwrap<ProductVariantOption[]>(response)))
        .catch((error) => {
          if (error?.name !== "CanceledError") setRows([]);
        })
        .finally(() => setLoading(false));
    }, 300);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [companyId, searchText]);

  useEffect(() => {
    if (!value) {
      setSelectedOption(null);
      return;
    }

    const next = options.find((option) => option.value === value);
    if (next) setSelectedOption(next);
  }, [options, value]);

  return (
    <label className="field">
      <span>{label}</span>
      <Select<Option>
        className="react-select"
        classNamePrefix="react-select"
        options={options}
        value={selectedOption}
        onChange={(option: SingleValue<Option>) => {
          setSelectedOption(option ?? null);
          onChange(option?.value ?? 0, option?.row);
        }}
        onInputChange={(inputValue, meta) => {
          if (meta.action === "input-change") setSearchText(inputValue);
          return inputValue;
        }}
        noOptionsMessage={() =>
          searchText.trim().length < 3
            ? "Type at least 3 characters to search"
            : "No product variant found"
        }
        placeholder="Type 3 characters to search"
        isLoading={loading}
        isClearable
        isSearchable
        menuPortalTarget={document.body}
        menuPosition="fixed"
        styles={{
          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        }}
      />
    </label>
  );
}
