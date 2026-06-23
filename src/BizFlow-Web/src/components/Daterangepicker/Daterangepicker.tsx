import { useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

/**
 * DateRangePicker — built on react-datepicker's selectsRange mode.
 * One input, opens a popup calendar, click start date then end date.
 *
 * Install:
 *   npm install react-datepicker
 *   (react-datepicker ships its own TS types, no @types package needed)
 *
 * Usage (replaces the two-input markup):
 *
 *   <DateRangePicker
 *     label={tt("Date range")}
 *     dateFrom={dateFrom}
 *     dateTo={dateTo}
 *     onChange={(from, to) => {
 *       setDateFrom(from);
 *       setDateTo(to);
 *     }}
 *   />
 */

type DateRangePickerProps = {
  dateFrom: string; // "YYYY-MM-DD" or ""
  dateTo: string; // "YYYY-MM-DD" or ""
  onChange: (dateFrom: string, dateTo: string) => void;
  label?: string;
  placeholder?: string;
};

function parseISODate(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toISODate(date: Date | null): string {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function DateRangePicker({
  dateFrom,
  dateTo,
  onChange,
  label,
  placeholder = "Select date range",
}: DateRangePickerProps) {
  const startDate = parseISODate(dateFrom);
  const endDate = parseISODate(dateTo);
  const [isOpen, setIsOpen] = useState(false);

  const selectedText =
    dateFrom && dateTo
      ? `${dateFrom.split("-").reverse().join("/")} - ${dateTo.split("-").reverse().join("/")}`
      : "";

  return (
    <label className="pr-date-range">
      {label}
      <DatePicker
        open={isOpen}
        onInputClick={() => setIsOpen(true)}
        onClickOutside={() => setIsOpen(false)}
        selectsRange
        wrapperClassName="pr-date-range-picker"
        calendarClassName="pr-date-range-calendar"
        popperClassName="pr-date-range-popper"
        popperPlacement="bottom-start"
        popperProps={{ strategy: "fixed" }}
        className="input pr-date-range-input"
        startDate={startDate}
        endDate={endDate}
        onChange={(dates) => {
          const [start, end] = dates as [Date | null, Date | null];
          onChange(toISODate(start), toISODate(end));
          if (start && end) {
            // react-datepicker keeps the calendar open internally during
            // range selection even if you call setOpen(false) right away —
            // the delay lets our close win after its own logic runs.
            setTimeout(() => setIsOpen(false), 0);
          }
        }}
        monthsShown={2}
        dateFormat="dd/MM/yyyy"
        placeholderText={placeholder}
        value={selectedText}
      />
    </label>
  );
}
