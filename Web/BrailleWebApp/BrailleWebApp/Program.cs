
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp;
using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.RegularExpressions;



var builder = WebApplication.CreateBuilder(args);

// Enable controller support.
builder.Services.AddControllers();

// Read the PostgreSQL connection string from configuration.
var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

// Register Entity Framework Core with PostgreSQL.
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

// Restrict CORS to the frontend's origin.
// If the frontend is served by this same app, CORS is generally
// unnecessary. Add other exact origins only if you need them.
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendOnly", policy =>
    {
        policy
            .WithOrigins("https://localhost:7088")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});



var app = builder.Build();

// Apply CORS before authentication and authorization.
app.UseCors("FrontendOnly");

// Identify the signed-in user from the authentication cookie.
app.UseAuthentication();

// Enforce authorization requirements on protected endpoints.
app.UseAuthorization();

// Serve the default page and public static files from wwwroot.
app.UseDefaultFiles();
app.UseStaticFiles();



// Locate the PrivatePages directory outside wwwroot.
string privateFolder = Path.GetFullPath(
    Path.Combine(app.Environment.ContentRootPath, "PrivatePages"));

// Determine content types for HTML, CSS, JavaScript, and images.
var contentTypeProvider = new FileExtensionContentTypeProvider();

// Only authenticated users can request files through this endpoint.
app.MapGet("/PrivatePages/{**filePath}", (string? filePath) =>
{
    // Reject requests that do not specify a file.
    if (string.IsNullOrWhiteSpace(filePath))
        return Results.NotFound();

    // Resolve the requested path to an absolute path.
    string fullPath = Path.GetFullPath(
        Path.Combine(privateFolder, filePath));

    // Check whether the resolved path stays inside PrivatePages.
    string relativePath = Path.GetRelativePath(privateFolder, fullPath);

    // Reject paths that escape the private directory.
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

    // Do not reveal or serve files that do not exist.
    if (!System.IO.File.Exists(fullPath))
        return Results.NotFound();

    // Determine the correct response content type.
    if (!contentTypeProvider.TryGetContentType(
            fullPath, out string? contentType))
    {
        contentType = "application/octet-stream";
    }

    // Return the file only after authorization succeeds.
    return Results.File(fullPath, contentType);
})
.RequireAuthorization();



app.MapGet("/my-account", (HttpContext context) =>
{
    // Retrieve the username from the authenticated user's claims.
    string? username = context.User.Identity?.Name;

    return Results.Ok(new
    {
        message = "Access granted.",
        username
    });
})
.RequireAuthorization();



app.MapPost("/logout", async (HttpContext context) =>
{
    // Delete the authentication cookie and sign the user out.
    await context.SignOutAsync(
        CookieAuthenticationDefaults.AuthenticationScheme);

    return Results.Ok(new { message = "Logout successful." });
})
.RequireAuthorization();



// Keep this diagnostic endpoint available only in Development.
if (app.Environment.IsDevelopment())
{
    app.MapGet("/test-db", async (AppDbContext db) =>
    {
        try
        {
            bool connected = await db.Database.CanConnectAsync();

            if (connected)
                return Results.Ok("Connected to Supabase!");

            return Results.Problem(
                "Could not connect to the database.",
                statusCode: StatusCodes.Status500InternalServerError);
        }
        catch (Exception ex)
        {
            app.Logger.LogError(ex, "Database connection test failed");

            return Results.Problem(
                "Database connection failed. Check the application logs.",
                statusCode: StatusCodes.Status500InternalServerError);
        }
    });
}



