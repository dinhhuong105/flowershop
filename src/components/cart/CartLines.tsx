"use client";

import { thumbUrl } from "@/lib/image-urls";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatVND } from "@/lib/format";
import { MAX_QTY } from "@/config/cart";
import { addToCart, clearUnavailable, removeItem, updateQuantity } from "@/app/actions/cart";
import { asFormAction } from "@/lib/form-action";
import type { CartLine } from "@/lib/cart";

// Một dòng giỏ hàng (mục 7 đặc tả Ngày 4 + Ngày 23 C1): ảnh, tên
// (liên kết tới trang chi tiết), nhãn danh mục, đơn giá (kèm giá gốc
// gạch ngang nếu giảm), ô số lượng −/số/+ (nhập số 1–20, bàn phím),
// thành tiền, nút xóa.
//
// - Đổi số lượng: MỘT form cho cả −/số/+: nút −/+ gửi delta (±1,
//   máy chủ tính từ số lượng hiện tại trong DB, không tin ô nhập);
//   gõ số rồi Enter/blur thì gửi số đã gõ. Hoạt động cả khi tắt JS
//   (form submit thường); khi có JS, onSubmit chặn lại để gọi RPC,
//   nút tạm vô hiệu trong lúc chờ, số trượt dọc 150 ms khi tổng cập
//   nhật (key={quantity} + animate-qty-slide).
// - Xóa dòng: với JS, dòng thu gọn (opacity + grid-template-rows)
//   250 ms rồi mới gọi RPC gỡ, sau đó toast "Đã xóa … · Hoàn tác"
//   (5 giây; Hoàn tác thêm lại đúng số lượng cũ); không JS thì form
//   submit thường, dòng gỡ ngay, không toast.
// - Dòng unavailable (isActive = false hoặc inStock = false): nhãn
//   "Sản phẩm hiện không còn bán", mờ đi, không tính vào tạm tính,
//   ẩn ô số lượng, chỉ cho xóa. Banner trên đầu giỏ + nút dọn toàn
//   bộ dòng không còn bán.
// - Giá đổi kể từ lúc thêm (priceAtAdd): cảnh báo từng dòng
//   "Giá đã đổi từ X thành Y" (giá mới luôn là giá hiện tại của SP).
function Line({ item }: { item: CartLine }) {
  const [pending, setPending] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailHref = `/${item.categorySlug}/${item.slug}`;
  const stepButton =
    "flex h-11 w-11 items-center justify-center border border-line bg-white text-lg text-ink transition-all duration-150 hover:border-green-800 hover:text-green-800 active:scale-[0.9] disabled:pointer-events-none disabled:opacity-40";

  // LƯU Ý: `new FormData(form)` KHÔNG chứa nút submit đã bấm (nó
  // không biết submitter) — nên delta của nút −/+ phải lấy từ
  // event.nativeEvent.submitter rồi set tay vào FormData. Gửi form
  // thường (không JS) thì trình duyệt tự kèm nút đã bấm nên máy chủ
  // vẫn nhận được delta.
  async function changeQty(form: HTMLFormElement, submitter: HTMLElement | null) {
    setPending(true);
    setError(null);
    const fd = new FormData(form);
    if (submitter instanceof HTMLButtonElement && submitter.name === "delta") {
      fd.set("delta", submitter.value);
    }
    const res = await updateQuantity(fd);
    setPending(false);
    if (!res.ok) setError(res.error);
  }

  async function onRemove(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || collapsing) return;
    // Lấy form NGAY (event.currentTarget thành null sau await — React
    // chỉ giữ currentTarget trong lúc dispatch sự kiện).
    const form = event.currentTarget;
    const qty = item.quantity;
    const name = item.name;
    const productId = item.productId;
    setCollapsing(true);
    setError(null);
    // Thu gọn 250 ms rồi mới gỡ (mục 7 đặc tả).
    await new Promise((resolve) => setTimeout(resolve, 250));
    const res = await removeItem(new FormData(form));
    if (!res.ok) {
      setCollapsing(false);
      setError(res.error);
      return;
    }
    // Toast Hoàn tác (Ngày 23 C1): thêm lại đúng số lượng cũ; nếu
    // SP đã hết bán trong lúc đó thì báo lỗi thay vì im lặng.
    window.dispatchEvent(
      new CustomEvent("shop:toast", {
        detail: {
          message: `Đã xóa ${name}`,
          actionLabel: "Hoàn tác",
          durationMs: 5000,
          onAction: () => {
            const fd = new FormData();
            fd.set("productId", String(productId));
            fd.set("quantity", String(qty));
            void addToCart(fd).then((r) => {
              if (!r.ok) {
                window.dispatchEvent(
                  new CustomEvent("shop:toast", {
                    detail: {
                      message: `Không thể hoàn tác: ${r.error}`,
                      tone: "error",
                      durationMs: 5000,
                    },
                  }),
                );
              }
            });
          },
        },
      }),
    );
  }

  return (
    <li data-testid="cart-line" className={item.unavailable ? "opacity-60" : undefined}>
      <div
        className={`grid transition-all duration-250 ease-out ${
          collapsing ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-wrap gap-4 border-b border-line py-4">
            <Link
              href={detailHref}
              className="block h-[120px] w-24 shrink-0 overflow-hidden rounded-[3px] border border-line bg-cream-100"
            >
              <Image
                src={thumbUrl(item.image)}
                alt={item.name}
                width={96}
                height={120}
                sizes="96px"
                decoding="async"
                loading="lazy"
                unoptimized
                className="h-full w-full object-cover"
              />
            </Link>

            <div className="min-w-0 flex-1">
              <span className="block text-xs font-bold uppercase tracking-[0.08em] text-gold-text">
                {item.categoryName}
              </span>
              <h2 className="mt-1 text-base font-bold leading-snug text-ink">
                <Link href={detailHref} className="hover:text-green-800 hover:underline">
                  {item.name}
                </Link>
              </h2>
              <p className="mt-1 flex flex-wrap items-baseline gap-2 text-sm">
                <span className="font-bold text-ink">{formatVND(item.price)}</span>
                {item.originalPrice !== null ? (
                  <span className="text-muted line-through">{formatVND(item.originalPrice)}</span>
                ) : null}
              </p>
              {item.priceChanged && item.previousPrice !== null ? (
                <p role="status" data-testid="cart-line-price-changed" className="mt-2 text-sm font-semibold text-gold-text">
                  Giá đã đổi từ {formatVND(item.previousPrice)} thành {formatVND(item.price)}
                </p>
              ) : null}
              {item.unavailable ? (
                <p className="mt-2 text-sm font-semibold text-danger">
                  Sản phẩm hiện không còn bán
                </p>
              ) : null}
              {item.sku ? <p className="mt-1 text-xs text-muted">SKU: {item.sku}</p> : null}
            </div>

            <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:flex-col sm:items-end sm:justify-center">
              {item.unavailable ? (
                <span className="text-sm font-bold text-ink">—</span>
              ) : (
                <>
                  <form
                    action={asFormAction(updateQuantity)}
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!pending) {
                        void changeQty(
                          event.currentTarget,
                          (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null,
                        );
                      }
                    }}
                    className="flex items-stretch"
                  >
                    <input type="hidden" name="itemId" value={item.itemId} />
                    <button
                      type="submit"
                      name="delta"
                      value="-1"
                      disabled={pending || item.quantity <= 1}
                      aria-label={`Giảm số lượng ${item.name}`}
                      className={`${stepButton} rounded-l-[3px]`}
                    >
                      −
                    </button>
                    <input
                      key={`${item.itemId}-${item.quantity}`}
                      type="number"
                      name="quantity"
                      min={1}
                      max={MAX_QTY}
                      step={1}
                      inputMode="numeric"
                      defaultValue={item.quantity}
                      disabled={pending}
                      aria-label={`Số lượng ${item.name}`}
                      data-testid="cart-line-qty-input"
                      // Gõ số rồi rời ô thì gửi ngay (chỉ khi giá trị
                      // đổi); Enter thì form submit thường. Không có
                      // JS thì Enter vẫn gửi form. Rời ô để bấm −/+
                      // trong cùng form thì nút sẽ tự gửi — không gửi
                      // trùng (hai lần gửi đua nhau sẽ làm số hiển thị
                      // sai lệch dù DB đã đúng).
                      onBlur={(e) => {
                        const form = e.currentTarget.form;
                        if (
                          e.relatedTarget instanceof HTMLElement &&
                          form?.contains(e.relatedTarget)
                        ) {
                          return;
                        }
                        const v = Number(e.currentTarget.value);
                        if (form && Number.isInteger(v) && v !== item.quantity) {
                          form.requestSubmit();
                        }
                      }}
                      className="h-11 w-14 border-y border-line bg-white text-center text-base font-semibold text-ink [appearance:textfield] focus:border-green-800 focus:outline-none disabled:opacity-40 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      type="submit"
                      name="delta"
                      value="1"
                      disabled={pending || item.quantity >= MAX_QTY}
                      aria-label={`Tăng số lượng ${item.name}`}
                      className={`${stepButton} rounded-r-[3px]`}
                    >
                      +
                    </button>
                  </form>
                  <p className="text-base font-bold text-ink">{formatVND(item.lineTotal)}</p>
                </>
              )}
              <form action={asFormAction(removeItem)} onSubmit={onRemove}>
                <input type="hidden" name="itemId" value={item.itemId} />
                <button
                  type="submit"
                  disabled={pending || collapsing}
                  aria-label={`Xóa ${item.name} khỏi giỏ`}
                  className="flex min-h-11 items-center justify-center rounded-[3px] px-3 text-sm font-semibold text-danger transition-colors duration-150 hover:bg-danger/5 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                >
                  Xóa
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
      {error ? (
        <p role="alert" className="py-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </li>
  );
}

export default function CartLines({ items }: { items: CartLine[] }) {
  const unavailableCount = items.filter((i) => i.unavailable).length;
  const [clearPending, setClearPending] = useState(false);

  async function onClear(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (clearPending) return;
    setClearPending(true);
    const res = await clearUnavailable();
    setClearPending(false);
    if (!res.ok) {
      // Lỗi không có chỗ hiển thị riêng sau khi banner biến mất — dùng
      // toast chung (giống luồng xóa dòng) để người dùng thấy được.
      window.dispatchEvent(
        new CustomEvent("shop:toast", {
          detail: { message: res.error, tone: "error", durationMs: 5000 },
        }),
      );
      return;
    }
    // Xác nhận PHẢI qua toast chung (shop:toast, Toast ở layout):
    // không được giữ trong state cục bộ của CartLines — sau khi dọn,
    // revalidatePath làm giỏ rỗng thì trang giỏ render <CartEmpty>
    // thay cho <CartLines>, component unmount nên mọi state cục bộ
    // (kể cả thông báo đặt trong/ngoài banner) đều mất theo.
    window.dispatchEvent(
      new CustomEvent("shop:toast", {
        detail: {
          message: `Đã dọn ${res.removed} sản phẩm không còn bán khỏi giỏ.`,
          durationMs: 5000,
        },
      }),
    );
  }

  return (
    <>
      {unavailableCount > 0 ? (
        <div
          role="alert"
          data-testid="cart-unavailable-banner"
          className="mb-4 rounded-[3px] border border-gold-300 bg-white p-4"
        >
          <p className="text-sm font-semibold text-ink">
            Có {unavailableCount} sản phẩm trong giỏ hiện không còn bán — các sản phẩm này không
            được tính vào tạm tính và không thể đặt hàng.
          </p>
          <form action={asFormAction(clearUnavailable)} onSubmit={onClear} className="mt-3">
            <button
              type="submit"
              disabled={clearPending}
              className="flex min-h-11 items-center justify-center rounded-[3px] bg-gold-300 px-4 text-sm font-bold uppercase tracking-wide text-green-900 transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
            >
              Dọn các sản phẩm không còn bán
            </button>
          </form>
        </div>
      ) : null}
      <ul aria-label="Các sản phẩm trong giỏ" className="border-t border-line">
        {items.map((item) => (
          <Line key={item.itemId} item={item} />
        ))}
      </ul>
    </>
  );
}
