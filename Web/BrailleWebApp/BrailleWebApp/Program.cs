
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;
using System.IO;
using System.Security.Claims;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Enable controller support.
builder.Services.AddControllers();

// Read the PostgreSQL connection string from configuration.
var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

builder.Services.AddDbContext<AppDbContext>(
    options => options.UseNpgsql(connectionString));
// Configure cookie-based authentication.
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

        // Return 401 for unauthenticated requests instead of
        // redirecting API/AJAX requests to a login page.
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };

        // Return 403 when the user is authenticated but forbidden.
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

// Register authorization services.
builder.Services.AddAuthorization();

// Configure rate limiting for login and registration.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode =
        StatusCodes.Status429TooManyRequests;

    // Allow at most 5 login requests per minute.
    options.AddFixedWindowLimiter("LoginLimit", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });

    // Allow at most 5 registration requests every 10 minutes.
    options.AddFixedWindowLimiter("RegisterLimit", limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(10);
        limiter.QueueLimit = 0;
        limiter.AutoReplenishment = true;
    });
});

// Restrict CORS to the frontend's origin.
// If the frontend is served by this same app, CORS is generally
// unnecessary. Add other exact origins only if you need them.
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendOnly", policy =>
    {
        policy
            .WithOrigins(
                "https://brailleproject-001-site1.dtempurl.com"
            )
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});


var app = builder.Build();


// Apply CORS before authentication and authorization.
app.UseCors("FrontendOnly");

app.UseRateLimiter();
// Identify the signed-in user from the authentication cookie.
app.UseAuthentication();

// Enforce authorization requirements on protected endpoints.
app.UseAuthorization();

// Serve the default page and public static files from wwwroot.
app.UseDefaultFiles();

app.UseStaticFiles();


//Directory.CreateDirectory(privateFolder);
var privateFolder = Path.Combine(builder.Environment.ContentRootPath,"PrivatePages");

Directory.CreateDirectory(privateFolder);


// Determine content types for HTML, CSS, JavaScript, and images.
var contentTypeProvider = new FileExtensionContentTypeProvider();


// Only authenticated users can request files through this endpoint.
app.MapGet("/PrivatePages/{**filePath}", (string? filePath) =>
{
    // Reject requests that do not specify a file.
    if (string.IsNullOrWhiteSpace(filePath))
        return Results.NotFound();

    // Resolve the requested path to an absolute path.
    string fullPath = Path.GetFullPath(Path.Combine(privateFolder, filePath));

    // Check whether the resolved path stays inside PrivatePages.
    string relativePath = Path.GetRelativePath(privateFolder, fullPath);

    // Reject paths that escape the private directory.
    if (Path.IsPathRooted(relativePath) 
    || relativePath == ".." 
    || relativePath.StartsWith(".." + Path.DirectorySeparatorChar,StringComparison.Ordinal) ||
        relativePath.StartsWith(".." + Path.AltDirectorySeparatorChar, StringComparison.Ordinal))
        return Results.NotFound();
    

    // Do not reveal or serve files that do not exist.
    if (!System.IO.File.Exists(fullPath))
        return Results.NotFound();

    // Determine the correct response content type.
    if (!contentTypeProvider.TryGetContentType(fullPath, out string? contentType))
    {
        contentType = "application/octet-stream";
    }

    // Return the file only after authorization succeeds.
    return Results.File(fullPath, contentType);
})
.RequireAuthorization();



app.MapGet("/GetLessons", async (AppDbContext db) =>
{
    var lessons = await db.Lessons
        .OrderBy(l => l.LessonId)
        .ToListAsync();

    return Results.Ok(lessons);
})
.RequireAuthorization();


app.MapGet("/GetLesson/{lessonId:int}", async (int lessonId, AppDbContext db) =>
{
    var lesson = await db.Lessons
        .FirstOrDefaultAsync(l => l.LessonId == lessonId);
    Console.WriteLine($"LessonId: {lessonId}");

    if (lesson == null)
    {
        return Results.NotFound();
    }

    return Results.Ok(lesson);
})
.RequireAuthorization();


app.MapGet("/GetCurrentUser", (ClaimsPrincipal user) =>
{
    string? username = user.FindFirst(ClaimTypes.Name)?.Value;

    return Results.Ok(new
    {
        userName = username
    });

}).RequireAuthorization();




app.MapGet("/api/health/database", async (AppDbContext db) =>
{
    try
    {
        await db.Database.OpenConnectionAsync();

        await db.Database.CloseConnectionAsync();

        return Results.Ok(new
        {
            message = "Database connected successfully."
        });
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Database connection error");

        
        return Results.Problem(detail: ex.GetType().Name + ": " + ex.Message,statusCode: 500);
    }
})
.AllowAnonymous();

// Register controller endpoints.
app.MapControllers();

// Start the application.
app.Run();


