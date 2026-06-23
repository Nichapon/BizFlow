IF OBJECT_ID('dbo.Branch', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.Branch', 'CostCalculateMode') IS NULL
BEGIN
    ALTER TABLE dbo.Branch
    ADD CostCalculateMode varchar(20) NOT NULL
        CONSTRAINT DF_Branch_CostCalculateMode DEFAULT('WAREHOUSE');
END;

UPDATE dbo.Branch
SET CostCalculateMode = 'WAREHOUSE'
WHERE CostCalculateMode IS NULL OR LTRIM(RTRIM(CostCalculateMode)) = '';
