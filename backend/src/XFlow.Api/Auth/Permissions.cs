using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Caching.Memory;
using XFlow.Api.Data;

namespace XFlow.Api.Auth;

public static class Perms
{
    public const string ContentView = "content.view";
    public const string ContentEdit = "content.edit";
    public const string ContentPublish = "content.publish";
    public const string ContentDelete = "content.delete";
    public const string MediaManage = "media.manage";
    public const string MenusManage = "menus.manage";
    public const string LeadsView = "leads.view";
    public const string LeadsManage = "leads.manage";
    public const string UsersManage = "users.manage";
    public const string RolesManage = "roles.manage";
    public const string SettingsManage = "settings.manage";
    public const string SeoManage = "seo.manage";
    public const string LanguagesManage = "languages.manage";
    public const string AuditView = "audit.view";

    public static readonly string[] All =
    [
        ContentView, ContentEdit, ContentPublish, ContentDelete, MediaManage, MenusManage, LeadsView, LeadsManage,
        UsersManage, RolesManage, SettingsManage, SeoManage, LanguagesManage, AuditView,
    ];

    public static readonly Dictionary<string, string[]> DefaultRoles = new()
    {
        ["super_admin"] = ["*"],
        ["marketing_admin"] =
        [
            ContentView, ContentEdit, ContentPublish, ContentDelete, MediaManage, MenusManage, LeadsView, LeadsManage,
            SettingsManage, SeoManage, LanguagesManage, AuditView,
        ],
        ["content_editor"] = [ContentView, ContentEdit, MediaManage],
        ["sales"] = [ContentView, LeadsView, LeadsManage],
        ["viewer"] = [ContentView, LeadsView],
    };
}

public static class ClaimsExt
{
    public static int? UserId(this ClaimsPrincipal p) =>
        int.TryParse(p.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
    public static string? Email(this ClaimsPrincipal p) => p.FindFirstValue(ClaimTypes.Email);
}

public sealed record UserAccess(int Id, string Email, string FullName, string RoleKey, bool IsActive, Guid SecurityStamp, HashSet<string> Permissions)
{
    public bool Has(string perm) => Permissions.Contains("*") || Permissions.Contains(perm);
}

public sealed class AccessService(Db db, IMemoryCache cache)
{
    public void Invalidate(int userId) => cache.Remove($"access:{userId}");
    public void InvalidateAll() { if (cache is MemoryCache mc) mc.Clear(); }

    public async Task<UserAccess?> GetAsync(int userId)
    {
        return await cache.GetOrCreateAsync($"access:{userId}", async e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30);
            await using var c = await db.OpenAsync();
            var row = await c.QuerySingleOrDefaultAsync<(int Id, string Email, string FullName, string RoleKey, bool IsActive, Guid SecurityStamp, string Permissions)>(
                "SELECT u.Id, u.Email, u.FullName, u.RoleKey, u.IsActive, u.SecurityStamp, r.Permissions FROM Users u JOIN Roles r ON r.RoleKey = u.RoleKey WHERE u.Id = @userId",
                new { userId });
            if (row.Id == 0) return null;
            var perms = row.Permissions.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToHashSet();
            return new UserAccess(row.Id, row.Email, row.FullName, row.RoleKey, row.IsActive, row.SecurityStamp, perms);
        });
    }
}

public sealed class PermissionRequirement(string permission) : IAuthorizationRequirement
{
    public string Permission { get; } = permission;
}

public sealed class PermissionHandler(AccessService access) : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        var id = context.User.UserId();
        if (id is null) return;
        var a = await access.GetAsync(id.Value);
        if (a is { IsActive: true } && a.Has(requirement.Permission)) context.Succeed(requirement);
    }
}
