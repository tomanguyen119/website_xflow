using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using XFlow.Api.Data;
using XFlow.Api.Infrastructure;

namespace XFlow.Api.Auth;

public sealed record LoginRequest(string? Email, string? Password);
public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);

public sealed class AppUser { }

public static class PasswordPolicy
{
    public static string? Validate(string? pw)
    {
        if (string.IsNullOrEmpty(pw) || pw.Length < 10) return "password_too_short";
        if (!pw.Any(char.IsUpper) || !pw.Any(char.IsLower) || !pw.Any(char.IsDigit)) return "password_too_weak";
        return null;
    }
}

public static class AuthEndpoints
{
    private const int MaxFailed = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    public static void Map(WebApplication app)
    {
        var g = app.MapGroup("/api/auth");

        g.MapGet("/csrf", (HttpContext ctx, IAntiforgery af) =>
        {
            var tokens = af.GetAndStoreTokens(ctx);
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.Ok(new { token = tokens.RequestToken });
        });

        g.MapPost("/login", async (LoginRequest req, HttpContext ctx, Db db, AuditService audit, AccessService access) =>
        {
            if (string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrEmpty(req.Password))
                return Results.BadRequest(new { error = "invalid_credentials" });
            await using var c = await db.OpenAsync();
            var user = await c.QuerySingleOrDefaultAsync<(int Id, string Email, string FullName, string PasswordHash, bool IsActive, int FailedLoginCount, DateTime? LockoutEnd, Guid SecurityStamp)>(
                "SELECT Id, Email, FullName, PasswordHash, IsActive, FailedLoginCount, LockoutEnd, SecurityStamp FROM Users WHERE Email = @Email",
                new { Email = req.Email.Trim().ToLowerInvariant() });
            var hasher = new PasswordHasher<AppUser>();
            if (user.Id == 0)
            {
                hasher.HashPassword(new AppUser(), req.Password); // constant-ish time
                await audit.LogAsync("auth.login_failed", "user", null, new { email = req.Email });
                return Results.BadRequest(new { error = "invalid_credentials" });
            }
            if (user.LockoutEnd is { } le && le > DateTime.UtcNow)
                return Results.BadRequest(new { error = "locked_out" });
            if (!user.IsActive)
                return Results.BadRequest(new { error = "invalid_credentials" });

            var result = hasher.VerifyHashedPassword(new AppUser(), user.PasswordHash, req.Password);
            if (result == PasswordVerificationResult.Failed)
            {
                var failed = user.FailedLoginCount + 1;
                await c.ExecuteAsync("UPDATE Users SET FailedLoginCount = @failed, LockoutEnd = @lockout WHERE Id = @Id",
                    new { failed = failed >= MaxFailed ? 0 : failed, lockout = failed >= MaxFailed ? DateTime.UtcNow.Add(LockoutDuration) : (DateTime?)null, user.Id });
                await audit.LogAsync("auth.login_failed", "user", user.Id, new { email = user.Email });
                return Results.BadRequest(new { error = failed >= MaxFailed ? "locked_out" : "invalid_credentials" });
            }
            if (result == PasswordVerificationResult.SuccessRehashNeeded)
                await c.ExecuteAsync("UPDATE Users SET PasswordHash = @h WHERE Id = @Id", new { h = hasher.HashPassword(new AppUser(), req.Password), user.Id });
            await c.ExecuteAsync("UPDATE Users SET FailedLoginCount = 0, LockoutEnd = NULL, LastLoginAt = SYSUTCDATETIME() WHERE Id = @Id", new { user.Id });

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new(ClaimTypes.Email, user.Email),
                new(ClaimTypes.Name, user.FullName),
                new("stamp", user.SecurityStamp.ToString()),
            };
            var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
            await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal, new AuthenticationProperties { IsPersistent = false });
            ctx.User = principal;
            await audit.LogAsync("auth.login", "user", user.Id);
            access.Invalidate(user.Id);
            return Results.Ok(await MeAsync(user.Id, access));
        }).RequireRateLimiting("login");

        g.MapPost("/logout", async (HttpContext ctx, AuditService audit) =>
        {
            await audit.LogAsync("auth.logout");
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok();
        });

        g.MapGet("/me", async (HttpContext ctx, AccessService access) =>
        {
            var id = ctx.User.UserId();
            if (id is null) return Results.Unauthorized();
            var me = await MeAsync(id.Value, access);
            return me is null ? Results.Unauthorized() : Results.Ok(me);
        });

        g.MapPost("/change-password", async (ChangePasswordRequest req, HttpContext ctx, Db db, AuditService audit, AccessService access) =>
        {
            var id = ctx.User.UserId();
            if (id is null) return Results.Unauthorized();
            var err = PasswordPolicy.Validate(req.NewPassword);
            if (err is not null) return Results.BadRequest(new { error = err });
            await using var c = await db.OpenAsync();
            var hash = await c.ExecuteScalarAsync<string>("SELECT PasswordHash FROM Users WHERE Id = @id", new { id });
            var hasher = new PasswordHasher<AppUser>();
            if (hash is null || hasher.VerifyHashedPassword(new AppUser(), hash, req.CurrentPassword ?? "") == PasswordVerificationResult.Failed)
                return Results.BadRequest(new { error = "invalid_current_password" });
            var newStamp = Guid.NewGuid();
            await c.ExecuteAsync("UPDATE Users SET PasswordHash = @h, SecurityStamp = @newStamp, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id",
                new { h = hasher.HashPassword(new AppUser(), req.NewPassword!), newStamp, id });
            access.Invalidate(id.Value);
            await audit.LogAsync("auth.password_changed", "user", id);
            // Re-issue cookie with the new stamp so the current session stays valid while others are revoked.
            var claims = ctx.User.Claims.Where(cl => cl.Type != "stamp").Append(new Claim("stamp", newStamp.ToString()));
            await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
            return Results.Ok();
        }).RequireAuthorization().AddEndpointFilter<AntiforgeryFilter>();
    }

    private static async Task<object?> MeAsync(int id, AccessService access)
    {
        var a = await access.GetAsync(id);
        if (a is null || !a.IsActive) return null;
        return new
        {
            a.Id, a.Email, a.FullName, role = a.RoleKey,
            permissions = a.Permissions.Contains("*") ? Perms.All : a.Permissions.Where(Perms.All.Contains).ToArray(),
        };
    }

    /// <summary>Cookie validation: reject sessions of deactivated users or after a password/role reset (security stamp change).</summary>
    public static async Task ValidatePrincipal(CookieValidatePrincipalContext ctx)
    {
        var access = ctx.HttpContext.RequestServices.GetRequiredService<AccessService>();
        var id = ctx.Principal?.UserId();
        var stamp = ctx.Principal?.FindFirstValue("stamp");
        var a = id is null ? null : await access.GetAsync(id.Value);
        if (a is null || !a.IsActive || a.SecurityStamp.ToString() != stamp)
        {
            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        }
    }
}

/// <summary>Validates the antiforgery header (X-XSRF-TOKEN) for state-changing CMS requests.</summary>
public sealed class AntiforgeryFilter(IAntiforgery antiforgery) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (!HttpMethods.IsGet(http.Request.Method) && !HttpMethods.IsHead(http.Request.Method))
        {
            try { await antiforgery.ValidateRequestAsync(http); }
            catch (AntiforgeryValidationException) { return Results.Json(new { error = "csrf_invalid" }, statusCode: 400); }
        }
        return await next(context);
    }
}
