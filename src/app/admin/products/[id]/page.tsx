import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings-cache";
import { getAdminProduct, listAdminCategories } from "@/lib/admin/products";
import { updateProductAction } from "@/app/actions/admin";
import ProductForm from "@/components/admin/ProductForm";
import ProductReviewActions from "@/components/admin/ProductReviewActions";
import { getImportGates } from "@/lib/admin/import-gates";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sửa sản phẩm",
  robots: { index: false, follow: false },
};

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();
  const [product, categories, settings] = await Promise.all([
    getAdminProduct(productId),
    listAdminCategories(),
    getSettings(),
  ]);
  if (!product) notFound();
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Sửa sản phẩm</h1>
      <p className="mt-2 text-sm text-slate-600">
        {product.name}
        {product.sku ? ` · SKU: ${product.sku}` : ""}
      </p>
      <div className="mt-6">
        {product.needsReview ? (
          <ProductReviewActions
            productId={product.id}
            productName={product.name}
            activationBlocked={getImportGates().activationBlocked}
          />
        ) : null}
        <ProductForm
          mode="edit"
          categories={categories}
          action={updateProductAction.bind(null, product.id)}
          onSuccess="list"
          originalSlug={product.slug}
          productId={product.id}
          siteName={settings.siteName}
          urlPath={`/${product.categorySlug}/${product.slug}`}
          initial={{
            name: product.name,
            slug: product.slug,
            sku: product.sku ?? "",
            categoryId: String(product.categoryId),
            price: String(product.price),
            salePrice: product.salePrice === null ? "" : String(product.salePrice),
            description: product.description,
            tags: product.tags.join(", "),
            sortOrder: String(product.sortOrder),
            isActive: product.isActive,
            inStock: product.inStock,
            isFastDelivery: product.isFastDelivery,
            isFeatured: product.isFeatured,
            images: product.images,
            seoTitle: product.seoTitle,
            seoDescription: product.seoDescription,
            source: {
              sourceName: product.sourceName,
              sourceExternalId: product.sourceExternalId,
              sourceUrl: product.sourceUrl,
              importBatchId: product.importBatchId,
              importedAt: product.importedAt
                ? product.importedAt.toISOString()
                : null,
            },
          }}
        />
      </div>
    </div>
  );
}
