# syntax=docker/dockerfile:1
# ---------- 1. Build the React frontend (outputs into the API's wwwroot) ----------
FROM node:22-alpine AS web
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. Publish the .NET 8 API ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS api
WORKDIR /src/backend
COPY backend/src/XFlow.Api/XFlow.Api.csproj src/XFlow.Api/
RUN dotnet restore src/XFlow.Api/XFlow.Api.csproj
COPY backend/ ./
COPY --from=web /src/backend/src/XFlow.Api/wwwroot src/XFlow.Api/wwwroot
RUN dotnet publish src/XFlow.Api/XFlow.Api.csproj -c Release -o /app --no-restore /p:UseAppHost=false

# ---------- 3. Runtime ----------
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    Storage__MediaRoot=/data/media \
    Storage__PrivateRoot=/data/private \
    Storage__KeysRoot=/data/keys
COPY --from=api /app ./
RUN mkdir -p /data/media /data/private /data/keys && chown -R app:app /data
USER app
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8080 && printf "GET /api/health HTTP/1.0\r\n\r\n" >&3 && grep -q "200 OK" <&3' || exit 1
ENTRYPOINT ["dotnet", "XFlow.Api.dll"]
