import React from 'react';
import { VehicleConfig, WorkforceConfig } from '../../types/simulation';
import { RoomVehiclesSection } from './RoomVehiclesSection';

interface Props {
  workforce: WorkforceConfig;
  setWorkforce: React.Dispatch<React.SetStateAction<WorkforceConfig>>;
  vehicles: VehicleConfig[];
  setVehicles: (vehicles: VehicleConfig[]) => void;
  allowOutsource3PL: boolean;
  setAllowOutsource3PL: (allow: boolean) => void;
}

const INPUT_CLASS =
  'w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 text-sm font-normal text-slate-800 tabular-nums transition focus:outline-none';

export const RoomWorkforceStep: React.FC<Props> = ({
  workforce,
  setWorkforce,
  vehicles,
  setVehicles,
  allowOutsource3PL,
  setAllowOutsource3PL,
}) => {
  const totalAmrs = (workforce.pickingAmrsCount || 0) + (workforce.stagingAmrsCount || 0);
  const totalStaff =
    (workforce.inspectorsCount || 0) +
    (workforce.dockWorkersCount || 0) +
    (workforce.pickersCount || 0) +
    (workforce.packersCount || 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs">
      <div className="px-5 py-4 sm:px-6 border-b border-slate-100">
        <h2 className="ui-section-title text-slate-900">5. Nguồn lực &amp; đội xe</h2>
      </div>

      <div className="p-5 sm:p-6 space-y-7">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Robot vận chuyển trong kho
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">Tổng: {totalAmrs} robot</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-pick-amr" className="ui-label text-slate-700">
                  Robot lấy hàng trên kệ
                </label>
                <span className="text-[11px] text-slate-400">1–6</span>
              </div>
              <div className="relative">
                <input
                  id="wf-pick-amr"
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.pickingAmrsCount ?? 2}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      pickingAmrsCount: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  xe
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-stage-amr" className="ui-label text-slate-700">
                  Robot chở hàng ra bãi xuất
                </label>
                <span className="text-[11px] text-slate-400">1–6</span>
              </div>
              <div className="relative">
                <input
                  id="wf-stage-amr"
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.stagingAmrsCount ?? 2}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      stagingAmrsCount: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  xe
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-amr-speed" className="ui-label text-slate-700">
                  Tốc độ robot
                </label>
                <span className="text-[11px] text-slate-400">0.5–3.0</span>
              </div>
              <div className="relative">
                <input
                  id="wf-amr-speed"
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={3.0}
                  value={workforce.amrSpeedMps ?? 1.5}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      amrSpeedMps: Math.max(0.5, Math.min(3.0, Number(e.target.value) || 0.5)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  m/s
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="pt-6 border-t border-slate-100 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Nhân sự vận hành kho
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">Tổng: {totalStaff} người</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-inspectors" className="ui-label text-slate-700">
                  NV kiểm tra hàng
                </label>
                <span className="text-[11px] text-slate-400">1–6</span>
              </div>
              <div className="relative">
                <input
                  id="wf-inspectors"
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.inspectorsCount ?? 2}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      inspectorsCount: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-16`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  người
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-dock" className="ui-label text-slate-700">
                  NV bốc xếp lên xe
                </label>
                <span className="text-[11px] text-slate-400">1–8</span>
              </div>
              <div className="relative">
                <input
                  id="wf-dock"
                  type="number"
                  min={1}
                  max={8}
                  value={workforce.dockWorkersCount ?? 4}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      dockWorkersCount: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-16`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  người
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-pickers" className="ui-label text-slate-700">
                  NV nhập &amp; xếp kệ
                </label>
                <span className="text-[11px] text-slate-400">1–10</span>
              </div>
              <div className="relative">
                <input
                  id="wf-pickers"
                  type="number"
                  min={1}
                  max={10}
                  value={workforce.pickersCount ?? 2}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      pickersCount: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-16`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  người
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="wf-packers" className="ui-label text-slate-700">
                  NV đóng gói hàng
                </label>
                <span className="text-[11px] text-slate-400">1–10</span>
              </div>
              <div className="relative">
                <input
                  id="wf-packers"
                  type="number"
                  min={1}
                  max={10}
                  value={workforce.packersCount ?? 2}
                  onChange={(e) =>
                    setWorkforce({
                      ...workforce,
                      packersCount: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${INPUT_CLASS} pr-16`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  người
                </span>
              </div>
            </div>
          </div>
        </section>

        <RoomVehiclesSection
          vehicles={vehicles}
          setVehicles={setVehicles}
          allowOutsource3PL={allowOutsource3PL}
          setAllowOutsource3PL={setAllowOutsource3PL}
        />
      </div>
    </div>
  );
};

