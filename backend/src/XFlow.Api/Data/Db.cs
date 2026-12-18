using System.Data;
using System.Reflection;
using Dapper;
using Microsoft.Data.SqlClient;

namespace XFlow.Api.Data;

public sealed class Db(IConfiguration config)
{
    private readonly string _cs = config.GetConnectionString("Default")
        ?? throw new InvalidOperationException("ConnectionStrings:Default is not configured.");

    public string ConnectionString => _cs;

    public async Task<SqlConnection> OpenAsync(CancellationToken ct = default)
    {
        var conn = new SqlConnection(_cs);
        await conn.OpenAsync(ct);
        return conn;
    }
}

/// <summary>Runs embedded SQL migrations (Data/Migrations/*.sql) in order, once each.</summary>
public static class MigrationRunner
{
    public static async Task RunAsync(string connectionString, ILogger logger)
    {
        await EnsureDatabaseAsync(connectionString, logger);
        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync();
        await conn.ExecuteAsync("""
            IF OBJECT_ID('SchemaVersions') IS NULL
            CREATE TABLE SchemaVersions (ScriptName NVARCHAR(255) NOT NULL PRIMARY KEY, AppliedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
            """);
        var applied = (await conn.QueryAsync<string>("SELECT ScriptName FROM SchemaVersions")).ToHashSet();
        var asm = Assembly.GetExecutingAssembly();
        var scripts = asm.GetManifestResourceNames()
            .Where(n => n.Contains(".Data.Migrations.") && n.EndsWith(".sql"))
            .OrderBy(n => n, StringComparer.Ordinal);
        foreach (var res in scripts)
        {
            var name = res[(res.IndexOf(".Data.Migrations.", StringComparison.Ordinal) + 17)..];
            if (applied.Contains(name)) continue;
            using var reader = new StreamReader(asm.GetManifestResourceStream(res)!);
            var sql = await reader.ReadToEndAsync();
            await using var tx = await conn.BeginTransactionAsync();
            foreach (var batch in SplitBatches(sql))
                await conn.ExecuteAsync(batch, transaction: tx, commandTimeout: 120);
            await conn.ExecuteAsync("INSERT INTO SchemaVersions(ScriptName) VALUES (@name)", new { name }, tx);
            await tx.CommitAsync();
            logger.LogInformation("Applied migration {Script}", name);
        }
    }

    private static IEnumerable<string> SplitBatches(string sql) =>
        System.Text.RegularExpressions.Regex.Split(sql, @"^\s*GO\s*$", System.Text.RegularExpressions.RegexOptions.Multiline | System.Text.RegularExpressions.RegexOptions.IgnoreCase)
            .Where(b => !string.IsNullOrWhiteSpace(b));

    private static async Task EnsureDatabaseAsync(string connectionString, ILogger logger)
    {
        var builder = new SqlConnectionStringBuilder(connectionString);
        var dbName = builder.InitialCatalog;
        if (string.IsNullOrWhiteSpace(dbName)) return;
        builder.InitialCatalog = "master";
        try
        {
            await using var conn = new SqlConnection(builder.ConnectionString);
            await conn.OpenAsync();
            var exists = await conn.ExecuteScalarAsync<int?>("SELECT 1 FROM sys.databases WHERE name = @dbName", new { dbName });
            if (exists is null)
            {
                await conn.ExecuteAsync($"CREATE DATABASE [{dbName.Replace("]", "]]")}]");
                logger.LogInformation("Created database {Db}", dbName);
            }
        }
        catch (SqlException ex)
        {
            // In locked-down environments the app user may not access master; the database must then exist already.
            logger.LogWarning("Could not verify/create database {Db}: {Message}", dbName, ex.Message);
        }
    }
}
