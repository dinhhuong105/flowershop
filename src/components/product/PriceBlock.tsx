import { formatVND } from "@/lib/format";

// Khối giá trang chi tiết (mục 5.2 đặc tả Ngày 4 + Ngày 22 C2):
// giá hiện tại lớn, giá gốc gạch ngang + nhãn "-X%" + "Tiết kiệm X"
// khi có khuyến mãi thật (tính từ dữ liệu).
export default function PriceBlock({
  current,
  original,
  discountPercent = null,
}: {
  current: number;
  original: number | null;
  discountPercent?: number | null;
}) {
  return (
    <div>
      <p data-testid="pdp-price" className="text-3xl font-bold text-ink">
        {formatVND(current)}
        {discountPercent !== null ? (
          <span
            data-testid="pdp-discount"
            className="ml-3 inline-block rounded-[2px] bg-danger px-2 py-1 align-middle text-sm font-bold text-white"
          >
            -{discountPercent}%
          </span>
        ) : null}
      </p>
      {original !== null ? (
        <p className="mt-1 flex flex-wrap items-baseline gap-3">
          <span
            data-testid="pdp-original-price"
            className="text-lg text-muted line-through"
          >
            {formatVND(original)}
          </span>
          <span data-testid="pdp-saving" className="text-base font-semibold text-danger">
            Tiết kiệm {formatVND(original - current)}
          </span>
        </p>
      ) : null}
    </div>
  );
}
