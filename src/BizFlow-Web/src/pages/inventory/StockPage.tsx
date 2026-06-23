import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { UserSession } from "../../types/models";

type StockPageProps = {
  session: UserSession;
};

export function StockPage({ session }: StockPageProps) {
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    api.get(`/Inventory/stock?companyId=${session.companyId ?? 0}`).then((response) => setRows(response.data.data));
  }, [session.companyId]);

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Warehouse</th>
            <th>Product</th>
            <th>Qty</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.warehouseCode} {row.warehouseName}</td>
              <td>{row.productCode} {row.productName}</td>
              <td>{row.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
