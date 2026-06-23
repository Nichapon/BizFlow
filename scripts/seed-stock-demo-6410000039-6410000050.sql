/*
    BizFlow stock demo data
    Product codes: 6410000039 - 6410000050
    Start date: 2026-01-01

    This script is SQL Server 2008 friendly and can be run repeatedly.
    It removes only demo documents whose document number starts with SIM2026-.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @CompanyId int;
DECLARE @BranchId int;
DECLARE @WarehouseFromId int;
DECLARE @WarehouseToId int;
DECLARE @DepartmentId int;
DECLARE @SupplierId int;
DECLARE @UserName nvarchar(100);

SET @UserName = N'stock-demo';
SET @SupplierId = 1;

SELECT TOP 1 @CompanyId = Id
FROM dbo.Company
WHERE ISNULL(Active, 1) = 1
ORDER BY Id;

IF @CompanyId IS NULL
BEGIN
    RAISERROR('Company is required before seeding stock demo data.', 16, 1);
    ROLLBACK TRANSACTION;
    RETURN;
END;

SELECT TOP 1 @BranchId = Id
FROM dbo.Branch
WHERE CompanyId = @CompanyId AND ISNULL(Active, 1) = 1
ORDER BY Id;

IF @BranchId IS NULL
BEGIN
    INSERT INTO dbo.Branch (CompanyId, Code, Name, Active)
    VALUES (@CompanyId, 'SIM', N'Simulation Branch', 1);
    SET @BranchId = SCOPE_IDENTITY();
END;

SELECT TOP 1 @WarehouseFromId = Id
FROM dbo.Warehouse
WHERE BranchId = @BranchId AND ISNULL(Active, 1) = 1
ORDER BY Id;

IF @WarehouseFromId IS NULL
BEGIN
    INSERT INTO dbo.Warehouse (BranchId, Code, Name, Active)
    VALUES (@BranchId, 'MAIN', N'Main Warehouse', 1);
    SET @WarehouseFromId = SCOPE_IDENTITY();
END;

SELECT TOP 1 @WarehouseToId = Id
FROM dbo.Warehouse
WHERE BranchId = @BranchId AND Id <> @WarehouseFromId AND ISNULL(Active, 1) = 1
ORDER BY Id;

IF @WarehouseToId IS NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE BranchId = @BranchId AND Code = 'SIM2')
    BEGIN
        INSERT INTO dbo.Warehouse (BranchId, Code, Name, Active)
        VALUES (@BranchId, 'SIM2', N'Simulation Warehouse 2', 1);
    END;

    SELECT @WarehouseToId = Id
    FROM dbo.Warehouse
    WHERE BranchId = @BranchId AND Code = 'SIM2';
END;

SELECT TOP 1 @DepartmentId = Id
FROM dbo.Department
WHERE CompanyId = @CompanyId AND ISNULL(Active, 1) = 1
ORDER BY Id;

IF @DepartmentId IS NULL
BEGIN
    INSERT INTO dbo.Department (CompanyId, Code, Name, Active, CreateBy, CreateDate)
    VALUES (@CompanyId, 'PUR', N'Purchase', 1, @UserName, GETDATE());
    SET @DepartmentId = SCOPE_IDENTITY();
END;

DECLARE @CodeNumber bigint;
DECLARE @ProductCode varchar(30);
DECLARE @ProductId int;
DECLARE @VariantId int;
DECLARE @SeedCost decimal(18,4);
DECLARE @CostMethod nvarchar(5);

SET @CodeNumber = 6410000039;
WHILE @CodeNumber <= 6410000050
BEGIN
    SET @ProductCode = CONVERT(varchar(30), @CodeNumber);
    SET @SeedCost = 80 + ((@CodeNumber - 6410000039) * 2);
    SET @CostMethod = CASE WHEN (@CodeNumber % 2) = 0 THEN 'F' ELSE 'A' END;

    SELECT @ProductId = Id
    FROM dbo.Product
    WHERE CompanyId = @CompanyId AND Code = @ProductCode;

    IF @ProductId IS NULL
    BEGIN
        INSERT INTO dbo.Product
            (CompanyId, Code, Name, CategoryCode, Active, CreateBy, CreateDate, ModifyBy, ModifyDate)
        VALUES
            (@CompanyId, @ProductCode, N'Demo stock item ' + @ProductCode, 'STOCK', 1, @UserName, GETDATE(), @UserName, GETDATE());
        SET @ProductId = SCOPE_IDENTITY();
    END;

    SELECT @VariantId = Id
    FROM dbo.Product_Variant
    WHERE ProductId = @ProductId AND VariantCode = @ProductCode;

    IF @VariantId IS NULL
    BEGIN
        INSERT INTO dbo.Product_Variant
            (ProductId, VariantCode, VariantName, Barcode, UnitCode, MinUnitCode, BuyUnitCode, SaleUnitCode,
             ProductType, AverageCostMethod, VatType, CostPrice, SalePrice, GuidePrice, EmployeePrice, DriverPrice,
             SmallBuyPrice, WholesalePrice, VatRate, IsVat, ReorderPoint, MaxStock, IsSetProduct, LotBinTrk,
             CanEditPrice, Remark, Active, SortOrder)
        VALUES
            (@ProductId, @ProductCode, N'Demo stock item ' + @ProductCode, NULL, 'EA', 'EA', 'EA', 'EA',
             'PRODUCT', @CostMethod, 'V', @SeedCost, @SeedCost * 1.35, @SeedCost * 1.35, 0, 0,
             0, @SeedCost * 1.25, 7, 1, 20, 250, 0, 0, 0, N'Seeded stock demo', 1, 1);
    END
    ELSE
    BEGIN
        UPDATE dbo.Product_Variant
        SET AverageCostMethod = ISNULL(NULLIF(AverageCostMethod, ''), @CostMethod),
            CostPrice = CASE WHEN CostPrice <= 0 THEN @SeedCost ELSE CostPrice END,
            UnitCode = ISNULL(NULLIF(UnitCode, ''), 'EA'),
            Active = 1
        WHERE Id = @VariantId;
    END;

    SET @ProductId = NULL;
    SET @VariantId = NULL;
    SET @CodeNumber = @CodeNumber + 1;
END;

DECLARE @Variants table
(
    RowNo int IDENTITY(1,1) NOT NULL,
    ProductId int NOT NULL,
    ProductVariantId int NOT NULL,
    ProductCode varchar(30) NOT NULL,
    UnitCost decimal(18,4) NOT NULL
);

INSERT INTO @Variants (ProductId, ProductVariantId, ProductCode, UnitCost)
SELECT p.Id, v.Id, p.Code, CASE WHEN v.CostPrice > 0 THEN v.CostPrice ELSE 80 END
FROM dbo.Product p
INNER JOIN dbo.Product_Variant v ON v.ProductId = p.Id AND v.VariantCode = p.Code
WHERE p.CompanyId = @CompanyId
  AND p.Code BETWEEN '6410000039' AND '6410000050'
ORDER BY p.Code;

IF (SELECT COUNT(1) FROM @Variants) <> 12
BEGIN
    RAISERROR('Expected 12 product variants for codes 6410000039-6410000050.', 16, 1);
    ROLLBACK TRANSACTION;
    RETURN;
END;

/* Remove previous demo data only. */
DELETE FROM dbo.Stock_Cost_Layer WHERE SourceNo LIKE 'SIM2026-%';
DELETE FROM dbo.Stock_Ledger WHERE DocumentNo LIKE 'SIM2026-%';

