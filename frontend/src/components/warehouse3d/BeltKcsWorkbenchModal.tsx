import React, { useEffect, useState } from 'react';
import { X, Scissors, Check, AlertTriangle, MapPin, Crosshair, PackageCheck } from 'lucide-react';

export type BeltKcsPhase = 'CUT_WRAP' | 'OPEN_FLAPS' | 'CLOSE_FLAPS' | 'TAPE_AND_LABEL';
export type FlapDir = 'T' | 'B' | 'L' | 'R';

export interface OutboundStagingSlotOption {
  code: string;
  occupied: boolean;
  occupantOrderCode?: string;
  occupantZone?: string;
  occupantSku?: string;
  isNearDock: boolean;
  isRecommended?: boolean;
  recommendReason?: string;
}

export interface BeltKcsModalState {
  skuCode: string;
  skuName: string;
  orderCode: string;
  deliveryZone?: string;
  priority?: string;
  lotExpDays?: number;
  beltIdx: number;
  phase: BeltKcsPhase;
  wrapCut: boolean;
  openedFlaps: FlapDir[];
  closedFlaps: FlapDir[];
  tapeApplied: boolean;
  labelApplied: boolean;
  animatingAction?: 'CUT_WRAP' | 'APPLY_TAPE' | 'APPLY_LABEL' | null;
  selectedSlotCode?: string;
  recommendedSlotCode?: string;
  handoverVerified?: boolean;
  stagingSlots?: OutboundStagingSlotOption[];
  openedAtMs?: number;
  hiddenDefect?: {
    type: 'EMPTY_BOX' | 'WRONG_BARCODE' | 'DAMAGED_INNER' | string;
    wrongSkuCode?: string;
    reason: string;
  } | null;
}

interface BeltKcsWorkbenchModalProps {
  modal: BeltKcsModalState | null;
  onCutWrap: () => void;
  onOpenFlap: (dir: FlapDir) => void;
  onProceedToClose: () => void;
  onCloseFlap: (dir: FlapDir) => void;
  onApplyTape: () => void;
  onApplyLabel: () => void;
  onSelectSlot?: (slotCode: string) => void;
  onFocusStagingPad?: () => void;
  onToggleHandoverVerified?: () => void;
  onComplete: () => void;
  onReportDefect: () => void;
  onClose: () => void;
}

const OPEN_ORDER: FlapDir[] = ['T', 'B', 'L', 'R'];
const CLOSE_ORDER: FlapDir[] = ['L', 'R', 'T', 'B'];

const DIR_META: Record<FlapDir, { label: string; keyHint: string }> = {
  T: { label: 'Cánh trên', keyHint: 'W / ↑' },
  B: { label: 'Cánh dưới', keyHint: 'S / ↓' },
  L: { label: 'Cánh trái', keyHint: 'A / ←' },
  R: { label: 'Cánh phải', keyHint: 'D / →' },
};

