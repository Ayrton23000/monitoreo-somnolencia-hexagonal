FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app
COPY . .
RUN dotnet restore Somnolencia.slnx
RUN dotnet publish src/Somnolencia.WebApi/Somnolencia.WebApi.csproj -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
EXPOSE 5000
EXPOSE 5001
ENTRYPOINT ["dotnet", "Somnolencia.WebApi.dll"]
