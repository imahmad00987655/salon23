import { useEffect, useMemo, useState } from "react";
import { Search, Eye, X, FileText, ReceiptText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { getApiOrigin } from "@/lib/apiBase";
import { formatMoney } from "@/lib/currency";

const DELETED_RECORDS_API = `${getApiOrigin()}/deleted_records.php`;

type RecordTypeFilter = "all" | "invoice" | "expense";

type DeletedRecord = {
  id: string;
  recordType: "invoice" | "expense";
  originalId: string;
  title: string;
  customerName?: string;
  notes?: string;
  date: string;
  amount: number;
  paidAmount?: number;
  remainingBalance?: number;
  subtotal?: number;
  discount?: number;
  tax?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  invoiceNumber?: string;
  createdByName?: string;
  createdAt?: string;
  deletedByName?: string;
  deletedByRole?: string;
  deletedAt: string;
  items?: Array<{
    serviceName: string;
    employeeName?: string;
    quantity: number;
    price: number;
    assignedEmployees?: Array<{ id: string; name: string }>;
  }>;
};

const DeletedRecords = () => {
  const { user } = useAuth();
  const [records, setRecords] = useState<DeletedRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<RecordTypeFilter>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [deletedFrom, setDeletedFrom] = useState("");
  const [deletedTo, setDeletedTo] = useState("");
  const [selected, setSelected] = useState<DeletedRecord | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const loadRecords = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (search.trim()) params.set("search", search.trim());
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      if (deletedFrom) params.set("deletedFrom", deletedFrom);
      if (deletedTo) params.set("deletedTo", deletedTo);

      const res = await fetch(`${DELETED_RECORDS_API}?${params.toString()}`, {
        headers: {
          "X-User-Role": user?.role ?? "",
          "X-User-Id": user?.id ?? "",
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || "Failed to load deleted records");
      }
      const list = Array.isArray((data as { records?: DeletedRecord[] }).records)
        ? (data as { records: DeletedRecord[] }).records
        : [];
      setRecords(list);
      setPage(1);
    } catch (e) {
      setError((e as Error).message);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadRecords();
    }, 250);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, typeFilter, fromDate, toDate, deletedFrom, deletedTo, user?.role, user?.id]);

  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const paginated = records.slice((page - 1) * pageSize, page * pageSize);

  const totals = useMemo(() => {
    return records.reduce(
      (acc, row) => {
        acc.amount += Number(row.amount || 0);
        if (row.recordType === "invoice") acc.invoices += 1;
        else acc.expenses += 1;
        return acc;
      },
      { amount: 0, invoices: 0, expenses: 0 }
    );
  }, [records]);

  const itemEmployeeNames = (item: NonNullable<DeletedRecord["items"]>[number]) => {
    const assigned = item.assignedEmployees?.filter((a) => a?.name || a?.id) ?? [];
    if (assigned.length > 0) return assigned.map((a) => a.name || a.id).join(", ");
    return item.employeeName || "-";
  };

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setFromDate("");
    setToDate("");
    setDeletedFrom("");
    setDeletedTo("");
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Deleted Records (Dump)</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {loading ? "Loading..." : `${records.length} deleted records • View only`}
        </p>
        {error && <p className="text-xs text-destructive mt-1">{error}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Deleted Invoices</p>
          <p className="font-heading font-bold text-foreground">{totals.invoices}</p>
        </div>
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Deleted Expenses</p>
          <p className="font-heading font-bold text-foreground">{totals.expenses}</p>
        </div>
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Filtered Amount</p>
          <p className="font-heading font-bold text-foreground">{formatMoney(totals.amount)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-3 sm:p-4 bg-card border border-border rounded-lg">
        <div className="relative max-w-xl w-full">
          <label htmlFor="deleted-search" className="sr-only">
            Search deleted records
          </label>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            id="deleted-search"
            type="text"
            placeholder="Search invoice #, customer, expense title, notes, amount..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-background text-foreground text-sm rounded-md border border-border focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-wrap">
          <div className="space-y-1">
            <label htmlFor="deleted-type" className="text-sm text-muted-foreground">
              Type
            </label>
            <select
              id="deleted-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as RecordTypeFilter)}
              className="px-3 py-2 bg-background text-foreground rounded-md border border-border text-sm min-w-[140px]"
            >
              <option value="all">All</option>
              <option value="invoice">Invoices</option>
              <option value="expense">Expenses</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="deleted-from" className="text-sm text-muted-foreground">
              Record from
            </label>
            <input
              id="deleted-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-2 bg-background text-foreground rounded-md border border-border text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="deleted-to" className="text-sm text-muted-foreground">
              Record to
            </label>
            <input
              id="deleted-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-2 bg-background text-foreground rounded-md border border-border text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="deleted-on-from" className="text-sm text-muted-foreground">
              Deleted from
            </label>
            <input
              id="deleted-on-from"
              type="date"
              value={deletedFrom}
              onChange={(e) => setDeletedFrom(e.target.value)}
              className="px-3 py-2 bg-background text-foreground rounded-md border border-border text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="deleted-on-to" className="text-sm text-muted-foreground">
              Deleted to
            </label>
            <input
              id="deleted-on-to"
              type="date"
              value={deletedTo}
              onChange={(e) => setDeletedTo(e.target.value)}
              className="px-3 py-2 bg-background text-foreground rounded-md border border-border text-sm"
            />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-2 bg-secondary text-secondary-foreground rounded-md text-sm border border-border hover:bg-accent transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Type</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Record</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Date</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Details</th>
              <th className="text-right py-3 px-4 text-muted-foreground font-medium">Amount</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Deleted By</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Deleted At</th>
              <th className="text-center py-3 px-4 text-muted-foreground font-medium">View</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((row) => (
              <tr key={`${row.recordType}-${row.id}`} className="border-b border-border last:border-0 hover:bg-accent/50">
                <td className="py-3 px-4">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-xs font-medium capitalize",
                      row.recordType === "invoice" ? "bg-primary/10 text-primary" : "bg-accent text-accent-foreground"
                    )}
                  >
                    {row.recordType}
                  </span>
                </td>
                <td className="py-3 px-4 font-medium text-foreground">
                  {row.recordType === "invoice" ? row.invoiceNumber || row.title : row.title}
                </td>
                <td className="py-3 px-4 text-muted-foreground">{row.date || "—"}</td>
                <td className="py-3 px-4 text-muted-foreground">
                  {row.recordType === "invoice"
                    ? row.customerName || "—"
                    : row.notes || row.createdByName || "—"}
                </td>
                <td className="py-3 px-4 text-right font-medium text-foreground">{formatMoney(row.amount)}</td>
                <td className="py-3 px-4 text-muted-foreground">
                  {row.deletedByName || "—"}
                  {row.deletedByRole ? ` (${row.deletedByRole.replace("_", " ")})` : ""}
                </td>
                <td className="py-3 px-4 text-muted-foreground">{row.deletedAt || "—"}</td>
                <td className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => setSelected(row)}
                    className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title="View"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {records.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-muted-foreground">
                  No deleted records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {records.length > 0 && (
        <div className="flex items-center justify-between gap-3 text-xs sm:text-sm text-muted-foreground">
          <div>
            Showing{" "}
            <span className="font-medium text-foreground">
              {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, records.length)}
            </span>{" "}
            of <span className="font-medium text-foreground">{records.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-2 py-1 rounded border border-border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-accent transition-colors"
            >
              Prev
            </button>
            <span>
              Page <span className="font-medium text-foreground">{page}</span> of{" "}
              <span className="font-medium text-foreground">{totalPages}</span>
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-2 py-1 rounded border border-border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 bg-foreground/20 z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-card border border-border rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  {selected.recordType === "invoice" ? (
                    <FileText className="h-5 w-5 text-primary" />
                  ) : (
                    <ReceiptText className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-heading font-bold text-card-foreground">
                    {selected.recordType === "invoice" ? selected.invoiceNumber || selected.title : selected.title}
                  </h2>
                  <p className="text-xs text-muted-foreground capitalize">
                    Deleted {selected.recordType} • view only
                  </p>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Record date</p>
                  <p className="font-medium text-foreground">{selected.date || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Deleted at</p>
                  <p className="font-medium text-foreground">{selected.deletedAt || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Deleted by</p>
                  <p className="font-medium text-foreground">
                    {selected.deletedByName || "—"}
                    {selected.deletedByRole ? ` (${selected.deletedByRole.replace("_", " ")})` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Amount</p>
                  <p className="font-medium text-foreground">{formatMoney(selected.amount)}</p>
                </div>
              </div>

              {selected.recordType === "invoice" && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Customer</span>
                    <span className="font-medium text-foreground">{selected.customerName || "—"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Payment</span>
                    <span className="font-medium text-foreground capitalize">{selected.paymentMethod || "—"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Status</span>
                    <span className="font-medium text-foreground capitalize">{selected.paymentStatus || "—"}</span>
                  </div>
                  <div className="border border-border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-secondary/50">
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">Service</th>
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">Employee</th>
                          <th className="text-center py-2 px-3 text-muted-foreground font-medium">Qty</th>
                          <th className="text-right py-2 px-3 text-muted-foreground font-medium">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selected.items ?? []).map((item, idx) => (
                          <tr key={idx} className="border-t border-border">
                            <td className="py-2 px-3 text-foreground">{item.serviceName}</td>
                            <td className="py-2 px-3 text-muted-foreground">{itemEmployeeNames(item)}</td>
                            <td className="py-2 px-3 text-center text-foreground">{item.quantity}</td>
                            <td className="py-2 px-3 text-right text-foreground">
                              {formatMoney(item.price * item.quantity)}
                            </td>
                          </tr>
                        ))}
                        {(selected.items ?? []).length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-4 text-center text-muted-foreground">
                              No line items stored
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="text-foreground">{formatMoney(selected.subtotal ?? 0)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Discount</span>
                      <span className="text-foreground">{formatMoney(selected.discount ?? 0)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tax</span>
                      <span className="text-foreground">{formatMoney(selected.tax ?? 0)}</span>
                    </div>
                    <div className="flex justify-between font-heading font-bold pt-2 border-t border-border text-foreground">
                      <span>Total</span>
                      <span>{formatMoney(selected.amount)}</span>
                    </div>
                  </div>
                </>
              )}

              {selected.recordType === "expense" && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Payment</span>
                    <span className="font-medium text-foreground capitalize">{selected.paymentMethod || "cash"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Created by</span>
                    <span className="font-medium text-foreground">{selected.createdByName || "—"}</span>
                  </div>
                  <div className="text-sm">
                    <p className="text-muted-foreground mb-1">Notes</p>
                    <p className="text-foreground">{selected.notes || "—"}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeletedRecords;