export const BeltKcsWorkbenchModal: React.FC<BeltKcsWorkbenchModalProps> = ({
  modal,
  onCutWrap,
  onOpenFlap,
  onProceedToClose,
  onCloseFlap,
  onApplyTape,
  onApplyLabel,
  onSelectSlot,
  onFocusStagingPad,
  onToggleHandoverVerified,
  onComplete,
  onReportDefect,
  onClose,
}) => {
  const [wrongKeyHint, setWrongKeyHint] = useState<string>('');

  const expectedOpenDir: FlapDir | null =
    modal && modal.phase === 'OPEN_FLAPS'
      ? OPEN_ORDER[modal.openedFlaps.length] ?? null
      : null;

  const expectedCloseDir: FlapDir | null =
    modal && modal.phase === 'CLOSE_FLAPS'
      ? CLOSE_ORDER[modal.closedFlaps.length] ?? null
      : null;

  const handleDirectionInput = (dir: FlapDir) => {
    if (!modal) return;
    if (modal.phase === 'OPEN_FLAPS' && expectedOpenDir) {
      if (dir === expectedOpenDir) {
        setWrongKeyHint('');
        onOpenFlap(dir);
      } else {
        setWrongKeyHint(`Mở ${DIR_META[expectedOpenDir].label} (${DIR_META[expectedOpenDir].keyHint}) trước.`);
      }
    } else if (modal.phase === 'CLOSE_FLAPS' && expectedCloseDir) {
      if (dir === expectedCloseDir) {
        setWrongKeyHint('');
        onCloseFlap(dir);
      } else {
        setWrongKeyHint(`Đóng ${DIR_META[expectedCloseDir].label} (${DIR_META[expectedCloseDir].keyHint}) trước.`);
      }
    }
  };

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (modal.phase === 'OPEN_FLAPS' || modal.phase === 'CLOSE_FLAPS') {
        if (k === 'w' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleDirectionInput('T');
        } else if (k === 's' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleDirectionInput('B');
        } else if (k === 'a' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleDirectionInput('L');
        } else if (k === 'd' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleDirectionInput('R');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, expectedOpenDir, expectedCloseDir]);

  if (!modal) return null;

  const allOpened = modal.openedFlaps.length >= 4;
  const allClosed = modal.closedFlaps.length >= 4;
  const activeExpectedDir =
    modal.phase === 'OPEN_FLAPS'
      ? expectedOpenDir
      : modal.phase === 'CLOSE_FLAPS'
        ? expectedCloseDir
        : null;

  const readyToComplete =
    modal.phase === 'TAPE_AND_LABEL' && modal.tapeApplied && modal.labelApplied;
  const targetSlotLabel = modal.selectedSlotCode || modal.recommendedSlotCode || 'TK01';
  const selectedSlotMeta = (modal.stagingSlots || []).find((s) => s.code === targetSlotLabel);
  const freeSlotCount = (modal.stagingSlots || []).filter((s) => !s.occupied).length;

  const renderDirectionPad = () => {
    const btnCls = (dir: FlapDir) => {
      const done =
        modal.phase === 'OPEN_FLAPS'
          ? modal.openedFlaps.includes(dir)
          : modal.closedFlaps.includes(dir);
      const isNext = activeExpectedDir === dir;
      if (done) return 'bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold';
      if (isNext) return 'bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white font-semibold shadow-sm';
      return 'bg-white hover:bg-slate-50 border-slate-200 text-slate-500 font-medium';
    };

    return (
      <div className="grid grid-cols-3 gap-1.5 max-w-[220px] mx-auto pt-1">
        <div />
        <button
          type="button"
          onClick={() => handleDirectionInput('T')}
          className={`py-2 px-2 rounded-xl border text-[11px] transition cursor-pointer flex flex-col items-center ${btnCls('T')}`}
        >
          <span className="text-sm leading-none">↑</span>
          <span className="text-[10px]">W · Trên</span>
        </button>
        <div />

        <button
          type="button"
          onClick={() => handleDirectionInput('L')}
          className={`py-2 px-2 rounded-xl border text-[11px] transition cursor-pointer flex flex-col items-center ${btnCls('L')}`}
        >
          <span className="text-sm leading-none">←</span>
          <span className="text-[10px]">A · Trái</span>
        </button>
        <div className="rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[11px] font-mono font-semibold text-slate-600">
          {modal.phase === 'OPEN_FLAPS'
            ? `${modal.openedFlaps.length}/4`
            : `${modal.closedFlaps.length}/4`}
        </div>
        <button
          type="button"
          onClick={() => handleDirectionInput('R')}
          className={`py-2 px-2 rounded-xl border text-[11px] transition cursor-pointer flex flex-col items-center ${btnCls('R')}`}
        >
          <span className="text-sm leading-none">→</span>
          <span className="text-[10px]">D · Phải</span>
        </button>

        <div />
        <button
          type="button"
          onClick={() => handleDirectionInput('B')}
          className={`py-2 px-2 rounded-xl border text-[11px] transition cursor-pointer flex flex-col items-center ${btnCls('B')}`}
        >
          <span className="text-sm leading-none">↓</span>
          <span className="text-[10px]">S · Dưới</span>
        </button>
        <div />
      </div>
    );
  };

  return (
    <div className="absolute right-3 top-14 z-40 w-[calc(100vw-1.5rem)] sm:w-[348px] max-h-[calc(100%-4.5rem)] flex flex-col bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden text-xs">
      <div className="shrink-0 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 text-xs truncate">
            Kiểm tra & Đóng gói · Băng #{modal.beltIdx + 1}
          </div>
          <div className="text-[11px] text-slate-500 truncate mt-0.5">
            {modal.orderCode ? `#${modal.orderCode} · ` : ''}
            {modal.skuCode} — {modal.skuName}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0 flex items-center justify-center"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="shrink-0 px-3 py-1.5 bg-white border-b border-slate-100 grid grid-cols-4 gap-1 text-[10px] font-semibold text-center">
        {[
          { id: 'CUT_WRAP', label: '1. Cắt bọc' },
          { id: 'OPEN_FLAPS', label: '2. Mở nắp' },
          { id: 'CLOSE_FLAPS', label: '3. Đóng nắp' },
          { id: 'TAPE_AND_LABEL', label: '4. Dán & Xếp' },
        ].map((st, idx) => {
          const phases: BeltKcsPhase[] = ['CUT_WRAP', 'OPEN_FLAPS', 'CLOSE_FLAPS', 'TAPE_AND_LABEL'];
          const curIdx = phases.indexOf(modal.phase);
          const done = idx < curIdx || (idx === 3 && readyToComplete);
          const active = idx === curIdx && !done;
          return (
            <div
              key={st.id}
              className={`py-1 px-1 rounded-lg ${
                done
                  ? 'bg-emerald-50 text-emerald-700'
                  : active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-50 text-slate-400'
              }`}
            >
              {st.label}
            </div>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
        {modal.phase === 'CUT_WRAP' && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 text-[11px] text-slate-600">
              Cắt bỏ lớp màng bọc và băng keo ngoài trước khi mở nắp kiểm tra hàng.
            </div>
            <button
              type="button"
              disabled={modal.animatingAction === 'CUT_WRAP'}
              onClick={onCutWrap}
              className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-70 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {modal.animatingAction === 'CUT_WRAP' ? 'Đang cắt màng bọc...' : 'Cắt màng bọc ngoài'}
              </span>
            </button>
          </div>
        )}

        {modal.phase === 'OPEN_FLAPS' && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 text-[11px] text-slate-700">
              {!allOpened && expectedOpenDir ? (
                <>
                  Mở lần lượt 4 cánh nắp. Tiếp theo:{' '}
                  <strong className="text-indigo-700">
                    {DIR_META[expectedOpenDir].label} ({DIR_META[expectedOpenDir].keyHint})
                  </strong>
                </>
              ) : modal.hiddenDefect ? (
                <span className="text-rose-700 font-semibold">
                  Phát hiện bất thường bên trong thùng — cần tách ra khu cách ly.
                </span>
              ) : (
                <span className="text-emerald-700 font-semibold">
                  Đã mở đủ 4 cánh. Kiểm tra hàng rồi xác nhận bên dưới.
                </span>
              )}
            </div>

            {allOpened && modal.hiddenDefect && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                <div className="font-semibold text-xs flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {modal.hiddenDefect.type === 'EMPTY_BOX'
                      ? 'Thùng rỗng không có hàng'
                      : modal.hiddenDefect.type === 'WRONG_BARCODE'
                        ? 'Sai mã vạch sản phẩm'
                        : 'Hàng bên trong bị hư hại'}
                  </span>
                </div>
                <div className="text-[11px] text-rose-700">{modal.hiddenDefect.reason}</div>
              </div>
            )}

            {renderDirectionPad()}

            {wrongKeyHint && (
              <div className="p-1.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-medium text-center">
                {wrongKeyHint}
              </div>
            )}
          </div>
        )}

        {modal.phase === 'CLOSE_FLAPS' && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 text-[11px] text-slate-700">
              {!allClosed && expectedCloseDir ? (
                <>
                  Đóng lần lượt 4 cánh. Tiếp theo:{' '}
                  <strong className="text-indigo-700">
                    {DIR_META[expectedCloseDir].label} ({DIR_META[expectedCloseDir].keyHint})
                  </strong>
                </>
              ) : (
                <span className="text-emerald-700 font-semibold">Đã đóng kín 4 cánh thùng.</span>
              )}
            </div>

            {renderDirectionPad()}

            {wrongKeyHint && (
              <div className="p-1.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-medium text-center">
                {wrongKeyHint}
              </div>
            )}
          </div>
        )}

        {modal.phase === 'TAPE_AND_LABEL' && (
          <div className="space-y-2.5">
            {!readyToComplete ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={modal.tapeApplied || Boolean(modal.animatingAction)}
                  onClick={onApplyTape}
                  className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs transition cursor-pointer flex items-center justify-between disabled:opacity-65 ${
                    modal.tapeApplied
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <span>
                    {modal.animatingAction === 'APPLY_TAPE' ? 'Đang dán băng dính...' : '1. Dán băng dính niêm phong'}
                  </span>
                  <span className="text-[11px]">
                    {modal.tapeApplied ? 'Đã dán' : 'Thực hiện'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!modal.tapeApplied || modal.labelApplied || Boolean(modal.animatingAction)}
                  onClick={onApplyLabel}
                  className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs transition cursor-pointer flex items-center justify-between disabled:opacity-45 ${
                    modal.labelApplied
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  <span>
                    {modal.animatingAction === 'APPLY_LABEL' ? 'Đang dán tem vận đơn...' : '2. Dán tem vận đơn'}
                  </span>
                  <span className="text-[11px]">
                    {modal.labelApplied ? 'Đã dán' : 'Thực hiện'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold flex items-center justify-between">
                    <span>Băng dính</span>
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold flex items-center justify-between">
                    <span>Tem vận đơn</span>
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Chọn vị trí trên bãi xuất 3D</span>
                    </span>
                    {onFocusStagingPad && (
                      <button
                        type="button"
                        onClick={onFocusStagingPad}
                        className="px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>Xem bãi xuất</span>
                      </button>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-600">
                    Click trực tiếp vào 1 ô trống màu xanh trên <strong>Bãi tập kết xuất 3D</strong> ({freeSlotCount} ô trống).
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] text-slate-500">Vị trí đã chọn</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono font-semibold text-sm text-indigo-700">
                          {targetSlotLabel}
                        </span>
                        {selectedSlotMeta?.isNearDock && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                            Gần cửa xuất
                          </span>
                        )}
                      </div>
                    </div>

                    {modal.recommendedSlotCode && modal.recommendedSlotCode !== targetSlotLabel && (
                      <button
                        type="button"
                        onClick={() => onSelectSlot?.(modal.recommendedSlotCode!)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-[11px] cursor-pointer shrink-0"
                      >
                        Chọn gợi ý ({modal.recommendedSlotCode})
                      </button>
                    )}
                    {modal.recommendedSlotCode === targetSlotLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold shrink-0">
                        Vị trí tối ưu
                      </span>
                    )}
                  </div>

                  <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 cursor-pointer text-[11px] text-slate-700">
                    <input
                      type="checkbox"
                      checked={modal.handoverVerified !== false}
                      onChange={() => onToggleHandoverVerified?.()}
                      className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                    />
                    <span className="truncate font-medium">
                      Xác nhận bàn giao ô <strong>{targetSlotLabel}</strong> ({modal.deliveryZone || 'Khu A'})
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {modal.phase === 'OPEN_FLAPS' && allOpened && (
        <div className="shrink-0 px-3 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={onReportDefect}
            className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs cursor-pointer shrink-0"
          >
            Báo lỗi (Cách ly)
          </button>
          <button
            type="button"
            onClick={onProceedToClose}
            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer"
          >
            Hàng đạt → Đóng nắp
          </button>
        </div>
      )}

      {readyToComplete && (
        <div className="shrink-0 px-3 py-2.5 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onComplete}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <PackageCheck className="w-4 h-4" />
            <span>Hoàn tất & đưa ra ô {targetSlotLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
};
