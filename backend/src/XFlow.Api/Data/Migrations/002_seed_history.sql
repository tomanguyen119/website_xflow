-- Tracks which seed items (pages, products, posts, ...) have already been inserted,
-- so new seed content can be added to existing installs without re-creating items
-- that editors have since changed or deleted in the CMS.
CREATE TABLE SeedHistory (
    SeedKey   NVARCHAR(300) NOT NULL PRIMARY KEY,
    SeededAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
