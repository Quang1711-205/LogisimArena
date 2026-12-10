import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowRightLeft,
  Box,
  Grid3X3,
  Layers,
  MapPin,
  PackageCheck,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';

export interface WmsRackConfig {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  columns: number;
  tiers: number;
  slotsPerBay: number;
  widthCm: number;
  depthCm: number;
  tierHeightCm: number;
  maxLoadKg: number;
  rackType: 'PALLET' | 'MEDIUM_DUTY' | 'SELECTIVE' | 'COLD_RACK';
  note?: string;
}

export interface WmsBinLocation {
  id: string;
  warehouseId: string;
  binCode: string;
  row: string;
  col: number;
  tier: number;
  productId: string;
  qty: number;
  note?: string;
  updatedAt: string;
}

export const makeBinCode = (row: string, col: number, tier: number) =>
  `${row}-${String(col).padStart(2, '0')}-T${tier}`;

interface SimWarehouse {
  id: string;
  code: string;
  name: string;
}

interface SimProduct {
  id: string;
  code: string;
  name: string;
  itemType: string;
  categoryId: string;
  unitId: string;
  currentQty: number;
}

interface SimVoucherRef {
  warehouseId: string;
  status: 'COMPLETED' | 'DRAFT';
  lines: { productId: string; quantity: number }[];
}

interface WmsWarehouseRackSimProps {
  warehouses: SimWarehouse[];
  racks: WmsRackConfig[];
  products: SimProduct[];
  binLocations: WmsBinLocation[];
  inboundVouchers: SimVoucherRef[];
  outboundVouchers: SimVoucherRef[];
  onAssignBin: (payload: {
    warehouseId: string;
    row: string;
    col: number;
    tier: number;
    productId: string;
    qty: number;
    note?: string;
  }) => void;
  onRemoveBin: (warehouseId: string, binCode: string) => void;
  onMoveBin: (warehouseId: string, fromBinCode: string, toBinCode: string) => void;
  getUnitName: (unitId: string) => string;
  getCategoryName: (catId: string) => string;
}

const PRODUCT_PALETTE = [
  '#2ca01c',
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#4f46e5',
];

const getProductColor = (productCode: string): string => {
  let hash = 0;
  for (let i = 0; i < productCode.length; i++) {
    hash = (hash * 31 + productCode.charCodeAt(i)) | 0;
  }
  return PRODUCT_PALETTE[Math.abs(hash) % PRODUCT_PALETTE.length];
};