app.MapPost("/register", async (RegistrationData rd, AppDbContext db) =>
{
    // Validate required fields.
    if (string.IsNullOrWhiteSpace(rd.UserName))
        return Results.BadRequest(new { message = "Username can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.FirstName))
        return Results.BadRequest(new { message = "First name can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.LastName))
        return Results.BadRequest(new { message = "Last name can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.Password))
        return Results.BadRequest(new { message = "Password can't be empty." });

    // Trim whitespace from text fields, but preserve the password as entered.
    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string password = rd.Password;

    // Validate the username.
    string? usernameError = ValidateUsername(userName);

    if (usernameError != null)
        return Results.BadRequest(new { message = usernameError });

    // Validate password complexity.
    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
        return Results.BadRequest(new { message = passwordError });

    var users = db.Set<BrailleWebApp.Models.User>();

    // Check for a duplicate username without regard to case.
    if (await users.AnyAsync(
        u => u.UserName.ToLower() == userName.ToLower()))
    {
        return Results.Conflict(
            new { message = "Username is already taken." });
    }

    // Hash the password before storing it.
    string passwordHash = PasswordHasher.HashPassword(password);

    // Create the new user.
    var user = new BrailleWebApp.Models.User
    {
        UserName = userName,
        FirstName = firstName,
        LastName = lastName,
        PasswordHash = passwordHash
    };

    try
    {
        users.Add(user);
        await db.SaveChangesAsync();

        return Results.Ok(
            new { message = "Registration successful." });
    }
    catch (DbUpdateException ex)
    {
        // Log details for the developer, not the client.
        app.Logger.LogError(ex, "Registration database error");

       return Results.Problem(detail: "Registration could not be completed.",statusCode: StatusCodes.Status500InternalServerError);
    }
})
.AllowAnonymous();


app.MapPost("/login", async (
    LoginData ld,
    AppDbContext db,
    HttpContext httpContext) =>
{
    // Validate required credentials.
    if (string.IsNullOrWhiteSpace(ld.UserName))
        return Results.BadRequest(
            new { message = "Username can't be empty." });

    if (string.IsNullOrEmpty(ld.Password))
        return Results.BadRequest(
            new { message = "Password can't be empty." });

    // Find the user. This comparison is case-sensitive in PostgreSQL.
    // Keep this consistent with your username rules and database constraints.
    var user = await db.Users.FirstOrDefaultAsync(
        u => u.UserName == ld.UserName.Trim());

    // Use the same error message for an unknown username and a wrong password.
    if (user == null ||
        !PasswordHasher.VerifyPassword(ld.Password, user.PasswordHash))
    {
        return Results.Json(
            new { message = "Invalid username or password." },
            statusCode: StatusCodes.Status401Unauthorized);
    }

    // Create claims for the authenticated user.
    var claims = new List<Claim>
    {
        new Claim(ClaimTypes.NameIdentifier, user.UserId.ToString()),
        new Claim(ClaimTypes.Name, user.UserName)
    };

    // Create the authenticated identity and principal.
    var identity = new ClaimsIdentity(
        claims,
        CookieAuthenticationDefaults.AuthenticationScheme);

    var principal = new ClaimsPrincipal(identity);

    // Issue the authentication cookie to the browser.
    await httpContext.SignInAsync(
        CookieAuthenticationDefaults.AuthenticationScheme,
        principal);

    return Results.Ok(new { message = "Login successful." });
})
.AllowAnonymous();

// Register controller endpoints.
app.MapControllers();

// Start the application.
app.Run();


static string? ValidateUsername(string? username)
{
    if (string.IsNullOrWhiteSpace(username))
        return "Username is required.";

    username = username.Trim();

    if (username.Length < 7)
        return "Username must be at least 7 characters long.";

    if (!Regex.IsMatch(username, @"^[a-zA-Z0-9._]+$"))
        return "Username can only contain letters, numbers, dots, and underscores.";

    if (username.StartsWith('.') || username.StartsWith('_') ||
        username.EndsWith('.') || username.EndsWith('_'))
    {
        return "Username cannot start or end with a dot or underscore.";
    }

    return null;
}



static string? ValidatePassword(string? password)
{
    if (string.IsNullOrEmpty(password))
        return "Password is required.";

    if (password.Length < 8)
        return "Password must be at least 8 characters long.";

    if (!Regex.IsMatch(password, "[A-Z]"))
        return "Password must contain an uppercase letter.";

    if (!Regex.IsMatch(password, "[a-z]"))
        return "Password must contain a lowercase letter.";

    if (!Regex.IsMatch(password, "[0-9]"))
        return "Password must contain a number.";

    if (!Regex.IsMatch(password, "[^a-zA-Z0-9]"))
        return "Password must contain a special character.";

    return null;
}


record class RegistrationData(
    string UserName,
    string FirstName,
    string LastName,
    string Password);

record class LoginData(
    string UserName,
    string Password);
