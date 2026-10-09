import { formatMoney } from "@/lib/money";
import type { OrderStatusKey } from "@/lib/constants";
import { whatsappUrl } from "@/lib/utils";

/**
 * The message the admin sends a customer from the dashboard. Written in Arabic
 * because that is what Egyptian customers read on WhatsApp, while the storefront
 * and the emails stay in English.
 *
 * It asks for the shipping fee only while that is actually true: the order is
 * still pending, a fee is owed, and a number is set to receive it. Once the order
 * is confirmed the message is a plain summary, so a customer who has already paid
 * is never asked again.
 */

export type WhatsappOrder = {
  orderNumber: string;
  customerName: string;
  phone: string;
  status: OrderStatusKey;
  shippingFee: number;
  total: number;
  items: { name: string; colorName: string | null; quantity: number; lineTotal: number }[];
};

export type WhatsappStore = {
  storeName: string;
  /** Wallet number that receives the shipping fee, from Settings. */
  paymentPhone: string | null;
};

/** Arabic reads money as "950 جنيه" rather than "EGP 950". */
function egp(minor: number) {
  return `${formatMoney(minor).replace(/^EGP\s*/, "")} جنيه`;
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name.trim();
}

const STATUS_LINE: Record<OrderStatusKey, string> = {
  PENDING: "",
  CONFIRMED: "أوردرك متأكد وبنجهزه دلوقتي.",
  SHIPPED: "أوردرك في الطريق إليك.",
  DELIVERED: "أوردرك اتسلم بالفعل.",
  CANCELLED: "أوردرك اتلغى.",
};

export function orderWhatsappMessage(order: WhatsappOrder, store: WhatsappStore): string {
  const awaitingFee = order.status === "PENDING" && order.shippingFee > 0 && !!store.paymentPhone;
  const cashOnDelivery = order.total - (awaitingFee ? order.shippingFee : 0);

  const items = order.items.map((i) => {
    const color = i.colorName ? ` (${i.colorName})` : "";
    const count = i.quantity > 1 ? ` عدد ${i.quantity}` : "";
    return `• ${i.name}${color}${count}: ${egp(i.lineTotal)}`;
  });

  const parts = [`أهلاً ${firstName(order.customerName)}`, `أوردرك رقم ${order.orderNumber} من ${store.storeName}:`, items.join("\n")];

  const totalLine =
    order.shippingFee > 0 ? `الإجمالي: ${egp(order.total)} شامل ${egp(order.shippingFee)} شحن` : `الإجمالي: ${egp(order.total)} والشحن مجاني`;
  parts.push(totalLine);

  if (awaitingFee) {
    parts.push(
      `عشان نأكد الأوردر، ابعت مصاريف الشحن ${egp(order.shippingFee)} على الرقم ${store.paymentPhone} عن طريق InstaPay أو Vodafone Cash، وابعتلنا صورة التحويل.`,
      `وباقي المبلغ ${egp(cashOnDelivery)} بيتدفع كاش عند الاستلام.`,
    );
  } else {
    const status = STATUS_LINE[order.status];
    if (status) parts.push(status);
    if (order.status === "PENDING") parts.push(`المبلغ ${egp(order.total)} بيتدفع كاش عند الاستلام.`);
  }

  parts.push(`شكراً لاختيارك ${store.storeName}`);
  return parts.join("\n\n");
}

/** wa.me link to the customer with the message already typed, or null without a usable number. */
export function orderWhatsappLink(order: WhatsappOrder, store: WhatsappStore): string | null {
  return whatsappUrl(order.phone, orderWhatsappMessage(order, store));
}
