import { describe, expect, it } from "vitest";
import { orderWhatsappLink, orderWhatsappMessage, type WhatsappOrder, type WhatsappStore } from "@/lib/whatsapp";

const store: WhatsappStore = { storeName: "JEXI Accessories", paymentPhone: "01012345678" };

const order: WhatsappOrder = {
  orderNumber: "JX261009-45499",
  customerName: "Ahmed Khaled Mahmoud",
  phone: "01098765432",
  status: "PENDING",
  shippingFee: 6000,
  total: 101000,
  items: [{ name: "Aurelia Pendant Necklace", colorName: "Gold", quantity: 1, lineTotal: 95000 }],
};

describe("orderWhatsappMessage", () => {
  const message = orderWhatsappMessage(order, store);

  it("greets the customer by first name only", () => {
    expect(message).toContain("أهلاً Ahmed");
    expect(message).not.toContain("Ahmed Khaled Mahmoud");
  });

  it("names the order and the store", () => {
    expect(message).toContain("JX261009-45499");
    expect(message).toContain("JEXI Accessories");
  });

  it("lists what was ordered, with the colour", () => {
    expect(message).toContain("Aurelia Pendant Necklace (Gold): 950 جنيه");
  });

  it("gives the quantity only when there is more than one", () => {
    expect(message).not.toContain("عدد 1");
    const two = orderWhatsappMessage({ ...order, items: [{ ...order.items[0], quantity: 2, lineTotal: 190000 }] }, store);
    expect(two).toContain("عدد 2: 1,900 جنيه");
  });

  it("shows the total and says how much of it is shipping", () => {
    expect(message).toContain("الإجمالي: 1,010 جنيه شامل 60 جنيه شحن");
  });

  it("asks for the shipping fee on the number from the dashboard", () => {
    expect(message).toContain("ابعت مصاريف الشحن 60 جنيه على الرقم 01012345678");
    expect(message).toContain("InstaPay أو Vodafone Cash");
    expect(message).toContain("صورة التحويل");
  });

  it("says what is left to pay in cash", () => {
    expect(message).toContain("950 جنيه بيتدفع كاش عند الاستلام");
  });

  it("writes money the Arabic way, not as EGP", () => {
    expect(message).not.toContain("EGP");
  });

  it("stops asking once the order is confirmed, so a paid customer is not chased", () => {
    const confirmed = orderWhatsappMessage({ ...order, status: "CONFIRMED" }, store);
    expect(confirmed).not.toContain("ابعت مصاريف الشحن");
    expect(confirmed).toContain("أوردرك متأكد");
  });

  it.each(["SHIPPED", "DELIVERED", "CANCELLED"] as const)("never asks for the fee on a %s order", (status) => {
    expect(orderWhatsappMessage({ ...order, status }, store)).not.toContain("ابعت مصاريف الشحن");
  });

  it("asks for nothing up front when shipping is free", () => {
    const free = orderWhatsappMessage({ ...order, shippingFee: 0, total: 95000 }, store);
    expect(free).toContain("الشحن مجاني");
    expect(free).not.toContain("ابعت مصاريف الشحن");
    expect(free).toContain("950 جنيه بيتدفع كاش عند الاستلام");
  });

  it("asks for nothing when no number is set to receive the money", () => {
    const noNumber = orderWhatsappMessage(order, { ...store, paymentPhone: null });
    expect(noNumber).not.toContain("ابعت مصاريف الشحن");
    expect(noNumber).toContain("1,010 جنيه بيتدفع كاش عند الاستلام");
  });

  it("lists every item in a bigger order", () => {
    const many = orderWhatsappMessage(
      {
        ...order,
        total: 251000,
        items: [
          { name: "Aurelia Pendant Necklace", colorName: "Gold", quantity: 1, lineTotal: 95000 },
          { name: "Twisted Band Ring", colorName: null, quantity: 3, lineTotal: 150000 },
        ],
      },
      store,
    );
    expect(many).toContain("Aurelia Pendant Necklace (Gold): 950 جنيه");
    expect(many).toContain("Twisted Band Ring عدد 3: 1,500 جنيه");
  });
});

describe("orderWhatsappLink", () => {
  it("opens the customer's own number with the message typed", () => {
    const link = orderWhatsappLink(order, store)!;
    expect(link.startsWith("https://wa.me/201098765432?text=")).toBe(true);
  });

  it("encodes the message so WhatsApp receives it whole", () => {
    const link = orderWhatsappLink(order, store)!;
    const text = decodeURIComponent(new URL(link).searchParams.get("text")!);
    expect(text).toBe(orderWhatsappMessage(order, store));
    expect(text).toContain("\n");
  });

  it("has nowhere to send a message without a customer number", () => {
    expect(orderWhatsappLink({ ...order, phone: "" }, store)).toBeNull();
  });
});
