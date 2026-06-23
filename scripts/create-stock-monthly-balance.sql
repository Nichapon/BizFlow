IF OBJECT_ID('dbo.Stock_Monthly_Balance', 'U') IS NULL
CREATE TABLE dbo.Stock_Monthly_Balance (
    Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Stock_Monthly_Balance PRIMARY KEY,
    CompanyId int NOT NULL,
    BranchId int NULL,
    WarehouseId int NOT NULL,
    ProductId int NOT NULL,
    ProductVariantId int NOT NULL,
    PeriodYear int NOT NULL,
    PeriodMonth int NOT NULL,
    PeriodEndDate date NOT NULL,
    Quantity decimal(18,4) NOT NULL CONSTRAINT DF_Stock_Monthly_Balance_Qty DEFAULT(0),
    Amount decimal(18,4) NOT NULL CONSTRAINT DF_Stock_Monthly_Balance_Amount DEFAULT(0),
    UnitCost decimal(18,4) NOT NULL CONSTRAINT DF_Stock_Monthly_Balance_Cost DEFAULT(0),
    ReCostBatchId int NULL,
    CreateBy nvarchar(100) NULL,
    CreateDate datetime2 NOT NULL CONSTRAINT DF_Stock_Monthly_Balance_CreateDate DEFAULT(GETDATE()),
    ModifyBy nvarchar(100) NULL,
    ModifyDate datetime2 NULL
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Stock_Monthly_Balance' AND object_id = OBJECT_ID('dbo.Stock_Monthly_Balance'))
    CREATE UNIQUE INDEX UQ_Stock_Monthly_Balance ON dbo.Stock_Monthly_Balance (CompanyId, WarehouseId, ProductVariantId, PeriodYear, PeriodMonth);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Stock_Monthly_Balance_Period' AND object_id = OBJECT_ID('dbo.Stock_Monthly_Balance'))
    CREATE INDEX IX_Stock_Monthly_Balance_Period ON dbo.Stock_Monthly_Balance (CompanyId, PeriodYear, PeriodMonth);
