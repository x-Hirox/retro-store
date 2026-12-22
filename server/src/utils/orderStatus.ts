export const ORDER_STATUSES = [
  "PendingConfirmation",
  "Pending",
  "Processing",
  "Preparing",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL_KA: Record<OrderStatus, string> = {
  PendingConfirmation: "დასადასტურებელი",
  Pending: "მიღებულია",
  Processing: "მუშავდება",
  Preparing: "მზადდება",
  Shipped: "კურიერს გადაეცა",
  Delivered: "ჩაბარდა",
  Cancelled: "გაუქმდა",
};

/** COD / cash orders wait here until phone/message confirmation. */
export const COD_INITIAL_STATUS: OrderStatus = "PendingConfirmation";

/** Admin confirmation of a COD order may move it into these statuses. */
export const COD_CONFIRM_STATUSES: OrderStatus[] = ["Pending", "Processing"];

export function isCodConfirmStatus(value: string): value is OrderStatus {
  return (COD_CONFIRM_STATUSES as readonly string[]).includes(value);
}

export const CUSTOMER_CANCELABLE: OrderStatus[] = [
  "PendingConfirmation",
  "Pending",
  "Processing",
  "Preparing",
];

/** Paid orders and confirmed COD cannot be cancelled by the customer. */
export function canCustomerCancelOrder(order: {
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
}): boolean {
  if (order.paymentStatus === "paid") return false;
  if (order.paymentMethod === "cash") {
    return order.status === "PendingConfirmation";
  }
  return CUSTOMER_CANCELABLE.includes(order.status as OrderStatus);
}

/** Statuses that mean the order is confirmed and should hold stock. */
export const STOCK_HOLDING_STATUSES: OrderStatus[] = [
  "Pending",
  "Processing",
  "Preparing",
  "Shipped",
  "Delivered",
];

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}
