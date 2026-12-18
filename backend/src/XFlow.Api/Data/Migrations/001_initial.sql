-- xFlow AI website - initial schema
CREATE TABLE Roles (
    RoleKey      NVARCHAR(50)  NOT NULL PRIMARY KEY,
    NameVi       NVARCHAR(100) NOT NULL,
    NameEn       NVARCHAR(100) NOT NULL,
    Permissions  NVARCHAR(MAX) NOT NULL DEFAULT '',
    IsSystem     BIT NOT NULL DEFAULT 0,
    SortOrder    INT NOT NULL DEFAULT 0
);

CREATE TABLE Users (
    Id               INT IDENTITY(1,1) PRIMARY KEY,
    Email            NVARCHAR(256) NOT NULL,
    FullName         NVARCHAR(200) NOT NULL,
    PasswordHash     NVARCHAR(500) NOT NULL,
    RoleKey          NVARCHAR(50)  NOT NULL REFERENCES Roles(RoleKey),
    IsActive         BIT NOT NULL DEFAULT 1,
    FailedLoginCount INT NOT NULL DEFAULT 0,
    LockoutEnd       DATETIME2 NULL,
    LastLoginAt      DATETIME2 NULL,
    PreferredLang    NVARCHAR(5) NOT NULL DEFAULT 'vi',
    SecurityStamp    UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
    CreatedAt        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE UNIQUE INDEX UX_Users_Email ON Users(Email);

CREATE TABLE Categories (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    [Key]     NVARCHAR(100) NOT NULL,
    SortOrder INT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX UX_Categories_Key ON Categories([Key]);

CREATE TABLE CategoryTranslations (
    CategoryId  INT NOT NULL REFERENCES Categories(Id) ON DELETE CASCADE,
    Lang        NVARCHAR(5) NOT NULL,
    Name        NVARCHAR(200) NOT NULL,
    Slug        NVARCHAR(200) NOT NULL,
    Description NVARCHAR(1000) NULL,
    PRIMARY KEY (CategoryId, Lang)
);
CREATE UNIQUE INDEX UX_CategoryTranslations_Slug ON CategoryTranslations(Lang, Slug);

CREATE TABLE Authors (
    Id      INT IDENTITY(1,1) PRIMARY KEY,
    Name    NVARCHAR(200) NOT NULL,
    Avatar  NVARCHAR(500) NULL
);

CREATE TABLE AuthorTranslations (
    AuthorId INT NOT NULL REFERENCES Authors(Id) ON DELETE CASCADE,
    Lang     NVARCHAR(5) NOT NULL,
    JobTitle NVARCHAR(200) NULL,
    Bio      NVARCHAR(2000) NULL,
    PRIMARY KEY (AuthorId, Lang)
);

-- Generic translatable content: page | product | solution | industry | project | post
CREATE TABLE ContentItems (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Type            NVARCHAR(30)  NOT NULL,
    [Key]           NVARCHAR(100) NULL,
    SortOrder       INT NOT NULL DEFAULT 0,
    Icon            NVARCHAR(50)  NULL,
    Color           NVARCHAR(20)  NULL,
    CoverImage      NVARCHAR(500) NULL,
    Visual          NVARCHAR(50)  NULL,
    IsDemo          BIT NOT NULL DEFAULT 0,
    IsSystem        BIT NOT NULL DEFAULT 0,
    IsFeatured      BIT NOT NULL DEFAULT 0,
    PostKind        NVARCHAR(20)  NULL,
    CategoryId      INT NULL REFERENCES Categories(Id),
    AuthorId        INT NULL REFERENCES Authors(Id),
    RelatedKeys     NVARCHAR(500) NULL,
    IsDeleted       BIT NOT NULL DEFAULT 0,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CreatedBy       INT NULL,
    UpdatedBy       INT NULL
);
CREATE INDEX IX_ContentItems_Type ON ContentItems(Type, IsDeleted, SortOrder);
CREATE UNIQUE INDEX UX_ContentItems_TypeKey ON ContentItems(Type, [Key]) WHERE [Key] IS NOT NULL;

CREATE TABLE ContentTranslations (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    ContentId       INT NOT NULL REFERENCES ContentItems(Id) ON DELETE CASCADE,
    ContentType     NVARCHAR(30)  NOT NULL,
    Lang            NVARCHAR(5)   NOT NULL,
    Slug            NVARCHAR(200) NOT NULL,
    Title           NVARCHAR(300) NOT NULL,
    Subtitle        NVARCHAR(300) NULL,
    Summary         NVARCHAR(1500) NULL,
    Body            NVARCHAR(MAX) NULL,
    Sections        NVARCHAR(MAX) NULL,
    Tags            NVARCHAR(500) NULL,
    SeoTitle        NVARCHAR(300) NULL,
    SeoDescription  NVARCHAR(500) NULL,
    CanonicalUrl    NVARCHAR(500) NULL,
    OgImage         NVARCHAR(500) NULL,
    NoIndex         BIT NOT NULL DEFAULT 0,
    Status          NVARCHAR(20) NOT NULL DEFAULT 'draft',
    PublishAt       DATETIME2 NULL,
    PublishedAt     DATETIME2 NULL,
    UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedBy       INT NULL
);
CREATE UNIQUE INDEX UX_ContentTranslations_ContentLang ON ContentTranslations(ContentId, Lang);
CREATE UNIQUE INDEX UX_ContentTranslations_Slug ON ContentTranslations(Lang, ContentType, Slug);

CREATE TABLE ContentVersions (
    Id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    ContentId  INT NOT NULL REFERENCES ContentItems(Id) ON DELETE CASCADE,
    Lang       NVARCHAR(5) NOT NULL,
    Snapshot   NVARCHAR(MAX) NOT NULL,
    Note       NVARCHAR(300) NULL,
    CreatedAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CreatedBy  INT NULL
);
CREATE INDEX IX_ContentVersions_Content ON ContentVersions(ContentId, Lang, CreatedAt DESC);

CREATE TABLE Menus (
    Location   NVARCHAR(30) NOT NULL,
    Lang       NVARCHAR(5)  NOT NULL,
    Items      NVARCHAR(MAX) NOT NULL,
    UpdatedAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedBy  INT NULL,
    PRIMARY KEY (Location, Lang)
);

CREATE TABLE Settings (
    [Key]      NVARCHAR(100) NOT NULL PRIMARY KEY,
    Value      NVARCHAR(MAX) NULL,
    IsPublic   BIT NOT NULL DEFAULT 0,
    UpdatedAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedBy  INT NULL
);

CREATE TABLE UiTranslations (
    [Key]  NVARCHAR(200) NOT NULL,
    Lang   NVARCHAR(5)   NOT NULL,
    Value  NVARCHAR(2000) NOT NULL,
    PRIMARY KEY ([Key], Lang)
);

CREATE TABLE Media (
    Id            INT IDENTITY(1,1) PRIMARY KEY,
    FileName      NVARCHAR(300) NOT NULL,
    OriginalName  NVARCHAR(300) NOT NULL,
    ContentType   NVARCHAR(100) NOT NULL,
    Size          BIGINT NOT NULL,
    Width         INT NULL,
    Height        INT NULL,
    Url           NVARCHAR(500) NOT NULL,
    Variants      NVARCHAR(MAX) NULL,
    AltVi         NVARCHAR(300) NULL,
    AltEn         NVARCHAR(300) NULL,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CreatedBy     INT NULL
);

CREATE TABLE Leads (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Code            NVARCHAR(30)  NOT NULL,
    Type            NVARCHAR(30)  NOT NULL,
    Status          NVARCHAR(30)  NOT NULL DEFAULT 'new',
    FullName        NVARCHAR(200) NOT NULL,
    JobTitle        NVARCHAR(200) NULL,
    Company         NVARCHAR(300) NULL,
    Website         NVARCHAR(300) NULL,
    Email           NVARCHAR(256) NOT NULL,
    Phone           NVARCHAR(50)  NULL,
    Industry        NVARCHAR(100) NULL,
    CompanySize     NVARCHAR(50)  NULL,
    ProductKey      NVARCHAR(100) NULL,
    SystemTypes     NVARCHAR(500) NULL,
    Message         NVARCHAR(MAX) NULL,
    CurrentSoftware NVARCHAR(1000) NULL,
    Budget          NVARCHAR(100) NULL,
    Timeline        NVARCHAR(100) NULL,
    Lang            NVARCHAR(5)   NOT NULL DEFAULT 'vi',
    SourcePage      NVARCHAR(500) NULL,
    Referrer        NVARCHAR(500) NULL,
    UtmSource       NVARCHAR(200) NULL,
    UtmMedium       NVARCHAR(200) NULL,
    UtmCampaign     NVARCHAR(200) NULL,
    AssignedToId    INT NULL REFERENCES Users(Id),
    IpHash          NVARCHAR(100) NULL,
    UserAgent       NVARCHAR(500) NULL,
    ConsentAt       DATETIME2 NULL,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE UNIQUE INDEX UX_Leads_Code ON Leads(Code);
CREATE INDEX IX_Leads_Created ON Leads(CreatedAt DESC);
CREATE INDEX IX_Leads_Status ON Leads(Status, Type);

CREATE TABLE LeadActivities (
    Id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    LeadId     INT NOT NULL REFERENCES Leads(Id) ON DELETE CASCADE,
    Type       NVARCHAR(30) NOT NULL,
    Content    NVARCHAR(MAX) NULL,
    UserId     INT NULL,
    CreatedAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_LeadActivities_Lead ON LeadActivities(LeadId, CreatedAt DESC);

CREATE TABLE LeadAttachments (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    LeadId       INT NOT NULL REFERENCES Leads(Id) ON DELETE CASCADE,
    OriginalName NVARCHAR(300) NOT NULL,
    StoredName   NVARCHAR(300) NOT NULL,
    ContentType  NVARCHAR(100) NOT NULL,
    Size         BIGINT NOT NULL,
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE DemoBookings (
    Id                INT IDENTITY(1,1) PRIMARY KEY,
    LeadId            INT NOT NULL REFERENCES Leads(Id) ON DELETE CASCADE,
    PreferredDate     DATE NULL,
    PreferredTimeSlot NVARCHAR(50) NULL,
    ScheduledAt       DATETIME2 NULL,
    MeetingLink       NVARCHAR(500) NULL,
    Status            NVARCHAR(30) NOT NULL DEFAULT 'requested',
    Notes             NVARCHAR(2000) NULL,
    UpdatedAt         DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE UNIQUE INDEX UX_DemoBookings_Lead ON DemoBookings(LeadId);

CREATE TABLE OutboxMessages (
    Id            BIGINT IDENTITY(1,1) PRIMARY KEY,
    Channel       NVARCHAR(20) NOT NULL,
    Payload       NVARCHAR(MAX) NOT NULL,
    Status        NVARCHAR(20) NOT NULL DEFAULT 'pending',
    Attempts      INT NOT NULL DEFAULT 0,
    LastError     NVARCHAR(2000) NULL,
    NextAttemptAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    LeadId        INT NULL,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ProcessedAt   DATETIME2 NULL
);
CREATE INDEX IX_Outbox_Pending ON OutboxMessages(Status, NextAttemptAt);

CREATE TABLE AuditLogs (
    Id          BIGINT IDENTITY(1,1) PRIMARY KEY,
    UserId      INT NULL,
    UserEmail   NVARCHAR(256) NULL,
    Action      NVARCHAR(100) NOT NULL,
    EntityType  NVARCHAR(50)  NULL,
    EntityId    NVARCHAR(100) NULL,
    Details     NVARCHAR(MAX) NULL,
    Ip          NVARCHAR(100) NULL,
    CreatedAt   DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_AuditLogs_Created ON AuditLogs(CreatedAt DESC);