const createTextSignTexture = (
  title: string,
  subtitle?: string,
  bgColor = '#0f172a',
  textColor = '#ffffff'
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px Inter, system-ui, sans-serif';
  ctx.fillText(title.slice(0, 12), canvas.width / 2, subtitle ? 46 : 64);

  if (subtitle) {
    ctx.font = 'bold 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(subtitle.slice(0, 16), canvas.width / 2, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

export const WmsWarehouseRackSim: React.FC<WmsWarehouseRackSimProps> = ({
  warehouses,
  racks,
  products,
  binLocations,
  inboundVouchers,
  outboundVouchers,
  onAssignBin,
  onRemoveBin,
  onMoveBin,
  getUnitName,
  getCategoryName,
}) => {
  const physicalProducts = useMemo(
    () => products.filter((p) => p.itemType !== 'SERVICE'),
    [products]
  );

  const getWarehouseProductStock = useMemo(() => {
    const stockMap = new Map<string, number>();
    inboundVouchers.forEach((v) => {
      if (v.status !== 'COMPLETED' || !v.warehouseId) return;
      (v.lines || []).forEach((l) => {
        const key = `${v.warehouseId}::${l.productId}`;
        stockMap.set(key, (stockMap.get(key) || 0) + Number(l.quantity || 0));
      });
    });
    outboundVouchers.forEach((v) => {
      if (v.status !== 'COMPLETED' || !v.warehouseId) return;
      (v.lines || []).forEach((l) => {
        const key = `${v.warehouseId}::${l.productId}`;
        stockMap.set(key, (stockMap.get(key) || 0) - Number(l.quantity || 0));
      });
    });
    return (whId: string, prdId: string) => Math.max(0, stockMap.get(`${whId}::${prdId}`) || 0);
  }, [inboundVouchers, outboundVouchers]);

  const getWarehouseOnRackQty = (whId: string, prdId: string, excludeBinCode?: string) =>
    binLocations
      .filter(
        (b) =>
          b.warehouseId === whId &&
          b.productId === prdId &&
          (!excludeBinCode || b.binCode !== excludeBinCode)
      )
      .reduce((s, b) => s + Number(b.qty || 0), 0);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>(
    warehouses[0]?.id || 'wh-1'
  );
  const [simViewMode, setSimViewMode] = useState<'3D' | '2D'>('3D');
  const [highlightProductId, setHighlightProductId] = useState<string>('ALL');
  const [productLookupSearch, setProductLookupSearch] = useState('');
  const [selectedBinCode, setSelectedBinCode] = useState<string>('A-01-T1');
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);

  const [formProductId, setFormProductId] = useState<string>(physicalProducts[0]?.id || '');
  const [formQty, setFormQty] = useState<number>(10);
  const [formNote, setFormNote] = useState<string>('');
  const [moveTargetBin, setMoveTargetBin] = useState<string>('');

  useEffect(() => {
    if (!warehouses.some((w) => w.id === selectedWarehouseId) && warehouses[0]) {
      setSelectedWarehouseId(warehouses[0].id);
    }
  }, [warehouses, selectedWarehouseId]);

  const warehouseRacks = useMemo(
    () => racks.filter((r) => r.warehouseId === selectedWarehouseId),
    [racks, selectedWarehouseId]
  );

  const warehouseBins = useMemo(
    () => binLocations.filter((b) => b.warehouseId === selectedWarehouseId),
    [binLocations, selectedWarehouseId]
  );

  const binMap = useMemo(() => {
    const map = new Map<string, WmsBinLocation>();
    warehouseBins.forEach((b) => map.set(b.binCode, b));
    return map;
  }, [warehouseBins]);

  const allSlots = useMemo(() => {
    const list: { binCode: string; row: string; col: number; tier: number }[] = [];
    warehouseRacks.forEach((rack) => {
      const cols = Math.max(1, rack.columns);
      const tiers = Math.max(1, rack.tiers);
      for (let col = 1; col <= cols; col++) {
        for (let tier = 1; tier <= tiers; tier++) {
          list.push({ binCode: makeBinCode(rack.code, col, tier), row: rack.code, col, tier });
        }
      }
    });
    return list;
  }, [warehouseRacks]);

  useEffect(() => {
    if (allSlots.length > 0 && !allSlots.some((s) => s.binCode === selectedBinCode)) {
      setSelectedBinCode(allSlots[0].binCode);
    }
  }, [allSlots, selectedBinCode]);

  const emptySlotCodes = useMemo(
    () => allSlots.filter((s) => !binMap.has(s.binCode)).map((s) => s.binCode),
    [allSlots, binMap]
  );

  const selectedSlotMeta = useMemo(
    () => allSlots.find((s) => s.binCode === selectedBinCode) || allSlots[0],
    [allSlots, selectedBinCode]
  );

  const selectedBinData = binMap.get(selectedBinCode);
  const selectedBinProduct = selectedBinData
    ? products.find((p) => p.id === selectedBinData.productId)
    : undefined;

  useEffect(() => {
    if (selectedBinData) {
      setFormProductId(selectedBinData.productId);
      setFormQty(selectedBinData.qty);
      setFormNote(selectedBinData.note || '');
      setMoveTargetBin(emptySlotCodes[0] || '');
    } else {
      setFormProductId(
        highlightProductId !== 'ALL'
          ? highlightProductId
          : physicalProducts[0]?.id || ''
      );
      setFormQty(10);
      setFormNote('');
    }
  }, [selectedBinCode, selectedBinData, highlightProductId, physicalProducts, emptySlotCodes]);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const rackSpanZ = Math.max(12, warehouseRacks.length * 4.5);
    cameraRef.current.position.set(11.5, 9.5, Math.max(13.5, rackSpanZ * 0.9));
    controlsRef.current.target.set(0, 1.5, 0);
    controlsRef.current.update();
  };

  useEffect(() => {
    if (simViewMode !== '3D' || !mountRef.current) return;
    const container = mountRef.current;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f1f5f9');
    scene.fog = new THREE.Fog('#f1f5f9', 26, 60);

    const rackCount = Math.max(1, warehouseRacks.length);
    const zSpacing = 5.0;
    const floorDepth = Math.max(20, rackCount * zSpacing + 6);
    const maxCols = Math.max(4, ...warehouseRacks.map((r) => r.columns));
    const floorWidth = Math.max(24, maxCols * 3.0 + 8);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(11.5, 9.5, Math.max(13.5, rackCount * 4.2));
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 5;
    controls.maxDistance = 40;
    controls.target.set(0, 1.5, 0);
    controls.update();
    controlsRef.current = controls;

    const hemiLight = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#ffffff', 1.1);
    dirLight.position.set(12, 20, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 55;
    dirLight.shadow.camera.left = -18;
    dirLight.shadow.camera.right = 18;
    dirLight.shadow.camera.top = 18;
    dirLight.shadow.camera.bottom = -18;
    scene.add(dirLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorWidth, floorDepth),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridSize = Math.max(floorWidth, floorDepth);
    const grid = new THREE.GridHelper(gridSize, Math.round(gridSize), '#cbd5e1', '#cbd5e1');
    grid.position.y = 0.005;
    scene.add(grid);

    const uprightMat = new THREE.MeshStandardMaterial({
      color: '#1e3a8a',
      roughness: 0.45,
      metalness: 0.5,
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ea580c',
      roughness: 0.4,
      metalness: 0.35,
    });
    const shelfBoardMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.75,
    });
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    const clickableMeshes: THREE.Mesh[] = [];
    const totalRackZSpan = (warehouseRacks.length - 1) * zSpacing;

    warehouseRacks.forEach((rack, rIdx) => {
      const zCenter = -totalRackZSpan / 2 + rIdx * zSpacing;
      const cols = Math.max(1, rack.columns);
      const tiers = Math.max(1, rack.tiers);
      const colSpacing = Math.max(2.0, Math.min(3.4, (rack.widthCm || 240) / 92));
      const rackDepth = Math.max(1.1, Math.min(2.0, (rack.depthCm || 120) / 80));
      const tierStep = Math.max(1.3, Math.min(2.1, (rack.tierHeightCm || 160) / 95));
      const rackWidth = cols * colSpacing;
      const startX = -rackWidth / 2;
      const totalHeight = 0.35 + tiers * tierStep + 0.3;

      if (rIdx < warehouseRacks.length - 1) {
        const stripe = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(12, rackWidth + 2), 0.12),
          stripeMat
        );
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(0, 0.01, zCenter + zSpacing / 2);
        scene.add(stripe);
      }

      for (let c = 0; c <= cols; c++) {
        const x = startX + c * colSpacing;
        [-rackDepth / 2, rackDepth / 2].forEach((dz) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, totalHeight, 0.12), uprightMat);
          post.position.set(x, totalHeight / 2, zCenter + dz);
          post.castShadow = true;
          scene.add(post);
        });
      }

      for (let tier = 1; tier <= tiers; tier++) {
        const yBase = 0.35 + (tier - 1) * tierStep;
        const yBeam = yBase - 0.1;
        [-rackDepth / 2, rackDepth / 2].forEach((dz) => {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(rackWidth, 0.12, 0.08), beamMat);
          beam.position.set(0, yBeam, zCenter + dz);
          beam.castShadow = true;
          scene.add(beam);
        });
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(rackWidth - 0.12, 0.05, rackDepth - 0.05),
          shelfBoardMat
        );
        board.position.set(0, yBeam + 0.06, zCenter);
        board.receiveShadow = true;
        scene.add(board);
      }

      const signTex = createTextSignTexture(
        `KỆ ${rack.code}`,
        `${cols}×${tiers} (${cols * tiers} ô)`,
        '#1e293b',
        '#ffffff'
      );
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.7, 1.3),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signMesh.position.set(rackWidth / 2 + 0.25, Math.max(2.2, totalHeight - 0.5), zCenter);
      scene.add(signMesh);

      for (let col = 1; col <= cols; col++) {
        const xPos = startX + (col - 0.5) * colSpacing;
        for (let tier = 1; tier <= tiers; tier++) {
          const yBase = 0.35 + (tier - 1) * tierStep;
          const binCode = makeBinCode(rack.code, col, tier);
          const occupied = binMap.get(binCode);
          const isSelected = binCode === selectedBinCode;

          if (occupied) {
            const prd = products.find((p) => p.id === occupied.productId);
            const prdCode = prd?.code || 'SKU';
            const isHighlighted =
              highlightProductId !== 'ALL' && occupied.productId === highlightProductId;
            const isDimmed =
              highlightProductId !== 'ALL' && occupied.productId !== highlightProductId;

            const boxColor = isHighlighted ? '#2ca01c' : getProductColor(prdCode);
            const boxTex = createTextSignTexture(
              prdCode,
              `SL: ${occupied.qty}`,
              isDimmed ? '#94a3b8' : boxColor,
              '#ffffff'
            );

            const cartonMat = new THREE.MeshStandardMaterial({
              map: boxTex,
              color: isDimmed ? '#cbd5e1' : '#ffffff',
              transparent: isDimmed,
              opacity: isDimmed ? 0.35 : 1,
              roughness: 0.55,
            });
            const boxW = Math.min(1.85, colSpacing * 0.72);
            const boxH = Math.min(1.1, tierStep * 0.68);
            const boxD = Math.min(1.2, rackDepth * 0.78);
            const carton = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), cartonMat);
            carton.position.set(xPos, yBase + boxH / 2 + 0.02, zCenter);
            carton.castShadow = true;
            carton.receiveShadow = true;
            carton.userData = {
              binCode,
              label: `${binCode} • ${prdCode} (${prd?.name || ''}) • SL: ${occupied.qty}`,
            };
            scene.add(carton);
            clickableMeshes.push(carton);

            if (isSelected || isHighlighted) {
              const edges = new THREE.EdgesGeometry(
                new THREE.BoxGeometry(boxW + 0.1, boxH + 0.1, boxD + 0.1)
              );
              const line = new THREE.LineSegments(
                edges,
                new THREE.LineBasicMaterial({
                  color: isSelected ? '#0f172a' : '#16a34a',
                  linewidth: 2,
                })
              );
              line.position.copy(carton.position);
              scene.add(line);
            }
          } else {
            const padW = Math.min(1.65, colSpacing * 0.68);
            const padD = Math.min(1.05, rackDepth * 0.7);
            const padMat = new THREE.MeshStandardMaterial({
              color: isSelected ? '#2ca01c' : '#cbd5e1',
              transparent: true,
              opacity: isSelected ? 0.65 : 0.25,
              roughness: 0.8,
            });
            const pad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.14, padD), padMat);
            pad.position.set(xPos, yBase + 0.08, zCenter);
            pad.userData = {
              binCode,
              label: `${binCode} • Ô trống (Nhấp để xếp hàng)`,
            };
            scene.add(pad);
            clickableMeshes.push(pad);
          }
        }
      }
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const binCode = hits[0].object.userData?.binCode;
        if (binCode) setSelectedBinCode(binCode);
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredInfo(hits[0].object.userData?.label || null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredInfo(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      renderer.dispose();
    };
  }, [simViewMode, selectedWarehouseId, warehouseRacks, warehouseBins, products, highlightProductId, selectedBinCode, binMap]);

  const occupiedCount = warehouseBins.filter((b) =>
    allSlots.some((s) => s.binCode === b.binCode)
  ).length;
  const totalSlotsCount = allSlots.length;
  const fillPct = totalSlotsCount > 0 ? Math.round((occupiedCount / totalSlotsCount) * 100) : 0;

  const filteredLookupProducts = physicalProducts.filter((p) => {
    const q = productLookupSearch.trim().toLowerCase();
    return !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
  });

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProductId || !selectedSlotMeta) return;
    const desiredQty = Math.max(1, Number(formQty) || 1);
    const stockInWh = getWarehouseProductStock(selectedWarehouseId, formProductId);
    const onOtherBins = getWarehouseOnRackQty(
      selectedWarehouseId,
      formProductId,
      selectedBinCode
    );
    const maxAllowed = Math.max(0, stockInWh - onOtherBins);
    if (desiredQty > maxAllowed) {
      alert(
        `Không thể xếp ${desiredQty}: Kho hiện chỉ còn ${maxAllowed} đơn vị chưa xếp kệ (Tồn tại kho: ${stockInWh}, Đã xếp ở các ô khác: ${onOtherBins}).`
      );
      return;
    }
    onAssignBin({
      warehouseId: selectedWarehouseId,
      row: selectedSlotMeta.row,
      col: selectedSlotMeta.col,
      tier: selectedSlotMeta.tier,
      productId: formProductId,
      qty: desiredQty,
      note: formNote.trim() || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedWarehouseId}
            onChange={(e) => setSelectedWarehouseId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
          >
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>

          <select
            value={highlightProductId}
            onChange={(e) => setHighlightProductId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Hiển thị tất cả sản phẩm trên kệ</option>
            {physicalProducts.map((p) => (
              <option key={p.id} value={p.id}>
                Định vị: {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              Đã xếp: {occupiedCount}/{totalSlotsCount} ô ({fillPct}%)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 font-bold">
              Trống: {Math.max(0, totalSlotsCount - occupiedCount)} ô
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setSimViewMode('3D')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition ${
                simViewMode === '3D'
                  ? 'bg-[#2ca01c] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Mô phỏng 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setSimViewMode('2D')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition ${
                simViewMode === '2D'
                  ? 'bg-[#2ca01c] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Sơ đồ Kệ 2D</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          {warehouseRacks.length === 0 ? (
            <div className="h-[520px] flex flex-col items-center justify-center text-slate-400 text-xs p-6 text-center">
              <Layers className="w-10 h-10 mb-2 text-slate-300" />
              <div className="font-bold text-slate-600">Kho này chưa có kệ nào được cấu hình.</div>
              <div className="mt-1">Vui lòng chuyển sang tab &ldquo;Kệ&rdquo; trên thanh điều hướng để thêm mới kệ cho kho.</div>
            </div>
          ) : simViewMode === '3D' ? (
            <div className="relative">
              <div ref={mountRef} className="w-full h-[520px] bg-slate-100" />
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-xs border border-slate-200 text-[11px] font-bold text-slate-700 shadow-xs">
                  Kéo chuột để xoay • Cuộn để phóng to/thu nhỏ • Nhấp vào thùng/ô kệ để quản lý
                </span>
              </div>
              <button
                type="button"
                onClick={resetCamera}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại góc nhìn</span>
              </button>
              {hoveredInfo && (
                <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-slate-900/85 text-white text-xs font-semibold shadow-md pointer-events-none">
                  {hoveredInfo}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-4 max-h-[560px] overflow-y-auto">
              {warehouseRacks.map((rack) => {
                const cols = Array.from({ length: Math.max(1, rack.columns) }, (_, i) => i + 1);
                const tiers = Array.from({ length: Math.max(1, rack.tiers) }, (_, i) => rack.tiers - i);
                return (
                  <div key={rack.id} className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#2ca01c]" />
                        <span>
                          Kệ {rack.code} — {rack.name} ({rack.columns} Cột × {rack.tiers} Tầng)
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-500 font-semibold">
                        Đã dùng {warehouseBins.filter((b) => b.row === rack.code).length} /{' '}
                        {rack.columns * rack.tiers} ô
                      </span>
                    </div>
                    <div className="p-3 space-y-2 bg-slate-50/40">
                      {tiers.map((tier) => (
                        <div key={tier} className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-1 text-[11px] font-black text-slate-500 text-center">
                            T{tier}
                          </div>
                          <div
                            className="col-span-11 grid gap-2"
                            style={{
                              gridTemplateColumns: `repeat(${Math.min(cols.length, 6)}, minmax(0, 1fr))`,
                            }}
                          >
                            {cols.map((col) => {
                              const code = makeBinCode(rack.code, col, tier);
                              const bin = binMap.get(code);
                              const prd = bin
                                ? products.find((p) => p.id === bin.productId)
                                : undefined;
                              const isSelected = code === selectedBinCode;
                              const isHighlighted =
                                bin &&
                                highlightProductId !== 'ALL' &&
                                bin.productId === highlightProductId;

                              return (
                                <button
                                  key={code}
                                  type="button"
                                  onClick={() => setSelectedBinCode(code)}
                                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    isSelected
                                      ? 'ring-2 ring-[#2ca01c] border-[#2ca01c] bg-emerald-50/80'
                                      : isHighlighted
                                        ? 'border-emerald-400 bg-emerald-50'
                                        : bin
                                          ? 'border-slate-200 bg-white hover:border-slate-300'
                                          : 'border-dashed border-slate-300 bg-slate-50/70 hover:bg-white'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-mono text-[10px] font-black text-slate-500">
                                      {code}
                                    </span>
                                    {bin && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px]">
                                        ×{bin.qty}
                                      </span>
                                    )}
                                  </div>
                                  {bin && prd ? (
                                    <div className="mt-1">
                                      <div className="text-[11px] font-black text-indigo-700 truncate">
                                        {prd.code}
                                      </div>
                                      <div className="text-[10px] text-slate-600 truncate">
                                        {prd.name}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="mt-1.5 text-[10px] text-slate-400 font-semibold">
                                      + Ô trống
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#2ca01c]" />
                <span className="text-xs font-black text-slate-900">
                  Ô Kệ Đang Chọn:{' '}
                  <span className="font-mono text-[#2ca01c]">{selectedBinCode}</span>
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  selectedBinData
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                {selectedBinData ? 'Đang chứa hàng' : 'Ô trống'}
              </span>
            </div>

            {selectedBinData && selectedBinProduct && (
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-indigo-700">
                    {selectedBinProduct.code}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Tổng tồn kho: <strong>{selectedBinProduct.currentQty}</strong>{' '}
                    {getUnitName(selectedBinProduct.unitId)}
                  </span>
                </div>
                <div className="font-bold text-slate-900">{selectedBinProduct.name}</div>
                <div className="text-[11px] text-slate-500">
                  {getCategoryName(selectedBinProduct.categoryId)}
                </div>
              </div>
            )}

            <form onSubmit={handleAssignSubmit} className="space-y-2.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Sản phẩm xếp tại ô {selectedBinCode}
                </label>
                <select
                  value={formProductId}
                  onChange={(e) => setFormProductId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800"
                >
                  {physicalProducts.length === 0 ? (
                    <option value="">Chưa có sản phẩm vật lý</option>
                  ) : (
                    physicalProducts.map((p) => {
                      const whStock = getWarehouseProductStock(selectedWarehouseId, p.id);
                      const onOther = getWarehouseOnRackQty(
                        selectedWarehouseId,
                        p.id,
                        selectedBinCode
                      );
                      const avail = Math.max(0, whStock - onOther);
                      return (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name} (Tại kho: {whStock} | Khả dụng xếp: {avail})
                        </option>
                      );
                    })
                  )}
                </select>
                {formProductId && (() => {
                  const whStock = getWarehouseProductStock(selectedWarehouseId, formProductId);
                  const onAll = getWarehouseOnRackQty(selectedWarehouseId, formProductId);
                  const unallocated = Math.max(0, whStock - onAll);
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Tồn tại kho này: <strong>{whStock}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                        Đã xếp kệ: <strong>{onAll}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                        Chưa xếp kệ: <strong>{unallocated}</strong>
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Số lượng tại ô</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formQty}
                    onChange={(e) => setFormQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Ghi chú vị trí</label>
                  <input
                    type="text"
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    placeholder="Lô, HSD..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={physicalProducts.length === 0 || warehouseRacks.length === 0}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#2ca01c] hover:bg-[#238616] disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>{selectedBinData ? 'Cập nhật ô kệ' : 'Xếp hàng lên ô này'}</span>
                </button>
                {selectedBinData && (
                  <button
                    type="button"
                    onClick={() => onRemoveBin(selectedWarehouseId, selectedBinCode)}
                    className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
                    title="Dỡ hàng khỏi ô kệ này"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Dỡ</span>
                  </button>
                )}
              </div>
            </form>

            {selectedBinData && emptySlotCodes.length > 0 && (
              <div className="pt-2.5 border-t border-slate-100 space-y-2 text-xs">
                <label className="font-bold text-slate-700 block">
                  Điều chuyển sang ô trống khác
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={moveTargetBin}
                    onChange={(e) => setMoveTargetBin(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-700"
                  >
                    {emptySlotCodes.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!moveTargetBin) return;
                      onMoveBin(selectedWarehouseId, selectedBinCode, moveTargetBin);
                      setSelectedBinCode(moveTargetBin);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Chuyển</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-slate-900">
                Tra Cứu Vị Trí Sản Phẩm ({filteredLookupProducts.length})
              </h3>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productLookupSearch}
                onChange={(e) => setProductLookupSearch(e.target.value)}
                placeholder="Tìm mã hoặc tên sản phẩm..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c]"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {filteredLookupProducts.map((p) => {
                const perWarehouseSummary = warehouses
                  .map((w) => {
                    const whStock = getWarehouseProductStock(w.id, p.id);
                    const whBins = binLocations.filter(
                      (b) => b.warehouseId === w.id && b.productId === p.id
                    );
                    const onRack = whBins.reduce((s, b) => s + Number(b.qty || 0), 0);
                    return {
                      warehouse: w,
                      whStock,
                      whBins,
                      onRack,
                      unallocated: Math.max(0, whStock - onRack),
                    };
                  })
                  .filter((item) => item.whStock > 0 || item.whBins.length > 0);

                return (
                  <div key={p.id} className="py-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setHighlightProductId((prev) => (prev === p.id ? 'ALL' : p.id))
                        }
                        className="text-left font-bold text-slate-800 hover:text-[#2ca01c] truncate cursor-pointer"
                        title={`Nhấn để định vị ${p.name} trên kệ`}
                      >
                        <span className="font-mono text-indigo-700 mr-1.5">{p.code}</span>
                        <span>{p.name}</span>
                      </button>
                      <span className="text-[10px] font-mono font-bold text-slate-600 shrink-0">
                        Tổng tồn: {p.currentQty} {getUnitName(p.unitId)}
                      </span>
                    </div>

                    {perWarehouseSummary.length === 0 ? (
                      <div className="text-[10px] italic text-slate-400">
                        Chưa có tồn kho tại kho nào
                      </div>
                    ) : (
                      <div className="space-y-1.5 pl-1">
                        {perWarehouseSummary.map((item) => {
                          const isCurrentWh = item.warehouse.id === selectedWarehouseId;
                          return (
                            <div
                              key={item.warehouse.id}
                              className={`p-1.5 rounded-lg border text-[10px] space-y-1 ${
                                isCurrentWh
                                  ? 'bg-emerald-50/50 border-emerald-200'
                                  : 'bg-slate-50 border-slate-200/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedWarehouseId(item.warehouse.id)}
                                  className="font-bold text-slate-700 hover:text-[#2ca01c] truncate cursor-pointer text-left"
                                  title="Nhấn để chuyển sang kho này"
                                >
                                  {item.warehouse.code} ({item.whStock} {getUnitName(p.unitId)})
                                </button>
                                {item.unallocated > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
                                    Chưa xếp kệ: {item.unallocated}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {item.whBins.length === 0 ? (
                                  <span className="italic text-slate-400">
                                    Đang ở bãi/chưa xếp lên kệ
                                  </span>
                                ) : (
                                  item.whBins.map((b) => (
                                    <button
                                      key={b.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedWarehouseId(item.warehouse.id);
                                        setSelectedBinCode(b.binCode);
                                        setHighlightProductId(p.id);
                                      }}
                                      className={`px-2 py-0.5 rounded-md font-mono font-bold border cursor-pointer transition ${
                                        isCurrentWh && selectedBinCode === b.binCode
                                          ? 'bg-[#2ca01c] border-[#2ca01c] text-white'
                                          : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                      }`}
                                    >
                                      {b.binCode} ({b.qty})
                                    </button>
                                  ))
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
