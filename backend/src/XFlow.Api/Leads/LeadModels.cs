namespace XFlow.Api.Leads;

public static class LeadTypes
{
    public static readonly string[] All =
        ["consultation", "demo", "quote", "custom_software", "erp_consulting", "ai_consulting", "contact", "career"];
}

public static class LeadStatuses
{
    public static readonly string[] All = ["new", "contacted", "qualified", "proposal", "won", "lost", "spam"];
}

public static class DemoStatuses
{
    public static readonly string[] All = ["requested", "confirmed", "completed", "cancelled", "no_show"];
}

public static class LeadOptions
{
    public static readonly string[] SystemTypes =
        ["erp", "crm", "hrm", "bpm", "dms", "wms", "mes", "bi", "ai", "industry", "other"];
    public static readonly string[] CompanySizes = ["1-50", "51-200", "201-500", "501-1000", "1000+"];
    public static readonly string[] Timelines = ["asap", "1-3m", "3-6m", "6m+", "undecided"];
    public static readonly string[] Budgets = ["lt500m", "500m-1b", "1b-3b", "3b-10b", "gt10b", "undecided"];
    public static readonly string[] Industries =
        ["construction", "real-estate", "manufacturing", "logistics", "retail", "education", "healthcare", "hospitality", "professional-services", "multi-industry", "other"];
    public static readonly string[] TimeSlots = ["morning", "afternoon", "evening"];
    public static readonly string[] Products = ["hronline", "conbase", "landbase", "crmlogistics"];
}

public sealed class LeadInput
{
    public string Type { get; set; } = "consultation";
    public string? FullName { get; set; }
    public string? JobTitle { get; set; }
    public string? Company { get; set; }
    public string? Website { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Industry { get; set; }
    public string? CompanySize { get; set; }
    public string? ProductKey { get; set; }
    public List<string> SystemTypes { get; set; } = [];
    public string? Message { get; set; }
    public string? CurrentSoftware { get; set; }
    public string? Budget { get; set; }
    public string? Timeline { get; set; }
    public string? PreferredDate { get; set; }
    public string? PreferredTimeSlot { get; set; }
    public string Lang { get; set; } = "vi";
    public string? SourcePage { get; set; }
    public string? Referrer { get; set; }
    public string? UtmSource { get; set; }
    public string? UtmMedium { get; set; }
    public string? UtmCampaign { get; set; }
    public bool Consent { get; set; }
    public string? Honeypot { get; set; }
    public long? RenderedAt { get; set; }
}

public sealed class Lead
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Type { get; set; } = "";
    public string Status { get; set; } = "";
    public string FullName { get; set; } = "";
    public string? JobTitle { get; set; }
    public string? Company { get; set; }
    public string? Website { get; set; }
    public string Email { get; set; } = "";
    public string? Phone { get; set; }
    public string? Industry { get; set; }
    public string? CompanySize { get; set; }
    public string? ProductKey { get; set; }
    public string? SystemTypes { get; set; }
    public string? Message { get; set; }
    public string? CurrentSoftware { get; set; }
    public string? Budget { get; set; }
    public string? Timeline { get; set; }
    public string Lang { get; set; } = "vi";
    public string? SourcePage { get; set; }
    public string? Referrer { get; set; }
    public string? UtmSource { get; set; }
    public string? UtmMedium { get; set; }
    public string? UtmCampaign { get; set; }
    public int? AssignedToId { get; set; }
    public string? AssignedToName { get; set; }
    public DateTime? ConsentAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
