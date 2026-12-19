namespace XFlow.Api.Infrastructure;

/// <summary>
/// Redirects http:// and www. requests to the canonical Site:BaseUrl (301). Enabled with Site:CanonicalRedirect=true
/// when the app is served directly by IIS (no URL Rewrite module needed). Behind nginx the proxy already does this.
/// Other host names (localhost, the server IP) are left alone so health checks and local admin access keep working.
/// </summary>
public static class CanonicalRedirect
{
    public static string? Location(Uri canonical, bool isHttps, string host, string pathAndQuery)
    {
        if (pathAndQuery.StartsWith("/.well-known/acme-challenge/", StringComparison.OrdinalIgnoreCase)) return null;
        var target = canonical.Host;
        var isWww = string.Equals(host, "www." + target, StringComparison.OrdinalIgnoreCase);
        var isCanonicalHttp = string.Equals(host, target, StringComparison.OrdinalIgnoreCase) && !isHttps && canonical.Scheme == Uri.UriSchemeHttps;
        if (!isWww && !isCanonicalHttp) return null;
        return canonical.GetLeftPart(UriPartial.Authority) + pathAndQuery;
    }

    public static void UseCanonicalRedirect(this WebApplication app, IConfiguration config)
    {
        if (!config.GetValue("Site:CanonicalRedirect", false)) return;
        if (!Uri.TryCreate(config["Site:BaseUrl"], UriKind.Absolute, out var canonical)) return;
        app.Use((ctx, next) =>
        {
            var r = ctx.Request;
            var location = Location(canonical, r.IsHttps, r.Host.Host, $"{r.PathBase}{r.Path}{r.QueryString}");
            if (location is null) return next(ctx);
            ctx.Response.StatusCode = StatusCodes.Status301MovedPermanently;
            ctx.Response.Headers.Location = location;
            return Task.CompletedTask;
        });
    }
}
