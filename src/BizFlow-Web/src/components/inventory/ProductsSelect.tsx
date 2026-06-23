import { useEffect, useMemo, useState } from "react";
import Select, { SingleValue } from "react-select";
import { api, unwrap } from "../../api/client";
import type { Product } from "../../types/models";

type ProductOption = {
  value: number;
  label: string;
};

type ProductsSelectProps = {
  label: string;
  value: number;
  companyId: number;
  onChange: (value: number) => void;
};

export function ProductsSelect({
  label,
  value,
  companyId,
  onChange,
}: ProductsSelectProps) {
  const [searchText, setSearchText] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedOption, setSelectedOption] = useState<ProductOption | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  const options: ProductOption[] = useMemo(
    () =>
      products.map((product) => ({
        value: product.id,
        label: `${product.code} - ${product.name}`,
      })),
    [products],
  );

  useEffect(() => {
    const keyword = searchText.trim();
    if (!companyId || keyword.length < 3) {
      setProducts([]);
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(() => {
      setLoading(true);
      api
        .get("/Inventory/products", {
          params: {
            companyId,
            q: keyword,
            page: 1,
            pageSize: "10",
            active: "Y",
          },
          signal: controller.signal,
        })
        .then((response) => setProducts(unwrap<Product[]>(response)))
        .catch((error) => {
          if (error?.name !== "CanceledError") {
            setProducts([]);
          }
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

    const nextSelected = options.find((option) => option.value === value);
    if (nextSelected) {
      setSelectedOption(nextSelected);
    }
  }, [options, value]);

  return (
    <label className="field">
      <span>{label}</span>

      <Select<ProductOption>
        className="react-select"
        classNamePrefix="react-select"
        options={options}
        value={selectedOption}
        onChange={(option: SingleValue<ProductOption>) => {
          setSelectedOption(option ?? null);
          onChange(option?.value ?? 0);
        }}
        onInputChange={(inputValue, meta) => {
          if (meta.action === "input-change") {
            setSearchText(inputValue);
          }
          return inputValue;
        }}
        noOptionsMessage={() =>
          searchText.trim().length < 3
            ? "Type at least 3 characters to search"
            : "No product found"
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
