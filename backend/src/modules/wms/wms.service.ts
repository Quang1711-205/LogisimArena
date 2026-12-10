import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  WmsWarehouse,
  WmsUnitEntity,
  WmsCategoryEntity,
  WmsProductEntity,
  WmsRackEntity,
  WmsBinLocationEntity,
  WmsPartnerEntity,
  WmsStaffEntity,
  WmsVoucherEntity,
  WmsTransferAuditEntity,
} from '../../entities/wms.entities';

@Injectable()
export class WmsService {
  constructor(
    @InjectRepository(WmsWarehouse) private warehouseRepo: Repository<WmsWarehouse>,
    @InjectRepository(WmsUnitEntity) private unitRepo: Repository<WmsUnitEntity>,
    @InjectRepository(WmsCategoryEntity) private categoryRepo: Repository<WmsCategoryEntity>,
    @InjectRepository(WmsProductEntity) private productRepo: Repository<WmsProductEntity>,
    @InjectRepository(WmsRackEntity) private rackRepo: Repository<WmsRackEntity>,
    @InjectRepository(WmsBinLocationEntity) private binRepo: Repository<WmsBinLocationEntity>,
    @InjectRepository(WmsPartnerEntity) private partnerRepo: Repository<WmsPartnerEntity>,
    @InjectRepository(WmsStaffEntity) private staffRepo: Repository<WmsStaffEntity>,
    @InjectRepository(WmsVoucherEntity) private voucherRepo: Repository<WmsVoucherEntity>,
    @InjectRepository(WmsTransferAuditEntity) private transferAuditRepo: Repository<WmsTransferAuditEntity>,
  ) {}

  async getBootstrap() {
    const [
      warehouses,
      units,
      categories,
      products,
      racks,
      binLocations,
      partners,
      staffList,
      vouchers,
      transferAudits,
    ] = await Promise.all([
      this.warehouseRepo.find({ order: { createdAt: 'ASC' } }),
      this.unitRepo.find({ order: { createdAt: 'ASC' } }),
      this.categoryRepo.find({ order: { createdAt: 'ASC' } }),
      this.productRepo.find({ order: { createdAt: 'ASC' } }),
      this.rackRepo.find({ order: { warehouseId: 'ASC', code: 'ASC' } }),
      this.binRepo.find({ order: { binCode: 'ASC' } }),
      this.partnerRepo.find({ order: { createdAt: 'DESC' } }),
      this.staffRepo.find({ order: { createdAt: 'ASC' } }),
      this.voucherRepo.find({ order: { createdAt: 'DESC' } }),
      this.transferAuditRepo.find({ order: { createdAt: 'DESC' } }),
    ]);

    const inboundVouchers = vouchers
      .filter((v) => v.kind === 'INBOUND')
      .map((v) => ({
        id: v.id,
        voucherNo: v.voucherNo,
        date: v.date,
        partnerCode: v.partnerCode,
        supplierName: v.partnerName,
        deliveryPerson: v.deliveryPerson,
        address: v.address,
        warehouseId: v.warehouseId,
        receiverName: v.picName,
        createdBy: v.createdBy,
        note: v.note,
        status: v.status,
        lines: Array.isArray(v.lines) ? v.lines : [],
        totalAmount: Number(v.totalAmount || 0),
      }));

    const outboundVouchers = vouchers
      .filter((v) => v.kind === 'OUTBOUND')
      .map((v) => ({
        id: v.id,
        voucherNo: v.voucherNo,
        date: v.date,
        partnerCode: v.partnerCode,
        customerOrDept: v.partnerName,
        deliveryPerson: v.deliveryPerson,
        address: v.address,
        reasonType: v.reasonType,
        warehouseId: v.warehouseId,
        issuerName: v.picName,
        createdBy: v.createdBy,
        note: v.note,
        status: v.status,
        lines: Array.isArray(v.lines) ? v.lines : [],
        totalAmount: Number(v.totalAmount || 0),
      }));

    return {
      warehouses,
      units,
      categories,
      products,
      racks,
      binLocations: binLocations.map((b) => ({
        ...b,
        updatedAt: b.updatedAt ? new Date(b.updatedAt).toISOString().slice(0, 10) : '',
      })),
      partners,
      staffList,
      inboundVouchers,
      outboundVouchers,
      transferAudits,
    };
  }

