/*import type { Warehouse } from "../../types/models";
import Select, { SingleValue } from "react-select";
type WarehouseSelectProps = {
  label: string;
  value: number;
  warehouses: Warehouse[];
  onChange: (value: number) => void;
};

export function WarehouseSelect({
  label,
  value,
  warehouses,
  onChange,
}: WarehouseSelectProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <select
        className="react-select"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        <option value={0}>Select</option>
        {warehouses.map((warehouse) => (
          <option key={warehouse.id} value={warehouse.id}>
            {warehouse.code} - {warehouse.name}
          </option>
        ))}
      </select>
    </label>
  );
}*/

import Select, { SingleValue } from "react-select";
import type { Warehouse } from "../../types/models";

type WarehouseOption = {
  value: number;
  label: string;
};

type WarehouseSelectProps = {
  label: string;
  value: number;
  warehouses: Warehouse[];
  onChange: (value: number) => void;
};

export function WarehouseSelect({
  label,
  value,
  warehouses,
  onChange,
}: WarehouseSelectProps) {
  const options: WarehouseOption[] = warehouses.map((warehouse) => ({
    value: warehouse.id,
    label: `${warehouse.code} - ${warehouse.name}`,
  }));

  const selected = options.find((x) => x.value === value) ?? null;

  return (
    <label className="field">
      <span>{label}</span>

      <Select<WarehouseOption>
        className="react-select"
        classNamePrefix="react-select"
        options={options}
        value={selected}
        onChange={(option: SingleValue<WarehouseOption>) => {
          onChange(option?.value ?? 0);
        }}
        placeholder="Select"
        isClearable
        isSearchable
      />
    </label>
  );
}
