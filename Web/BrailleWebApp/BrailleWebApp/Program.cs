
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// CONTROLLER SUPPORT
builder.Services.AddControllers();

// DATABASE CONNECTION
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

// AUTHENTICATION
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "BrailleAuth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Lax;

        options.ExpireTimeSpan = TimeSpan.FromMinutes(30);
        options.SlidingExpiration = true;

        // Return 401 instead of redirecting API requests to login.
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };

        // Return 403 when access is forbidden.
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

// AUTHORIZATION
builder.Services.AddAuthorization();

// RATE LIMITING
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // Maximum 5 login requests per minute.
    options.AddFixedWindowLimiter("LoginLimit", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });

    // Maximum 5 registration requests every 10 minutes.
    options.AddFixedWindowLimiter("RegisterLimit", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(10);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });
});

// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendOnly", policy =>
    {
        policy
            .WithOrigins("https://brailleproject-001-site1.dtempurl.com")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

// MIDDLEWARE

app.UseCors("FrontendOnly");

app.UseRateLimiter();

app.UseAuthentication();

app.UseAuthorization();

// PUBLIC STATIC FILES
app.UseDefaultFiles();
app.UseStaticFiles();

// PRIVATE FILE CONFIGURATION
var privateFolder = Path.Combine(
    builder.Environment.ContentRootPath,
    "PrivatePages");

Directory.CreateDirectory(privateFolder);

var contentTypeProvider = new FileExtensionContentTypeProvider();

// PRIVATE FILE ACCESS
app.MapGet("/PrivatePages/{**filePath}", (string? filePath) =>
{
    // Ensure a file path was provided.
    if (string.IsNullOrWhiteSpace(filePath))
        return Results.NotFound();

    // Resolve the requested file path.
    string fullPath = Path.GetFullPath(
        Path.Combine(privateFolder, filePath));

    // Prevent access outside the PrivatePages directory.
    string relativePath = Path.GetRelativePath(
        privateFolder,
        fullPath);

    if (Path.IsPathRooted(relativePath) ||
        relativePath == ".." ||
        relativePath.StartsWith(
            ".." + Path.DirectorySeparatorChar,
            StringComparison.Ordinal) ||
        relativePath.StartsWith(
            ".." + Path.AltDirectorySeparatorChar,
            StringComparison.Ordinal))
    {
        return Results.NotFound();
    }

    // Check whether the file exists.
    if (!System.IO.File.Exists(fullPath))
        return Results.NotFound();

    // Determine the file's content type.
    if (!contentTypeProvider.TryGetContentType(
        fullPath, out string? contentType))
    {
        contentType = "application/octet-stream";
    }

    return Results.File(fullPath, contentType);
})
.RequireAuthorization();

// CONTROLLER ENDPOINTS
app.MapControllers();

// START APPLICATION
app.Run();
