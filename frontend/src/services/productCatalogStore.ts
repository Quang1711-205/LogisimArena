import { MASTER_PRODUCTS_CATALOG, MasterProduct } from '../data/masterProductsCatalog';

const STORAGE_KEY = 'logisim_product_catalog_v1';

export function getCatalogProducts(): MasterProduct[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse error and fall back to default catalog
  }
  const initial = JSON.parse(JSON.stringify(MASTER_PRODUCTS_CATALOG)) as MasterProduct[];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

export function saveCatalogProducts(products: MasterProduct[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

export function createCatalogProduct(product: MasterProduct): MasterProduct[] {
  const list = getCatalogProducts();
  const exists = list.some((p) => p.skuCode.toUpperCase() === product.skuCode.toUpperCase());
  if (exists) {
    throw new Error(`Mã SKU "${product.skuCode}" đã tồn tại trong danh mục sản phẩm`);
  }
  const next = [product, ...list];
  saveCatalogProducts(next);
  return next;
}

export function updateCatalogProduct(originalSkuCode: string, updated: MasterProduct): MasterProduct[] {
  const list = getCatalogProducts();
  const next = list.map((p) => (p.skuCode === originalSkuCode ? updated : p));
  saveCatalogProducts(next);
  return next;
}

export function deleteCatalogProduct(skuCode: string): MasterProduct[] {
  const list = getCatalogProducts();
  const next = list.filter((p) => p.skuCode !== skuCode);
  saveCatalogProducts(next);
  return next;
}

export function resetCatalogProducts(): MasterProduct[] {
  const initial = JSON.parse(JSON.stringify(MASTER_PRODUCTS_CATALOG)) as MasterProduct[];
  saveCatalogProducts(initial);
  return initial;
}

