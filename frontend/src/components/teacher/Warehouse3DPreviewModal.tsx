import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Warehouse3DCanvas } from '../warehouse3d/Warehouse3DCanvas';
import { PreviewModalHeader } from './preview/PreviewModalHeader';
import { PreviewToolbar, PreviewCameraPreset } from './preview/PreviewToolbar';
import { PreviewLiveOverlays } from './preview/PreviewLiveOverlays';

interface Warehouse3DPreviewModalProps {
  open: boolean;
  onClose: () => void;
  warehouseRows: number;
  warehouseCols: number;
  warehouseTiers: number;
  conveyorCount?: number;
  inboundCapacity?: number;
  outboundCapacity?: number;
  returnsCapacity?: number;
  pickingAmrsCount?: number;
  stagingAmrsCount?: number;
  amrSpeedMps?: number;
  inspectorsCount?: number;
  dockWorkersCount?: number;
  pickersCount?: number;
  packersCount?: number;
  pickingRatePerMin?: number;
}

export const Warehouse3DPreviewModal: React.FC<Warehouse3DPreviewModalProps> = ({
  open,
  onClose,
  warehouseRows,
  warehouseCols,
  warehouseTiers,
  conveyorCount = 2,
  inboundCapacity,
  outboundCapacity,
  returnsCapacity,
  pickingAmrsCount = 2,
  stagingAmrsCount = 2,
  amrSpeedMps = 1.5,
  inspectorsCount = 2,
  dockWorkersCount = 4,
  pickersCount = 2,
  packersCount = 2,
  pickingRatePerMin = 3,
}) => {
  const [previewCameraPreset, setPreviewCameraPreset] = useState<PreviewCameraPreset>('all');
  const [previewCameraResetKey, setPreviewCameraResetKey] = useState(0);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [liveStats, setLiveStats] = useState({
    orderLeft: 0,
    inspected: 0,
    handoverCount: 0,
    stagedCount: 0,
    shippedCount: 0,
    truckStatus: 'Chưa tới',
  });

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <PreviewModalHeader
            warehouseRows={warehouseRows}
            warehouseCols={warehouseCols}
            warehouseTiers={warehouseTiers}
            conveyorCount={conveyorCount}
            pickingAmrsCount={pickingAmrsCount}
            stagingAmrsCount={stagingAmrsCount}
            amrSpeedMps={amrSpeedMps}
            inspectorsCount={inspectorsCount}
            dockWorkersCount={dockWorkersCount}
            pickersCount={pickersCount}
            packersCount={packersCount}
          />
          <PreviewToolbar
            simSpeed={simSpeed}
            onChangeSpeed={setSimSpeed}
            cameraPreset={previewCameraPreset}
            onSelectCameraPreset={(preset) => {
              setPreviewCameraPreset(preset);
              setPreviewCameraResetKey((k) => k + 1);
            }}
            onResetCamera={() => setPreviewCameraResetKey((k) => k + 1)}
            onClose={onClose}
          />
        </div>

        <div className="relative flex-1 min-h-0 bg-slate-200">
          <Warehouse3DCanvas
            speed={simSpeed}
            inboundCapacity={inboundCapacity}
            outboundCapacity={outboundCapacity}
            returnsCapacity={returnsCapacity}
            activeTab={0}
            manualPickMode={false}
            manualInboundMode={false}
            selectedManualSlots={[]}
            selectedManualRacks={[]}
            onSelectCargo={() => {}}
            onSelectRack={() => {}}
            onToggleManualSlot={() => {}}
            onToggleManualRack={() => {}}
            onUpdateStats={(stats) => {
              setLiveStats({
                orderLeft: stats.orderLeft,
                inspected: stats.inspected,
                handoverCount: stats.handoverCount,
                stagedCount: stats.stagedCount,
                shippedCount: stats.shippedCount,
                truckStatus: stats.truckStatus,
              });
            }}
            cameraPreset={previewCameraPreset}
            cameraResetKey={previewCameraResetKey}
            warehouseRows={warehouseRows}
            warehouseCols={warehouseCols}
            warehouseTiers={warehouseTiers}
            conveyorCount={conveyorCount}
            pickingAmrsCount={pickingAmrsCount}
            stagingAmrsCount={stagingAmrsCount}
            amrSpeedMps={amrSpeedMps}
            inspectorsCount={inspectorsCount}
            dockWorkersCount={dockWorkersCount}
            pickersCount={pickersCount}
            packersCount={packersCount}
            pickingRatePerMin={pickingRatePerMin}
          />
          <PreviewLiveOverlays
            inspected={liveStats.inspected}
            handoverCount={liveStats.handoverCount}
            stagedCount={liveStats.stagedCount}
            outboundCapacity={outboundCapacity ?? 36}
            shippedCount={liveStats.shippedCount}
            truckStatus={liveStats.truckStatus}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};
