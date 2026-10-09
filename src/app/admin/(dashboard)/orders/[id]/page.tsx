import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DeleteOrderButton } from "@/components/admin/delete-order-button";
import { OrderStatusForm } from "@/components/admin/order-status-form";
import { OrderStatusBadge, Panel } from "@/components/admin/ui";
import { OrderAddress, OrderItems, OrderSummaryTotals } from "@/components/order-details";
import { OrderTimeline } from "@/components/order-timeline";
import { Alert } from "@/components/ui/field";
import { reservesStock } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { orderWhatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "@/components/social-icons";
import { buttonClasses } from "@/components/ui/button";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const order = await db.order.findUnique({ where: { id: (await params).id }, select: { orderNumber: true } });
  return { title: order ? `Order ${order.orderNumber}` : "Order" };
}

export default async function AdminOrderPage({ params }: Props) {
  const order = await db.order.findUnique({
    where: { id: (await params).id },
    include: { items: true, history: { orderBy: { createdAt: "asc" } } },
  });
  if (!order) notFound();

  const [previousOrders, settings] = await Promise.all([
    db.order.count({ where: { email: order.email, id: { not: order.id } } }),
    getSettings(),
  ]);
  const whatsapp = orderWhatsappLink(order, { storeName: settings.storeName, paymentPhone: settings.paymentPhone });

  return (
    <>
      <Link href="/admin/orders" className="mb-4 inline-flex items-center gap-1.5 text-xs tracking-[0.14em] text-muted uppercase hover:text-gold">
        <ArrowLeft className="size-3.5" /> Orders
      </Link>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl font-medium tabular-nums md:text-3xl">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">Placed {formatDate(order.createdAt, true)}</p>
        </div>
        <div className="flex items-center gap-3">
          <OrderStatusBadge status={order.status} />
          <DeleteOrderButton orderId={order.id} orderNumber={order.orderNumber} open={reservesStock(order.status)} redirectToList />
        </div>
      </div>

      {order.status === "PENDING" && (
        <Alert tone="warning" className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {order.shippingFee > 0
                ? `Waiting for ${formatMoney(order.shippingFee)} shipping from the customer. Confirm the order once the transfer arrives, and they get their confirmation email.`
                : "Shipping is free on this order, so confirm it whenever you're ready. The customer gets their confirmation email then."}
            </span>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "sm", "shrink-0 whitespace-nowrap")}>
                <WhatsAppIcon className="size-4" /> Ask on WhatsApp
              </a>
            )}
          </div>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel title="Items">
            <OrderItems items={order.items} />
            <div className="mt-4 border-t border-border pt-4">
              <OrderSummaryTotals order={order} />
            </div>
          </Panel>
          <Panel title="Timeline">
            <OrderTimeline status={order.status} history={order.history} />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Update status">
            <OrderStatusForm orderId={order.id} current={order.status} />
          </Panel>
          <Panel title="Customer">
            <OrderAddress order={order} />
            <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4 text-xs tracking-[0.12em] uppercase">
              <a href={`tel:${order.phone}`} className="text-gold hover:underline">
                Call
              </a>
              <a href={whatsapp ?? "#"} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
                WhatsApp
              </a>
              <a href={`mailto:${order.email}`} className="text-gold hover:underline">
                Email
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">
              {previousOrders} other {previousOrders === 1 ? "order" : "orders"} with this email
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