  async createWarehouse(data: Partial<WmsWarehouse>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.warehouseRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã kho "${code}" đã tồn tại.`);
    const entity = this.warehouseRepo.create({
      code,
      name: String(data.name || '').trim(),
      address: String(data.address || '').trim(),
      managerName: String(data.managerName || '').trim(),
      maxCapacity: Number(data.maxCapacity) || 5000,
    });
    return await this.warehouseRepo.save(entity);
  }

  async deleteWarehouse(id: string) {
    await this.warehouseRepo.delete(id);
    await this.rackRepo.delete({ warehouseId: id });
    await this.binRepo.delete({ warehouseId: id });
    return { success: true };
  }

  async createUnit(data: Partial<WmsUnitEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.unitRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã ĐVT "${code}" đã tồn tại.`);
    const entity = this.unitRepo.create({
      code,
      name: String(data.name || '').trim(),
      conversionNote: String(data.conversionNote || '').trim(),
    });
    return await this.unitRepo.save(entity);
  }

  async deleteUnit(id: string) {
    await this.unitRepo.delete(id);
    return { success: true };
  }

  async createCategory(data: Partial<WmsCategoryEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.categoryRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã nhóm "${code}" đã tồn tại.`);
    const entity = this.categoryRepo.create({
      code,
      name: String(data.name || '').trim(),
      description: String(data.description || '').trim(),
    });
    return await this.categoryRepo.save(entity);
  }

  async deleteCategory(id: string) {
    await this.categoryRepo.delete(id);
    return { success: true };
  }

  async createProduct(data: Partial<WmsProductEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.productRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã sản phẩm "${code}" đã tồn tại.`);
    const entity = this.productRepo.create({
      code,
      name: String(data.name || '').trim(),
      itemType: data.itemType || 'GOODS',
      categoryId: data.categoryId || null,
      unitId: data.unitId || null,
      warehouseId: data.warehouseId || null,
      costPrice: Number(data.costPrice) || 0,
      sellingPrice: Number(data.sellingPrice) || 0,
      minStockQty: Number(data.minStockQty) || 0,
      currentQty: data.itemType === 'SERVICE' ? 0 : Number(data.currentQty) || 0,
      barcode: data.barcode || null,
    });
    return await this.productRepo.save(entity);
  }

  async updateProduct(id: string, data: Partial<WmsProductEntity>) {
    const existing = await this.productRepo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy sản phẩm.');

    const nextCode =
      data.code !== undefined ? String(data.code).trim().toUpperCase() : existing.code;
    if (nextCode !== existing.code) {
      const dup = await this.productRepo.findOne({ where: { code: nextCode } });
      if (dup && dup.id !== existing.id) {
        throw new BadRequestException(`Mã sản phẩm "${nextCode}" đã tồn tại.`);
      }
    }

    const prevWarehouseId = existing.warehouseId;
    const prevQty = Number(existing.currentQty || 0);
    const nextItemType = data.itemType ?? existing.itemType;
    const nextWarehouseId =
      data.warehouseId !== undefined ? data.warehouseId || null : existing.warehouseId;
    const nextQty =
      nextItemType === 'SERVICE'
        ? 0
        : data.currentQty !== undefined
          ? Math.max(0, Number(data.currentQty) || 0)
          : prevQty;

    Object.assign(existing, {
      code: nextCode,
      name: data.name !== undefined ? String(data.name).trim() : existing.name,
      itemType: nextItemType,
      categoryId: data.categoryId !== undefined ? data.categoryId || null : existing.categoryId,
      unitId: data.unitId !== undefined ? data.unitId || null : existing.unitId,
      warehouseId: nextWarehouseId,
      costPrice: data.costPrice !== undefined ? Math.max(0, Number(data.costPrice) || 0) : existing.costPrice,
      sellingPrice:
        data.sellingPrice !== undefined ? Math.max(0, Number(data.sellingPrice) || 0) : existing.sellingPrice,
      minStockQty:
        data.minStockQty !== undefined ? Math.max(0, Number(data.minStockQty) || 0) : existing.minStockQty,
      currentQty: nextQty,
      barcode: data.barcode !== undefined ? data.barcode : existing.barcode,
    });
    const saved = await this.productRepo.save(existing);

    if (nextItemType === 'SERVICE' || nextQty <= 0) {
      await this.binRepo.delete({ productId: saved.id });
    } else if (nextWarehouseId && (nextWarehouseId !== prevWarehouseId || nextQty !== prevQty)) {
      if (prevWarehouseId && nextWarehouseId !== prevWarehouseId) {
        await this.binRepo.delete({ productId: saved.id, warehouseId: prevWarehouseId });
      }
      const existingBins = await this.binRepo.find({
        where: { productId: saved.id, warehouseId: nextWarehouseId },
        order: { binCode: 'ASC' },
      });
      if (existingBins.length > 0) {
        existingBins[0].qty = nextQty;
        await this.binRepo.save(existingBins[0]);
        if (existingBins.length > 1) {
          await this.binRepo.remove(existingBins.slice(1));
        }
      } else {
        const whRacks = await this.rackRepo.find({
          where: { warehouseId: nextWarehouseId },
          order: { code: 'ASC' },
        });
        const allWhBins = await this.binRepo.find({ where: { warehouseId: nextWarehouseId } });
        const occupied = new Set(allWhBins.map((b) => b.binCode));
        let placed = false;
        for (const r of whRacks) {
          for (let col = 1; col <= r.columns && !placed; col++) {
            for (let tier = 1; tier <= r.tiers && !placed; tier++) {
              const binCode = `${r.code}-${String(col).padStart(2, '0')}-T${tier}`;
              if (!occupied.has(binCode)) {
                await this.binRepo.save(
                  this.binRepo.create({
                    warehouseId: nextWarehouseId,
                    binCode,
                    row: r.code,
                    col,
                    tier,
                    productId: saved.id,
                    qty: nextQty,
                    note: 'Cập nhật từ danh mục sản phẩm',
                  })
                );
                placed = true;
              }
            }
          }
          if (placed) break;
        }
      }
    }

    return saved;
  }

  async deleteProduct(id: string) {
    await this.productRepo.delete(id);
    await this.binRepo.delete({ productId: id });
    return { success: true };
  }

  async createRack(data: Partial<WmsRackEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const warehouseId = String(data.warehouseId || '').trim();
    const existing = await this.rackRepo.findOne({ where: { warehouseId, code } });
    if (existing) throw new BadRequestException(`Mã kệ "${code}" đã tồn tại trong kho này.`);
    const entity = this.rackRepo.create({
      warehouseId,
      code,
      name: String(data.name || '').trim(),
      columns: Math.max(1, Math.min(10, Number(data.columns) || 4)),
      tiers: Math.max(1, Math.min(6, Number(data.tiers) || 3)),
      slotsPerBay: Math.max(1, Math.min(4, Number(data.slotsPerBay) || 1)),
      widthCm: Math.max(60, Number(data.widthCm) || 240),
      depthCm: Math.max(40, Number(data.depthCm) || 120),
      tierHeightCm: Math.max(40, Number(data.tierHeightCm) || 160),
      maxLoadKg: Math.max(50, Number(data.maxLoadKg) || 500),
      rackType: data.rackType || 'PALLET',
      note: data.note || null,
    });
    return await this.rackRepo.save(entity);
  }

  async updateRack(id: string, data: Partial<WmsRackEntity>) {
    const existing = await this.rackRepo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy kệ.');
    Object.assign(existing, {
      name: data.name !== undefined ? String(data.name).trim() : existing.name,
      columns: data.columns !== undefined ? Math.max(1, Math.min(10, Number(data.columns))) : existing.columns,
      tiers: data.tiers !== undefined ? Math.max(1, Math.min(6, Number(data.tiers))) : existing.tiers,
      slotsPerBay:
        data.slotsPerBay !== undefined
          ? Math.max(1, Math.min(4, Number(data.slotsPerBay)))
          : existing.slotsPerBay,
      widthCm: data.widthCm !== undefined ? Math.max(60, Number(data.widthCm)) : existing.widthCm,
      depthCm: data.depthCm !== undefined ? Math.max(40, Number(data.depthCm)) : existing.depthCm,
      tierHeightCm:
        data.tierHeightCm !== undefined ? Math.max(40, Number(data.tierHeightCm)) : existing.tierHeightCm,
      maxLoadKg: data.maxLoadKg !== undefined ? Math.max(50, Number(data.maxLoadKg)) : existing.maxLoadKg,
      rackType: data.rackType ?? existing.rackType,
      note: data.note !== undefined ? data.note : existing.note,
    });
    return await this.rackRepo.save(existing);
  }

  async deleteRack(id: string) {
    const existing = await this.rackRepo.findOne({ where: { id } });
    if (existing) {
      await this.binRepo.delete({ warehouseId: existing.warehouseId, row: existing.code });
      await this.rackRepo.delete(id);
    }
    return { success: true };
  }

  async upsertBin(data: {
    warehouseId: string;
    row: string;
    col: number;
    tier: number;
    productId: string;
    qty: number;
    note?: string;
  }) {
    const binCode = `${data.row}-${String(data.col).padStart(2, '0')}-T${data.tier}`;
    const desiredQty = Math.max(1, Number(data.qty) || 1);

    const [whVouchers, whBins] = await Promise.all([
      this.voucherRepo.find({ where: { warehouseId: data.warehouseId, status: 'COMPLETED' } }),
      this.binRepo.find({ where: { warehouseId: data.warehouseId, productId: data.productId } }),
    ]);

    let stockInWh = 0;
    for (const v of whVouchers) {
      const sign = v.kind === 'INBOUND' ? 1 : -1;
      for (const l of v.lines || []) {
        if (l.productId === data.productId) {
          stockInWh += sign * Number(l.quantity || 0);
        }
      }
    }
    stockInWh = Math.max(0, stockInWh);

    const onOtherBins = whBins
      .filter((b) => b.binCode !== binCode)
      .reduce((s, b) => s + Number(b.qty || 0), 0);
    const maxAllowed = Math.max(0, stockInWh - onOtherBins);
    if (desiredQty > maxAllowed) {
      throw new BadRequestException(
        `Kho này chỉ còn ${maxAllowed} đơn vị chưa xếp kệ (Tồn tại kho: ${stockInWh}, Đã xếp ô khác: ${onOtherBins}).`
      );
    }

    let bin = await this.binRepo.findOne({
      where: { warehouseId: data.warehouseId, binCode },
    });
    if (bin) {
      bin.productId = data.productId;
      bin.qty = desiredQty;
      bin.note = data.note || null;
    } else {
      bin = this.binRepo.create({
        warehouseId: data.warehouseId,
        binCode,
        row: data.row,
        col: data.col,
        tier: data.tier,
        productId: data.productId,
        qty: Math.max(1, Number(data.qty) || 1),
        note: data.note || null,
      });
    }
    const saved = await this.binRepo.save(bin);
    return {
      ...saved,
      updatedAt: saved.updatedAt ? new Date(saved.updatedAt).toISOString().slice(0, 10) : '',
    };
  }

  async moveBin(data: { warehouseId: string; fromBinCode: string; toBinCode: string }) {
    const fromBin = await this.binRepo.findOne({
      where: { warehouseId: data.warehouseId, binCode: data.fromBinCode },
    });
    if (!fromBin) throw new NotFoundException('Không tìm thấy ô kệ nguồn.');
    const [row, colStr, tierStr] = data.toBinCode.split('-');
    fromBin.binCode = data.toBinCode;
    fromBin.row = row;
    fromBin.col = Number(colStr);
    fromBin.tier = Number(tierStr?.replace('T', ''));
    const saved = await this.binRepo.save(fromBin);
    return {
      ...saved,
      updatedAt: saved.updatedAt ? new Date(saved.updatedAt).toISOString().slice(0, 10) : '',
    };
  }

  async removeBin(warehouseId: string, binCode: string) {
    await this.binRepo.delete({ warehouseId, binCode });
    return { success: true };
  }

  async createPartner(data: Partial<WmsPartnerEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.partnerRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã đối tác "${code}" đã tồn tại.`);
    const entity = this.partnerRepo.create({
      code,
      name: String(data.name || '').trim(),
      address: String(data.address || '').trim(),
      contactPerson: String(data.contactPerson || '').trim(),
      phone: data.phone || null,
      taxCode: data.taxCode || null,
      note: data.note || null,
      type: data.type || 'SUPPLIER',
    });
    return await this.partnerRepo.save(entity);
  }

  async updatePartner(code: string, data: Partial<WmsPartnerEntity>) {
    const existing = await this.partnerRepo.findOne({ where: { code } });
    if (!existing) throw new NotFoundException('Không tìm thấy đối tác.');
    Object.assign(existing, {
      name: data.name !== undefined ? String(data.name).trim() : existing.name,
      address: data.address !== undefined ? String(data.address).trim() : existing.address,
      contactPerson:
        data.contactPerson !== undefined ? String(data.contactPerson).trim() : existing.contactPerson,
      phone: data.phone !== undefined ? data.phone : existing.phone,
      taxCode: data.taxCode !== undefined ? data.taxCode : existing.taxCode,
      note: data.note !== undefined ? data.note : existing.note,
      type: data.type ?? existing.type,
    });
    return await this.partnerRepo.save(existing);
  }

  async deletePartner(code: string) {
    await this.partnerRepo.delete({ code });
    return { success: true };
  }

  async createStaff(data: Partial<WmsStaffEntity>) {
    const code = String(data.code || '').trim().toUpperCase();
    const existing = await this.staffRepo.findOne({ where: { code } });
    if (existing) throw new BadRequestException(`Mã nhân sự "${code}" đã tồn tại.`);
    const entity = this.staffRepo.create({
      code,
      fullName: String(data.fullName || '').trim(),
      position: String(data.position || 'Thủ kho'),
      warehouseName: String(data.warehouseName || ''),
      phone: String(data.phone || ''),
      shift: String(data.shift || 'Hành chính (08:00 - 17:30)'),
      status: data.status || 'ACTIVE',
    });
    return await this.staffRepo.save(entity);
  }

  async deleteStaff(id: string) {
    await this.staffRepo.delete(id);
    return { success: true };
  }

  private async applyStockDelta(deltaMap: Map<string, number>, costOverrideMap?: Map<string, number>) {
    if (deltaMap.size === 0 && (!costOverrideMap || costOverrideMap.size === 0)) return;
    const ids = Array.from(new Set([...deltaMap.keys(), ...(costOverrideMap ? costOverrideMap.keys() : [])]));
    if (ids.length === 0) return;
    const prds = await this.productRepo.find({ where: { id: In(ids) } });
    for (const p of prds) {
      if (p.itemType === 'SERVICE') continue;
      const delta = deltaMap.get(p.id) || 0;
      p.currentQty = Math.max(0, Number(p.currentQty || 0) + delta);
      if (costOverrideMap?.has(p.id)) {
        p.costPrice = costOverrideMap.get(p.id)!;
      }
      await this.productRepo.save(p);
    }
  }

  async createVoucher(data: any) {
    const lines = Array.isArray(data.lines) ? data.lines : [];
    const kind: 'INBOUND' | 'OUTBOUND' = data.kind === 'OUTBOUND' ? 'OUTBOUND' : 'INBOUND';
    const status: 'COMPLETED' | 'DRAFT' = data.status === 'DRAFT' ? 'DRAFT' : 'COMPLETED';
    const totalAmount = lines.reduce(
      (s: number, l: any) => s + Number(l.quantity || 0) * Number(l.unitPrice || 0),
      0
    );

    if (kind === 'OUTBOUND' && status === 'COMPLETED') {
      for (const l of lines) {
        const prd = await this.productRepo.findOne({ where: { id: l.productId } });
        if (prd && prd.itemType !== 'SERVICE' && Number(l.quantity) > Number(prd.currentQty || 0)) {
          throw new BadRequestException(
            `Mặt hàng "${prd.name}" chỉ còn ${prd.currentQty}, không đủ xuất ${l.quantity}!`
          );
        }
      }
    }

    const voucher = this.voucherRepo.create({
      kind,
      voucherNo: String(data.voucherNo || '').trim().toUpperCase(),
      date: data.date,
      partnerCode: data.partnerCode || null,
      partnerName: String(data.partnerName || '').trim(),
      deliveryPerson: data.deliveryPerson || null,
      address: data.address || null,
      reasonType: data.reasonType || 'SALE',
      warehouseId: data.warehouseId || null,
      picName: data.picName || 'Thủ kho',
      createdBy: data.createdBy || 'Admin Management',
      note: data.note || '',
      status,
      lines,
      totalAmount,
    });
    const saved = await this.voucherRepo.save(voucher);

    if (status === 'COMPLETED') {
      const deltaMap = new Map<string, number>();
      const costMap = new Map<string, number>();
      const sign = kind === 'INBOUND' ? 1 : -1;
      for (const l of lines) {
        deltaMap.set(l.productId, (deltaMap.get(l.productId) || 0) + sign * Number(l.quantity || 0));
        if (kind === 'INBOUND' && l.unitPrice) costMap.set(l.productId, Number(l.unitPrice));
      }
      await this.applyStockDelta(deltaMap, kind === 'INBOUND' ? costMap : undefined);
    }

    return saved;
  }

  async updateVoucher(id: string, data: any) {
    const oldVoucher = await this.voucherRepo.findOne({ where: { id } });
    if (!oldVoucher) throw new NotFoundException('Không tìm thấy chứng từ.');

    const lines = Array.isArray(data.lines) ? data.lines : oldVoucher.lines;
    const status: 'COMPLETED' | 'DRAFT' = data.status === 'DRAFT' ? 'DRAFT' : 'COMPLETED';
    const totalAmount = lines.reduce(
      (s: number, l: any) => s + Number(l.quantity || 0) * Number(l.unitPrice || 0),
      0
    );

    const deltaMap = new Map<string, number>();
    const oldSign = oldVoucher.kind === 'INBOUND' ? -1 : 1;
    if (oldVoucher.status === 'COMPLETED') {
      for (const l of oldVoucher.lines || []) {
        deltaMap.set(l.productId, (deltaMap.get(l.productId) || 0) + oldSign * Number(l.quantity || 0));
      }
    }

    const newSign = oldVoucher.kind === 'INBOUND' ? 1 : -1;
    if (status === 'COMPLETED') {
      if (oldVoucher.kind === 'OUTBOUND') {
        for (const l of lines) {
          const prd = await this.productRepo.findOne({ where: { id: l.productId } });
          if (prd && prd.itemType !== 'SERVICE') {
            const avail = Number(prd.currentQty || 0) + (deltaMap.get(prd.id) || 0);
            if (Number(l.quantity) > avail) {
              throw new BadRequestException(
                `Mặt hàng "${prd.name}" chỉ còn ${avail}, không đủ xuất ${l.quantity}!`
              );
            }
          }
        }
      }
      for (const l of lines) {
        deltaMap.set(l.productId, (deltaMap.get(l.productId) || 0) + newSign * Number(l.quantity || 0));
      }
    }

    const costMap = new Map<string, number>();
    if (oldVoucher.kind === 'INBOUND') {
      for (const l of lines) {
        if (l.unitPrice) costMap.set(l.productId, Number(l.unitPrice));
      }
    }

    await this.applyStockDelta(deltaMap, oldVoucher.kind === 'INBOUND' ? costMap : undefined);

    Object.assign(oldVoucher, {
      voucherNo: data.voucherNo ? String(data.voucherNo).trim().toUpperCase() : oldVoucher.voucherNo,
      date: data.date ?? oldVoucher.date,
      partnerCode: data.partnerCode !== undefined ? data.partnerCode : oldVoucher.partnerCode,
      partnerName: data.partnerName !== undefined ? String(data.partnerName).trim() : oldVoucher.partnerName,
      deliveryPerson: data.deliveryPerson !== undefined ? data.deliveryPerson : oldVoucher.deliveryPerson,
      address: data.address !== undefined ? data.address : oldVoucher.address,
      reasonType: data.reasonType ?? oldVoucher.reasonType,
      warehouseId: data.warehouseId !== undefined ? data.warehouseId : oldVoucher.warehouseId,
      picName: data.picName ?? oldVoucher.picName,
      createdBy: data.createdBy ?? oldVoucher.createdBy,
      note: data.note !== undefined ? data.note : oldVoucher.note,
      status,
      lines,
      totalAmount,
    });
    return await this.voucherRepo.save(oldVoucher);
  }

  async toggleVoucherStatus(id: string) {
    const voucher = await this.voucherRepo.findOne({ where: { id } });
    if (!voucher) throw new NotFoundException('Không tìm thấy chứng từ.');

    const nextStatus: 'COMPLETED' | 'DRAFT' = voucher.status === 'COMPLETED' ? 'DRAFT' : 'COMPLETED';
    const deltaMap = new Map<string, number>();
    const sign =
      voucher.kind === 'INBOUND'
        ? nextStatus === 'COMPLETED'
          ? 1
          : -1
        : nextStatus === 'COMPLETED'
          ? -1
          : 1;

    if (voucher.kind === 'OUTBOUND' && nextStatus === 'COMPLETED') {
      for (const l of voucher.lines || []) {
        const prd = await this.productRepo.findOne({ where: { id: l.productId } });
        if (prd && prd.itemType !== 'SERVICE' && Number(l.quantity) > Number(prd.currentQty || 0)) {
          throw new BadRequestException(
            `Không thể duyệt phiếu ${voucher.voucherNo}: "${prd.name}" chỉ còn ${prd.currentQty}, không đủ xuất ${l.quantity}!`
          );
        }
      }
    }

    for (const l of voucher.lines || []) {
      deltaMap.set(l.productId, (deltaMap.get(l.productId) || 0) + sign * Number(l.quantity || 0));
    }
    await this.applyStockDelta(deltaMap);

    voucher.status = nextStatus;
    return await this.voucherRepo.save(voucher);
  }

  async bulkDeleteVouchers(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) return { success: true };
    const toDelete = await this.voucherRepo.find({ where: { id: In(ids) } });
    const deltaMap = new Map<string, number>();
    for (const v of toDelete) {
      if (v.status === 'COMPLETED') {
        const sign = v.kind === 'INBOUND' ? -1 : 1;
        for (const l of v.lines || []) {
          deltaMap.set(l.productId, (deltaMap.get(l.productId) || 0) + sign * Number(l.quantity || 0));
        }
      }
    }
    await this.applyStockDelta(deltaMap);
    await this.voucherRepo.delete({ id: In(ids) });
    return { success: true };
  }

  async createTransferAudit(data: Partial<WmsTransferAuditEntity>) {
    const prd = await this.productRepo.findOne({ where: { id: data.productId } });
    const bookQty = prd ? Number(prd.currentQty || 0) : Number(data.bookQty || 0);
    const actualOrTransferQty = Number(data.actualOrTransferQty || 0);
    const variance = data.type === 'AUDIT' ? actualOrTransferQty - bookQty : 0;

    if (data.type === 'AUDIT' && prd) {
      prd.currentQty = actualOrTransferQty;
      await this.productRepo.save(prd);
    }

    const entity = this.transferAuditRepo.create({
      voucherNo: data.voucherNo,
      date: data.date,
      type: data.type || 'TRANSFER',
      warehouseId: data.warehouseId,
      targetWarehouseId: data.targetWarehouseId || null,
      productId: data.productId,
      productName: prd?.name || data.productName || '',
      bookQty,
      actualOrTransferQty,
      variance,
      picName: data.picName || 'Thủ kho',
      note: data.note || '',
    });
    return await this.transferAuditRepo.save(entity);
  }
}

