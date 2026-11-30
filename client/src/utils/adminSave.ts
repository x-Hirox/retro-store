export type AdminSaveStatus = { kind: "ok" | "err"; text: string };

export function saveErrorMessage(err: unknown): string {
  const ax = err as {
    response?: { status?: number; data?: { message?: string } };
    message?: string;
    code?: string;
  };
  const status = ax.response?.status;
  if (status === 401 || status === 403) {
    return "შენახვა საჭიროებს ადმინ შესვლას. გაიარე ავტორიზაცია თავიდან (/admin).";
  }
  if (status === 429) {
    return "ძალიან ბევრი მცდელობაა. სცადე ცოტა ხანში.";
  }
  if (ax.code === "ECONNABORTED") {
    return "სერვერი დიდხანს არ პასუხობს. სცადე ხელახლა.";
  }
  if (!ax.response && ax.message === "Network Error") {
    return "ქსელი ვერ დაკავშირდა სერვერთან. შეამოწმე ინტერნეტი და სცადე ხელახლა.";
  }
  return ax.response?.data?.message || ax.message || "შენახვა ვერ მოხერხდა";
}