DELETE grnl
FROM dbo.GoodsReceiveNoteLine grnl
INNER JOIN dbo.GoodsReceiveNote grn ON grn.Id = grnl.GoodsReceiveNoteId
WHERE grn.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.GoodsReceiveNote WHERE DocumentNo LIKE 'SIM2026-%';

DELETE pol
FROM dbo.PurchaseOrderLine pol
INNER JOIN dbo.PurchaseOrder po ON po.Id = pol.PurchaseOrderId
WHERE po.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.PurchaseOrder WHERE DocumentNo LIKE 'SIM2026-%';

DELETE prl
FROM dbo.PurchaseRequestLine prl
INNER JOIN dbo.PurchaseRequest pr ON pr.Id = prl.PurchaseRequestId
WHERE pr.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.PurchaseRequest WHERE DocumentNo LIKE 'SIM2026-%';

DELETE obl
FROM dbo.OpeningBalanceLine obl
INNER JOIN dbo.OpeningBalance ob ON ob.Id = obl.OpeningBalanceId
WHERE ob.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.OpeningBalance WHERE DocumentNo LIKE 'SIM2026-%';

DELETE sal
FROM dbo.StockAdjustmentLine sal
INNER JOIN dbo.StockAdjustment sa ON sa.Id = sal.StockAdjustmentId
WHERE sa.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.StockAdjustment WHERE DocumentNo LIKE 'SIM2026-%';

