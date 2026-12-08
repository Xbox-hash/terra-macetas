using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;

namespace TerraMacetas.Api.Data;

public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext context, IWebHostEnvironment? env = null)
    {
        // Solo asegurar que la estructura y tablas de la base de datos existan
        await context.Database.EnsureCreatedAsync();

        // EnsureCreated no agrega tablas nuevas a una base que ya existe: se crean acá
        await EnsureTablesExistAsync(context);

        // Asegurar que las columnas añadidas existan en tablas ya creadas
        await EnsureColumnsExistAsync(context);

        // Columnas que se agrandaron después de crear la tabla
        await WidenColumnsAsync(context);

        if (env != null)
        {
            await MigrateBase64ImagesToFilesAsync(context, env);
        }
    }

    /// <summary>
    /// Verifica y agrega defensivamente columnas nuevas a tablas existentes sin requerir migraciones complejas.
    /// </summary>
    // Columnas agregadas después de que las tablas ya existían en producción.
    // Para sumar una nueva alcanza con agregarla a esta lista (todas son opcionales / NULL).
    private static readonly (string Table, string Column, string SqlServerType, string SqliteType)[] AddedColumns =
    {
        ("Orders", "CustomerCity", "NVARCHAR(150)", "TEXT"),
        ("Products", "InstagramUrl", "NVARCHAR(500)", "TEXT"),
        ("Products", "DetailPhotosJson", "NVARCHAR(MAX)", "TEXT"),
        ("CompanyConfigs", "HeroImagesJson", "NVARCHAR(MAX)", "TEXT"),
        ("SiteVisits", "VisitorId", "NVARCHAR(64)", "TEXT"),
        ("Products", "WholesalePrice", "DECIMAL(18,2)", "TEXT"),
        ("Orders", "ResellerId", "NVARCHAR(50)", "TEXT"),
        ("ClientWorks", "InstagramUrl", "NVARCHAR(500)", "TEXT"),
    };

    /// <summary>
    /// Tablas agregadas después de que la base ya existía en producción.
    /// Solo crean la tabla si falta: nunca tocan tablas ni datos existentes.
    /// </summary>
    private static async Task EnsureTablesExistAsync(AppDbContext context)
    {
        try
        {
            if (context.Database.IsSqlServer())
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    IF OBJECT_ID(N'[dbo].[ClientWorks]', N'U') IS NULL
                    BEGIN
                        CREATE TABLE [dbo].[ClientWorks] (
                            [Id] NVARCHAR(450) NOT NULL PRIMARY KEY,
                            [ImagesJson] NVARCHAR(MAX) NOT NULL DEFAULT '[]',
                            [ClientName] NVARCHAR(150) NULL,
                            [ShowClientName] BIT NOT NULL DEFAULT 1,
                            [City] NVARCHAR(120) NULL,
                            [Description] NVARCHAR(4000) NULL,
                            [ProductId] NVARCHAR(100) NULL,
                            [Active] BIT NOT NULL DEFAULT 1,
                            [Featured] BIT NOT NULL DEFAULT 0,
                            [SortOrder] INT NOT NULL DEFAULT 0,
                            [CreatedAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
                        );
                    END
                ");
            }
            else if (context.Database.IsSqlite())
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    CREATE TABLE IF NOT EXISTS ClientWorks (
                        Id TEXT NOT NULL PRIMARY KEY,
                        ImagesJson TEXT NOT NULL DEFAULT '[]',
                        ClientName TEXT NULL,
                        ShowClientName INTEGER NOT NULL DEFAULT 1,
                        City TEXT NULL,
                        Description TEXT NULL,
                        ProductId TEXT NULL,
                        Active INTEGER NOT NULL DEFAULT 1,
                        Featured INTEGER NOT NULL DEFAULT 0,
                        SortOrder INTEGER NOT NULL DEFAULT 0,
                        CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                ");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DbInitializer] Nota al verificar la tabla ClientWorks: {ex.Message}");
        }

        try
        {
            if (context.Database.IsSqlServer())
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    IF OBJECT_ID(N'[dbo].[Resellers]', N'U') IS NULL
                    BEGIN
                        CREATE TABLE [dbo].[Resellers] (
                            [Id] NVARCHAR(450) NOT NULL PRIMARY KEY,
                            [Name] NVARCHAR(150) NOT NULL,
                            [BusinessName] NVARCHAR(150) NULL,
                            [Username] NVARCHAR(150) NOT NULL,
                            [PasswordHash] NVARCHAR(MAX) NOT NULL,
                            [Phone] NVARCHAR(50) NULL,
                            [City] NVARCHAR(150) NULL,
                            [Active] BIT NOT NULL DEFAULT 1,
                            [CreatedAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
                        );
                        CREATE UNIQUE INDEX [IX_Resellers_Username] ON [dbo].[Resellers] ([Username]);
                    END
                ");
            }
            else if (context.Database.IsSqlite())
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    CREATE TABLE IF NOT EXISTS Resellers (
                        Id TEXT NOT NULL PRIMARY KEY,
                        Name TEXT NOT NULL,
                        BusinessName TEXT NULL,
                        Username TEXT NOT NULL,
                        PasswordHash TEXT NOT NULL,
                        Phone TEXT NULL,
                        City TEXT NULL,
                        Active INTEGER NOT NULL DEFAULT 1,
                        CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS IX_Resellers_Username ON Resellers (Username);
                ");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DbInitializer] Nota al verificar la tabla Resellers: {ex.Message}");
        }
    }

    /// <summary>
    /// Agranda columnas de texto que quedaron cortas (solo SQL Server; en SQLite el texto no tiene largo).
    /// Solo actúa si la columna es más chica que la nueva: nunca recorta datos.
    /// </summary>
    private static async Task WidenColumnsAsync(AppDbContext context)
    {
        if (!context.Database.IsSqlServer()) return;
        try
        {
            // nvarchar(4000) ocupa 8000 bytes en sys.columns.max_length; -1 es NVARCHAR(MAX)
            await context.Database.ExecuteSqlRawAsync(@"
                IF EXISTS (
                    SELECT 1 FROM sys.columns
                    WHERE object_id = OBJECT_ID(N'[dbo].[ClientWorks]') AND name = 'Description'
                      AND max_length <> -1 AND max_length < 8000
                )
                BEGIN
                    ALTER TABLE [dbo].[ClientWorks] ALTER COLUMN [Description] NVARCHAR(4000) NULL;
                END
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DbInitializer] Nota al agrandar ClientWorks.Description: {ex.Message}");
        }
    }

    private static async Task EnsureColumnsExistAsync(AppDbContext context)
    {
        foreach (var (table, column, sqlServerType, sqliteType) in AddedColumns)
        {
            try
            {
                if (context.Database.IsSqlServer())
                {
                    // Los nombres salen de la lista fija de arriba, nunca de datos externos
#pragma warning disable EF1002
                    await context.Database.ExecuteSqlRawAsync($@"
                        IF NOT EXISTS (
                            SELECT 1 FROM sys.columns
                            WHERE object_id = OBJECT_ID(N'[dbo].[{table}]') AND name = '{column}'
                        )
                        BEGIN
                            ALTER TABLE [dbo].[{table}] ADD [{column}] {sqlServerType} NULL;
                        END
                    ");
#pragma warning restore EF1002
                }
                else if (context.Database.IsSqlite())
                {
                    await EnsureSqliteColumnAsync(context, table, column, sqliteType);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[DbInitializer] Nota al verificar la columna {table}.{column}: {ex.Message}");
            }
        }
    }

    private static async Task EnsureSqliteColumnAsync(AppDbContext context, string table, string column, string type)
    {
        var conn = context.Database.GetDbConnection();
        var openedHere = conn.State != System.Data.ConnectionState.Open;
        if (openedHere) await conn.OpenAsync();
        try
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = $"PRAGMA table_info({table});";
            var exists = false;
            using (var reader = await cmd.ExecuteReaderAsync())
            {
                while (await reader.ReadAsync())
                {
                    if (string.Equals(reader["name"]?.ToString(), column, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
            }

            if (!exists)
            {
                using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = $"ALTER TABLE {table} ADD COLUMN {column} {type} NULL;";
                await alterCmd.ExecuteNonQueryAsync();
            }
        }
        finally
        {
            if (openedHere) await conn.CloseAsync();
        }
    }

    /// <summary>
    /// Migra imágenes históricas guardadas como Base64 hacia archivos físicos en wwwroot/uploads
    /// y actualiza la base de datos para almacenar únicamente su ruta relativa.
    /// </summary>
    public static async Task MigrateBase64ImagesToFilesAsync(AppDbContext context, IWebHostEnvironment env)
    {
        try
        {
            var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
            var companyDir = Path.Combine(webRoot, "uploads", "company");
            Directory.CreateDirectory(companyDir);

            // 1. Migrar CompanyConfigs
            var configs = await context.CompanyConfigs.ToListAsync();
            bool changed = false;

            foreach (var cfg in configs)
            {
                if (!string.IsNullOrWhiteSpace(cfg.LogoUrl) && cfg.LogoUrl.StartsWith("data:image/"))
                {
                    var filePath = Path.Combine(companyDir, "store-logo.png");
                    if (TrySaveBase64(cfg.LogoUrl, filePath))
                    {
                        cfg.LogoUrl = "/uploads/company/store-logo.png";
                        changed = true;
                    }
                }

                if (!string.IsNullOrWhiteSpace(cfg.PhilosophyImageUrl) && cfg.PhilosophyImageUrl.StartsWith("data:image/"))
                {
                    var filePath = Path.Combine(companyDir, "store-philosophy.jpg");
                    if (TrySaveBase64(cfg.PhilosophyImageUrl, filePath))
                    {
                        cfg.PhilosophyImageUrl = "/uploads/company/store-philosophy.jpg";
                        changed = true;
                    }
                }

                if (!string.IsNullOrWhiteSpace(cfg.HeroImageUrl) && cfg.HeroImageUrl.StartsWith("data:image/"))
                {
                    var filePath = Path.Combine(companyDir, "store-hero.jpg");
                    if (TrySaveBase64(cfg.HeroImageUrl, filePath))
                    {
                        cfg.HeroImageUrl = "/uploads/company/store-hero.jpg";
                        changed = true;
                    }
                }
            }

            // 2. Migrar PotColors
            var colorsDir = Path.Combine(webRoot, "uploads", "colors");
            Directory.CreateDirectory(colorsDir);
            var potColors = await context.PotColors.ToListAsync();
            foreach (var color in potColors)
            {
                if (!string.IsNullOrWhiteSpace(color.Image) && color.Image.StartsWith("data:image/"))
                {
                    var ext = GetExtension(color.Image);
                    var fileName = $"{color.Id}{ext}";
                    var filePath = Path.Combine(colorsDir, fileName);
                    if (TrySaveBase64(color.Image, filePath))
                    {
                        color.Image = $"/uploads/colors/{fileName}";
                        changed = true;
                    }
                }
            }

            // 3. Migrar ProductLines
            var linesDir = Path.Combine(webRoot, "uploads", "lines");
            Directory.CreateDirectory(linesDir);
            var lines = await context.ProductLines.ToListAsync();
            foreach (var line in lines)
            {
                if (!string.IsNullOrWhiteSpace(line.Image) && line.Image.StartsWith("data:image/"))
                {
                    var ext = GetExtension(line.Image);
                    var fileName = $"{line.Id}{ext}";
                    var filePath = Path.Combine(linesDir, fileName);
                    if (TrySaveBase64(line.Image, filePath))
                    {
                        line.Image = $"/uploads/lines/{fileName}";
                        changed = true;
                    }
                }
            }

            // 4. Migrar Products (ImagesJson y ColorsJson)
            var prodsDir = Path.Combine(webRoot, "uploads", "products");
            Directory.CreateDirectory(prodsDir);
            var products = await context.Products.ToListAsync();
            foreach (var prod in products)
            {
                // ImagesJson
                if (!string.IsNullOrWhiteSpace(prod.ImagesJson) && prod.ImagesJson.Contains("data:image/"))
                {
                    try
                    {
                        var jsonNode = System.Text.Json.Nodes.JsonNode.Parse(prod.ImagesJson);
                        if (jsonNode is System.Text.Json.Nodes.JsonArray array)
                        {
                            bool modifiedArray = false;
                            for (int i = 0; i < array.Count; i++)
                            {
                                var imgVal = array[i]?.ToString();
                                if (!string.IsNullOrWhiteSpace(imgVal) && imgVal.StartsWith("data:image/"))
                                {
                                    var ext = GetExtension(imgVal);
                                    var fileName = $"{prod.Id}-img-{i}{ext}";
                                    var filePath = Path.Combine(prodsDir, fileName);
                                    if (TrySaveBase64(imgVal, filePath))
                                    {
                                        array[i] = $"/uploads/products/{fileName}";
                                        modifiedArray = true;
                                    }
                                }
                            }
                            if (modifiedArray)
                            {
                                prod.ImagesJson = array.ToJsonString();
                                changed = true;
                            }
                        }
                    }
                    catch (Exception jsonEx)
                    {
                        Console.WriteLine($"[MigrateBase64] Error parsing ImagesJson for product {prod.Id}: {jsonEx.Message}");
                    }
                }

                // ColorsJson
                if (!string.IsNullOrWhiteSpace(prod.ColorsJson) && prod.ColorsJson.Contains("data:image/"))
                {
                    try
                    {
                        var jsonNode = System.Text.Json.Nodes.JsonNode.Parse(prod.ColorsJson);
                        if (jsonNode is System.Text.Json.Nodes.JsonArray array)
                        {
                            bool modifiedArray = false;
                            for (int i = 0; i < array.Count; i++)
                            {
                                var item = array[i];
                                if (item is System.Text.Json.Nodes.JsonObject obj && obj["image"] != null)
                                {
                                    var imgVal = obj["image"]?.ToString();
                                    if (!string.IsNullOrWhiteSpace(imgVal) && imgVal.StartsWith("data:image/"))
                                    {
                                        var colorId = obj["colorId"]?.ToString() ?? $"col-{i}";
                                        var ext = GetExtension(imgVal);
                                        var fileName = $"{prod.Id}-{colorId}{ext}";
                                        var filePath = Path.Combine(colorsDir, fileName);
                                        if (TrySaveBase64(imgVal, filePath))
                                        {
                                            obj["image"] = $"/uploads/colors/{fileName}";
                                            modifiedArray = true;
                                        }
                                    }
                                }
                            }
                            if (modifiedArray)
                            {
                                prod.ColorsJson = array.ToJsonString();
                                changed = true;
                            }
                        }
                    }
                    catch (Exception jsonEx)
                    {
                        Console.WriteLine($"[MigrateBase64] Error parsing ColorsJson for product {prod.Id}: {jsonEx.Message}");
                    }
                }
            }

            if (changed)
            {
                await context.SaveChangesAsync();
                Console.WriteLine("[MigrateBase64] Migración completada exitosamente. Todas las imágenes Base64 fueron guardadas en disco.");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[MigrateBase64] Error migrando imágenes: {ex.Message}");
        }
    }

    private static string GetExtension(string dataUri)
    {
        if (dataUri.StartsWith("data:image/png")) return ".png";
        if (dataUri.StartsWith("data:image/webp")) return ".webp";
        if (dataUri.StartsWith("data:image/gif")) return ".gif";
        return ".jpg";
    }

    private static bool TrySaveBase64(string dataUri, string outputPath)
    {
        try
        {
            var commaIndex = dataUri.IndexOf(',');
            var base64 = commaIndex >= 0 ? dataUri[(commaIndex + 1)..] : dataUri;
            var bytes = Convert.FromBase64String(base64);
            File.WriteAllBytes(outputPath, bytes);
            return true;
        }
        catch
        {
            return false;
        }
    }
}
