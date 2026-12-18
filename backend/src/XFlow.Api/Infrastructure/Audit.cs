using System.Text.Json;
using Dapper;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;

namespace XFlow.Api.Infrastructure;

public sealed class AuditService(Db db, IHttpContextAccessor http, ILogger<AuditService> logger)
{
    public async Task LogAsync(string action, string? entityType = null, object? entityId = null, object? details = null)
    {
        try
        {
            var ctx = http.HttpContext;
            var user = ctx?.User;
            await using var c = await db.OpenAsync();
            await c.ExecuteAsync(
                "INSERT INTO AuditLogs(UserId, UserEmail, Action, EntityType, EntityId, Details, Ip) VALUES (@UserId, @UserEmail, @action, @entityType, @EntityId, @Details, @Ip)",
                new
                {
                    UserId = user?.UserId(),
                    UserEmail = user?.Email(),
                    action,
                    entityType,
                    EntityId = entityId?.ToString(),
                    Details = details is null ? null : JsonSerializer.Serialize(details, Json.Options),
                    Ip = ctx?.Connection.RemoteIpAddress?.ToString(),
                });
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Audit log write failed for {Action}", action);
        }
    }
}
