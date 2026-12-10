import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, Check, X } from 'lucide-react';
import { MasterProduct } from '../../data/masterProductsCatalog';
import { ProductCategoryRule } from '../../services/categoryStore';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';

interface Props {
  open: boolean;
  onClose: () => void;
  catalog: MasterProduct[];
  categories: ProductCategoryRule[];
  selectedCodes: Set<string>;
  onToggleProduct: (product: MasterProduct) => void;
}

export const ProductPickerModal: React.FC<Props> = ({
  open,
  onClose,
  catalog,
  categories,
  selectedCodes,
  onToggleProduct,
}) => {
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState<string>('ALL');

  const categoryOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: 'ALL', label: `Tất cả danh mục (${catalog.length})` },
      ...categories.map((cat) => ({ value: cat.code, label: cat.name })),
    ],
    [catalog.length, categories],
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((p) => {
      const matchesInd = industryFilter === 'ALL' || p.industry === industryFilter;
      const matchesSearch =
        !q || p.skuCode.toLowerCase().includes(q) || p.skuName.toLowerCase().includes(q);
      return matchesInd && matchesSearch;
    });
  }, [catalog, industryFilter, search]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h3 className="ui-section-title text-slate-900 truncate">Chọn sản phẩm</h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600 tabular-nums shrink-0">
              {selectedCodes.size}/{catalog.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm mã SKU hoặc tên sản phẩm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-3.5 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition"
            />
          </div>
          <div className="sm:col-span-5">
            <CustomSelect
              value={industryFilter}
              options={categoryOptions}
              placeholder="Chọn danh mục"
              onChange={(val) => setIndustryFilter(val)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filteredCatalog.map((product) => {
            const checked = selectedCodes.has(product.skuCode);
            const cost = product.costPrice ?? Math.round((product.unitPrice || 100000) * 0.75);
            const days = product.shelfLifeDays ?? product.expirationDays ?? 365;
            return (
              <button
                key={product.skuCode}
                type="button"
                onClick={() => onToggleProduct(product)}
                className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 cursor-pointer ${
                  checked
                    ? 'bg-emerald-50/70 border-emerald-400'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 transition ${
                    checked
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-white'
                  }`}
                >
                  {checked && <Check className="w-3 h-3" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-emerald-700">
                      {product.skuCode}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                      {product.industryName}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-800 mt-0.5 truncate">
                    {product.skuName}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 mt-1 tabular-nums">
                    <span>Vốn {cost.toLocaleString('vi-VN')}₫</span>
                    <span>Bán {(product.unitPrice || 0).toLocaleString('vi-VN')}₫</span>
                    <span>HSD {days} ngày</span>
                  </div>
                </div>
              </button>
            );
          })}
          {filteredCatalog.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm text-slate-400">
              Không tìm thấy sản phẩm phù hợp
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600">
            Đã chọn <strong className="font-semibold text-emerald-700">{selectedCodes.size}</strong> sản phẩm
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