DELETE tnl
FROM dbo.TransferNoteLine tnl
INNER JOIN dbo.TransferNote tn ON tn.Id = tnl.TransferNoteId
WHERE tn.DocumentNo LIKE 'SIM2026-%';
DELETE FROM dbo.TransferNote WHERE DocumentNo LIKE 'SIM2026-%';

DELETE FROM dbo.ApprovalHistory WHERE DocumentType IN ('PR', 'PO') AND Remark LIKE 'SIM2026-%';

DECLARE @OpeningBalanceId int;
DECLARE @PurchaseRequestId int;
DECLARE @PurchaseOrderId1 int;
DECLARE @PurchaseOrderId2 int;
DECLARE @GoodsReceiveId1 int;
DECLARE @GoodsReceiveId2 int;
DECLARE @AdjustmentId int;
DECLARE @TransferId int;

INSERT INTO dbo.OpeningBalance
    (DocumentNo, CompanyId, BranchId, WarehouseId, OpeningDate, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
VALUES
    ('SIM2026-OB-0001', @CompanyId, @BranchId, @WarehouseFromId, '20260101', 'Confirmed',
     N'Demo opening balance for 6410000039-6410000050', @UserName, GETDATE(), @UserName, GETDATE());
SET @OpeningBalanceId = SCOPE_IDENTITY();

INSERT INTO dbo.OpeningBalanceLine (OpeningBalanceId, [LineNo], ProductVariantId, Quantity, UnitCost, Remark)
SELECT @OpeningBalanceId, RowNo, ProductVariantId, 100 + (RowNo * 5), UnitCost, N'Demo OB'
FROM @Variants;

INSERT INTO dbo.PurchaseRequest
    (DocumentNo, CompanyId, BranchId, DepartmentId, RequestDate, TotalAmount, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
SELECT 'SIM2026-PR-0001', @CompanyId, @BranchId, @DepartmentId, '20260105',
       SUM((30 + RowNo) * UnitCost), 'Approved',
       N'Demo PR for stock simulation', @UserName, GETDATE(), @UserName, GETDATE()
FROM @Variants;
SET @PurchaseRequestId = SCOPE_IDENTITY();

INSERT INTO dbo.PurchaseRequestLine (PurchaseRequestId, [LineNo], ProductVariantId, Quantity, EstimatedPrice, Remark)
SELECT @PurchaseRequestId, RowNo, ProductVariantId, 30 + RowNo, UnitCost, N'Demo PR line'
FROM @Variants;

INSERT INTO dbo.ApprovalHistory (DocumentType, DocumentId, EventType, FromStatus, ToStatus, UserName, Remark, CreateDate)
VALUES ('PR', @PurchaseRequestId, 'SeedApproved', 'Draft', 'Approved', @UserName, 'SIM2026-PR-0001', GETDATE());

INSERT INTO dbo.PurchaseOrder
    (DocumentNo, CompanyId, BranchId, DepartmentId, SupplierId, SourceType, PurchaseRequestId, OrderDate,
     TotalAmount, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
SELECT 'SIM2026-PO-0001', @CompanyId, @BranchId, @DepartmentId, @SupplierId, 'FromPR', @PurchaseRequestId, '20260107',
       SUM((30 + v.RowNo) * v.UnitCost), 'Approved',
       N'Demo PO from PR, part 1', @UserName, GETDATE(), @UserName, GETDATE()
FROM @Variants v
WHERE v.RowNo BETWEEN 1 AND 6;
SET @PurchaseOrderId1 = SCOPE_IDENTITY();

INSERT INTO dbo.PurchaseOrderLine (PurchaseOrderId, PurchaseRequestLineId, [LineNo], ProductVariantId, Quantity, UnitPrice, ReceivedQty, Remark)
SELECT @PurchaseOrderId1, prl.Id, v.RowNo, v.ProductVariantId, 30 + v.RowNo, v.UnitCost, 30 + v.RowNo, N'Demo PO line'
FROM @Variants v
INNER JOIN dbo.PurchaseRequestLine prl
    ON prl.PurchaseRequestId = @PurchaseRequestId AND prl.ProductVariantId = v.ProductVariantId
WHERE v.RowNo BETWEEN 1 AND 6;

INSERT INTO dbo.PurchaseOrder
    (DocumentNo, CompanyId, BranchId, DepartmentId, SupplierId, SourceType, PurchaseRequestId, OrderDate,
     TotalAmount, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
SELECT 'SIM2026-PO-0002', @CompanyId, @BranchId, @DepartmentId, @SupplierId, 'FromPR', @PurchaseRequestId, '20260108',
       SUM((30 + v.RowNo) * v.UnitCost), 'Approved',
       N'Demo PO from PR, part 2', @UserName, GETDATE(), @UserName, GETDATE()
FROM @Variants v
WHERE v.RowNo BETWEEN 7 AND 12;
SET @PurchaseOrderId2 = SCOPE_IDENTITY();

INSERT INTO dbo.PurchaseOrderLine (PurchaseOrderId, PurchaseRequestLineId, [LineNo], ProductVariantId, Quantity, UnitPrice, ReceivedQty, Remark)
SELECT @PurchaseOrderId2, prl.Id, v.RowNo - 6, v.ProductVariantId, 30 + v.RowNo, v.UnitCost, 30 + v.RowNo, N'Demo PO line'
FROM @Variants v
INNER JOIN dbo.PurchaseRequestLine prl
    ON prl.PurchaseRequestId = @PurchaseRequestId AND prl.ProductVariantId = v.ProductVariantId
WHERE v.RowNo BETWEEN 7 AND 12;

INSERT INTO dbo.ApprovalHistory (DocumentType, DocumentId, EventType, FromStatus, ToStatus, UserName, Remark, CreateDate)
VALUES
('PO', @PurchaseOrderId1, 'SeedApproved', 'Draft', 'Approved', @UserName, 'SIM2026-PO-0001', GETDATE()),
('PO', @PurchaseOrderId2, 'SeedApproved', 'Draft', 'Approved', @UserName, 'SIM2026-PO-0002', GETDATE());

INSERT INTO dbo.GoodsReceiveNote
    (DocumentNo, CompanyId, BranchId, DepartmentId, WarehouseId, PurchaseOrderId, ReceiveDate,
     TotalAmount, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
SELECT 'SIM2026-GRN-0001', @CompanyId, @BranchId, @DepartmentId, @WarehouseFromId, @PurchaseOrderId1, '20260110',
       SUM(pol.Quantity * (pol.UnitPrice + ((pol.[LineNo] % 3) * 1.25))), 'Confirmed',
       N'Demo GRN for PO 1', @UserName, GETDATE(), @UserName, GETDATE()
FROM dbo.PurchaseOrderLine pol
WHERE pol.PurchaseOrderId = @PurchaseOrderId1;
SET @GoodsReceiveId1 = SCOPE_IDENTITY();

INSERT INTO dbo.GoodsReceiveNoteLine (GoodsReceiveNoteId, PurchaseOrderLineId, [LineNo], ProductVariantId, Quantity, UnitCost, Remark)
SELECT @GoodsReceiveId1, pol.Id, pol.[LineNo], pol.ProductVariantId, pol.Quantity, pol.UnitPrice + ((pol.[LineNo] % 3) * 1.25), N'Demo GRN cost variance'
FROM dbo.PurchaseOrderLine pol
WHERE pol.PurchaseOrderId = @PurchaseOrderId1;

INSERT INTO dbo.GoodsReceiveNote
    (DocumentNo, CompanyId, BranchId, DepartmentId, WarehouseId, PurchaseOrderId, ReceiveDate,
     TotalAmount, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
SELECT 'SIM2026-GRN-0002', @CompanyId, @BranchId, @DepartmentId, @WarehouseFromId, @PurchaseOrderId2, '20260112',
       SUM(pol.Quantity * (pol.UnitPrice + ((pol.[LineNo] % 3) * 1.25))), 'Confirmed',
       N'Demo GRN for PO 2', @UserName, GETDATE(), @UserName, GETDATE()
FROM dbo.PurchaseOrderLine pol
WHERE pol.PurchaseOrderId = @PurchaseOrderId2;
SET @GoodsReceiveId2 = SCOPE_IDENTITY();

INSERT INTO dbo.GoodsReceiveNoteLine (GoodsReceiveNoteId, PurchaseOrderLineId, [LineNo], ProductVariantId, Quantity, UnitCost, Remark)
SELECT @GoodsReceiveId2, pol.Id, pol.[LineNo], pol.ProductVariantId, pol.Quantity, pol.UnitPrice + ((pol.[LineNo] % 3) * 1.25), N'Demo GRN cost variance'
FROM dbo.PurchaseOrderLine pol
WHERE pol.PurchaseOrderId = @PurchaseOrderId2;

INSERT INTO dbo.StockAdjustment
    (DocumentNo, CompanyId, BranchId, WarehouseId, AdjustmentDate, Status, Remark, CreateBy, CreateDate, ModifyBy, ModifyDate)
VALUES
    ('SIM2026-ADJ-0001', @CompanyId, @BranchId, @WarehouseFromId, '20260118', 'Confirmed',
     N'Demo stock count adjustment', @UserName, GETDATE(), @UserName, GETDATE());
SET @AdjustmentId = SCOPE_IDENTITY();

INSERT INTO dbo.StockAdjustmentLine (StockAdjustmentId, [LineNo], ProductVariantId, Quantity, UnitCost, Remark)
SELECT @AdjustmentId, RowNo, ProductVariantId,
       CASE WHEN RowNo % 3 = 0 THEN -2 ELSE 3 END,
       UnitCost,
       N'Demo ADJ line'
FROM @Variants;

INSERT INTO dbo.TransferNote
    (DocumentNo, CompanyId, BranchId, FromWarehouseId, ToWarehouseId, TransferDate, Status, Remark,
     ShipBy, ShipDate, ReceiveBy, ReceiveDate, CreateBy, CreateDate, ModifyBy, ModifyDate)
VALUES
    ('SIM2026-TRN-0001', @CompanyId, @BranchId, @WarehouseFromId, @WarehouseToId, '20260120', 'Received',
     N'Demo transfer to second warehouse', @UserName, GETDATE(), @UserName, GETDATE(), @UserName, GETDATE(), @UserName, GETDATE());
SET @TransferId = SCOPE_IDENTITY();

INSERT INTO dbo.TransferNoteLine (TransferNoteId, [LineNo], ProductVariantId, Quantity, ReceivedQuantity, UnitCost, Remark)
SELECT @TransferId, RowNo, ProductVariantId, 15, 15, UnitCost, N'Demo TRN line'
FROM @Variants;

/* Stock ledger and cost layers. */
INSERT INTO dbo.Stock_Ledger
    (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
     DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
SELECT @CompanyId, @WarehouseFromId, v.ProductId, v.ProductVariantId, @OpeningBalanceId, obl.Id,
       'SIM2026-OB-0001', 6, '20260101', obl.Quantity, 0, obl.UnitCost, GETDATE()
FROM dbo.OpeningBalanceLine obl
INNER JOIN @Variants v ON v.ProductVariantId = obl.ProductVariantId
WHERE obl.OpeningBalanceId = @OpeningBalanceId;

INSERT INTO dbo.Stock_Ledger
    (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
     DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
SELECT @CompanyId, @WarehouseFromId, v.ProductId, v.ProductVariantId, grn.Id, grnl.Id,
       grn.DocumentNo, 2, grn.ReceiveDate, grnl.Quantity, 0, grnl.UnitCost, GETDATE()
FROM dbo.GoodsReceiveNote grn
INNER JOIN dbo.GoodsReceiveNoteLine grnl ON grnl.GoodsReceiveNoteId = grn.Id
INNER JOIN @Variants v ON v.ProductVariantId = grnl.ProductVariantId
WHERE grn.Id IN (@GoodsReceiveId1, @GoodsReceiveId2);

INSERT INTO dbo.Stock_Ledger
    (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
     DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
SELECT @CompanyId, @WarehouseFromId, v.ProductId, v.ProductVariantId, @AdjustmentId, sal.Id,
       'SIM2026-ADJ-0001', 4, '20260118',
       CASE WHEN sal.Quantity > 0 THEN sal.Quantity ELSE 0 END,
       CASE WHEN sal.Quantity < 0 THEN ABS(sal.Quantity) ELSE 0 END,
       sal.UnitCost, GETDATE()
FROM dbo.StockAdjustmentLine sal
INNER JOIN @Variants v ON v.ProductVariantId = sal.ProductVariantId
WHERE sal.StockAdjustmentId = @AdjustmentId;

INSERT INTO dbo.Stock_Ledger
    (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
     DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
SELECT @CompanyId, @WarehouseFromId, v.ProductId, v.ProductVariantId, @TransferId, tnl.Id,
       'SIM2026-TRN-0001', 3, '20260120', 0, tnl.Quantity, tnl.UnitCost, GETDATE()
FROM dbo.TransferNoteLine tnl
INNER JOIN @Variants v ON v.ProductVariantId = tnl.ProductVariantId
WHERE tnl.TransferNoteId = @TransferId;

INSERT INTO dbo.Stock_Ledger
    (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
     DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
SELECT @CompanyId, @WarehouseToId, v.ProductId, v.ProductVariantId, @TransferId, tnl.Id,
       'SIM2026-TRN-0001', 3, '20260120', tnl.Quantity, 0, tnl.UnitCost, GETDATE()
FROM dbo.TransferNoteLine tnl
INNER JOIN @Variants v ON v.ProductVariantId = tnl.ProductVariantId
WHERE tnl.TransferNoteId = @TransferId;

/* Monthly movement from Feb-Dec 2026, including POS sales. */
DECLARE @Month int;
DECLARE @MonthText varchar(2);
DECLARE @DocMonth varchar(6);
DECLARE @MonthStart datetime;

SET @Month = 2;
WHILE @Month <= 12
BEGIN
    SET @MonthText = RIGHT('00' + CONVERT(varchar(2), @Month), 2);
    SET @DocMonth = '2026' + @MonthText;
    SET @MonthStart = DATEADD(month, @Month - 1, '20260101');

    INSERT INTO dbo.Stock_Ledger
        (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
         DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
    SELECT @CompanyId,
           @WarehouseFromId,
           v.ProductId,
           v.ProductVariantId,
           20260000 + (@Month * 100) + v.RowNo,
           202600000 + (@Month * 1000) + v.RowNo,
           'SIM2026-GRN-' + @DocMonth + '-' + RIGHT('00' + CONVERT(varchar(2), v.RowNo), 2),
           2,
           DATEADD(day, 4, @MonthStart),
           12 + @Month + (v.RowNo % 5),
           0,
           v.UnitCost + (@Month * 1.25) + ((v.RowNo % 4) * 0.85),
           GETDATE()
    FROM @Variants v;

    INSERT INTO dbo.Stock_Ledger
        (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
         DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
    SELECT @CompanyId,
           @WarehouseFromId,
           v.ProductId,
           v.ProductVariantId,
           20261000 + (@Month * 100) + v.RowNo,
           202610000 + (@Month * 1000) + v.RowNo,
           'SIM2026-ADJ-' + @DocMonth + '-' + RIGHT('00' + CONVERT(varchar(2), v.RowNo), 2),
           4,
           DATEADD(day, 11, @MonthStart),
           CASE WHEN (v.RowNo + @Month) % 4 = 0 THEN 0 ELSE 2 END,
           CASE WHEN (v.RowNo + @Month) % 4 = 0 THEN 1 ELSE 0 END,
           v.UnitCost + (@Month * 1.25),
           GETDATE()
    FROM @Variants v;

    INSERT INTO dbo.Stock_Ledger
        (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
         DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
    SELECT @CompanyId,
           @WarehouseFromId,
           v.ProductId,
           v.ProductVariantId,
           20262000 + (@Month * 100) + v.RowNo,
           202620000 + (@Month * 1000) + v.RowNo,
           'SIM2026-TRN-' + @DocMonth + '-' + RIGHT('00' + CONVERT(varchar(2), v.RowNo), 2),
           3,
           DATEADD(day, 17, @MonthStart),
           0,
           4,
           v.UnitCost + (@Month * 1.25),
           GETDATE()
    FROM @Variants v;

    INSERT INTO dbo.Stock_Ledger
        (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
         DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
    SELECT @CompanyId,
           @WarehouseToId,
           v.ProductId,
           v.ProductVariantId,
           20263000 + (@Month * 100) + v.RowNo,
           202630000 + (@Month * 1000) + v.RowNo,
           'SIM2026-TRN-' + @DocMonth + '-' + RIGHT('00' + CONVERT(varchar(2), v.RowNo), 2),
           3,
           DATEADD(day, 17, @MonthStart),
           4,
           0,
           v.UnitCost + (@Month * 1.25),
           GETDATE()
    FROM @Variants v;

    INSERT INTO dbo.Stock_Ledger
        (CompanyId, WarehouseId, ProductId, ProductVariantId, DocumentId, DocumentLineId, DocumentNo, Type,
         DocumentDate, QuantityIn, QuantityOut, UnitCost, PostedAt)
    SELECT @CompanyId,
           @WarehouseFromId,
           v.ProductId,
           v.ProductVariantId,
           20264000 + (@Month * 100) + v.RowNo,
           202640000 + (@Month * 1000) + v.RowNo,
           'SIM2026-POS-' + @DocMonth + '-' + RIGHT('00' + CONVERT(varchar(2), v.RowNo), 2),
           7,
           DATEADD(day, 24, @MonthStart),
           0,
           6 + (v.RowNo % 4),
           v.UnitCost + (@Month * 1.25),
           GETDATE()
    FROM @Variants v;

    SET @Month = @Month + 1;
END;

INSERT INTO dbo.Stock_Cost_Layer
    (CompanyId, WarehouseId, ProductId, ProductVariantId, SourceType, SourceId, SourceLineId, SourceNo,
     ReceiveDate, QuantityIn, QuantityRemaining, UnitCost, LotNo, Active, CreateDate)
SELECT @CompanyId, sl.WarehouseId, sl.ProductId, sl.ProductVariantId,
       CASE sl.Type WHEN 6 THEN 'OB' WHEN 2 THEN 'GRN' WHEN 4 THEN 'ADJ' WHEN 3 THEN 'TRN' WHEN 7 THEN 'POS' ELSE 'STK' END,
       sl.DocumentId, sl.DocumentLineId, sl.DocumentNo, sl.DocumentDate,
       sl.QuantityIn, sl.QuantityIn, sl.UnitCost, NULL, 1, GETDATE()
FROM dbo.Stock_Ledger sl
WHERE sl.DocumentNo LIKE 'SIM2026-%'
  AND sl.QuantityIn > 0
  AND NOT EXISTS (
      SELECT 1
      FROM dbo.Stock_Cost_Layer scl
      WHERE scl.SourceType = CASE sl.Type WHEN 6 THEN 'OB' WHEN 2 THEN 'GRN' WHEN 4 THEN 'ADJ' WHEN 3 THEN 'TRN' WHEN 7 THEN 'POS' ELSE 'STK' END
        AND scl.SourceLineId = sl.DocumentLineId
  );

/* Rebuild stock balance for the affected product variants and warehouses. */
DELETE sb
FROM dbo.Stock_Balance sb
INNER JOIN @Variants v ON v.ProductVariantId = sb.ProductVariantId
WHERE sb.CompanyId = @CompanyId
  AND sb.WarehouseId IN (@WarehouseFromId, @WarehouseToId);

INSERT INTO dbo.Stock_Balance (CompanyId, WarehouseId, ProductId, ProductVariantId, Quantity, AverageCost)
SELECT sl.CompanyId,
       sl.WarehouseId,
       sl.ProductId,
       sl.ProductVariantId,
       SUM(sl.QuantityIn - sl.QuantityOut) AS Quantity,
       CASE
           WHEN SUM(CASE WHEN sl.QuantityIn > 0 THEN sl.QuantityIn ELSE 0 END) > 0
           THEN SUM(CASE WHEN sl.QuantityIn > 0 THEN sl.QuantityIn * sl.UnitCost ELSE 0 END)
                / SUM(CASE WHEN sl.QuantityIn > 0 THEN sl.QuantityIn ELSE 0 END)
           ELSE MAX(sl.UnitCost)
       END AS AverageCost
FROM dbo.Stock_Ledger sl
INNER JOIN @Variants v ON v.ProductVariantId = sl.ProductVariantId
WHERE sl.CompanyId = @CompanyId
  AND sl.WarehouseId IN (@WarehouseFromId, @WarehouseToId)
GROUP BY sl.CompanyId, sl.WarehouseId, sl.ProductId, sl.ProductVariantId
HAVING SUM(sl.QuantityIn - sl.QuantityOut) <> 0;

COMMIT TRANSACTION;

SELECT 'Seed completed' AS Result,
       @CompanyId AS CompanyId,
       @BranchId AS BranchId,
       @WarehouseFromId AS FromWarehouseId,
       @WarehouseToId AS ToWarehouseId,
       @DepartmentId AS DepartmentId;

SELECT p.Code AS ProductCode,
       w.Code AS WarehouseCode,
       sb.Quantity,
       sb.AverageCost
FROM dbo.Stock_Balance sb
INNER JOIN dbo.Product p ON p.Id = sb.ProductId
INNER JOIN dbo.Warehouse w ON w.Id = sb.WarehouseId
WHERE sb.CompanyId = @CompanyId
  AND p.Code BETWEEN '6410000039' AND '6410000050'
  AND sb.WarehouseId IN (@WarehouseFromId, @WarehouseToId)
ORDER BY p.Code, w.Code;
