
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp;
using BrailleWebApp.Data;
using BrailleWebApp.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;
using Microsoft.Win32;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using static Microsoft.EntityFrameworkCore.DbLoggerCategory.Model;
using Microsoft.Extensions.FileProviders;
using System.IO;


var builder = WebApplication.CreateBuilder(args);

// Enable controller support.
builder.Services.AddControllers();

// Read the PostgreSQL connection string from configuration.
var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

var cs = new Npgsql.NpgsqlConnectionStringBuilder(connectionString);

Console.WriteLine($"DB Host: {cs.Host}");
Console.WriteLine($"DB Username: {cs.Username}");
Console.WriteLine($"DB Port: {cs.Port}");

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
var privateFolder = Path.Combine(
    builder.Environment.ContentRootPath,
    "PrivatePages");

Directory.CreateDirectory(privateFolder);




// Determine content types for HTML, CSS, JavaScript, and images.
var contentTypeProvider = new FileExtensionContentTypeProvider();


//////////////////////////////////////////////////////////////////////////////
app.MapGet("/api/device/test", () =>
{
    return Results.Ok(new
    {
        message = "ESP32 connected successfully!"
    });
})
.AllowAnonymous();


// Store characters received from the ESP32.
var receivedCharacters = new List<ReceivedCharacter>();

long nextCharacterId = 0;

object characterLock = new object();


// Receive a character from the ESP32.
app.MapPost("/api/esp32/characters", (Esp32CharacterRequest request) =>
{
    if (string.IsNullOrWhiteSpace(request.Character) || request.Character.Length != 1 ||
        !char.IsLetter(request.Character[0]))
    {
        return Results.BadRequest(new
        {
            message = "Please send a single letter."
        });
    }

    string character = request.Character.ToUpperInvariant();

    ReceivedCharacter newCharacter;

    lock (characterLock)
    {
        nextCharacterId++;

        newCharacter = new ReceivedCharacter(
            nextCharacterId,
            character
        );

        receivedCharacters.Add(newCharacter);
    }

    Console.WriteLine($"ESP32 received character: {character}");

    return Results.Ok(newCharacter);
})
.AllowAnonymous();


// Retrieve new characters from the ESP32.
app.MapGet("/api/esp32/characters", (long afterId) =>
{
    List<ReceivedCharacter> newCharacters;

    lock (characterLock)
    {
        newCharacters = receivedCharacters
            .Where(c => c.Id > afterId)
            .ToList();
    }

    return Results.Ok(newCharacters);
})
.AllowAnonymous();
//////////////////////////////////////////////////////////////////////////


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


 //Signs out the currently authenticated user by clearing their
  //authentication cookie, preventing the cookie from being used
 //         for subsequent authenticated requests
// Define a POST endpoint for logging out the current user.
app.MapPost("/logout", async (HttpContext context) =>
{
    // Sign out the user using the configured cookie authentication scheme.
    // This instructs ASP.NET Core to expire the authentication cookie.
    await context.SignOutAsync(
        CookieAuthenticationDefaults.AuthenticationScheme);

    // Return a confirmation message to the client.
    return Results.Ok(new { message = "Logout successful." });
})
// Require the user to be authenticated before allowing logout.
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

//// Registers a new user by validating their information,
//// checking for duplicate usernames, hashing the password,
//// and saving the new user to the database.
//app.MapPost("/register", async (RegistrationData rd, AppDbContext db) =>
//{
//    // Check whether the username is null, empty, or contains only whitespace.
//    if (string.IsNullOrWhiteSpace(rd.UserName))
//        return Results.BadRequest(new { message = "Username can't be empty." });

//    // Ensure the user provides a first name.
//    if (string.IsNullOrWhiteSpace(rd.FirstName))
//        return Results.BadRequest(new { message = "First name can't be empty." });

//    // Ensure the user provides a last name.
//    if (string.IsNullOrWhiteSpace(rd.LastName))
//        return Results.BadRequest(new { message = "Last name can't be empty." });

//    // Ensure the user provides a password.
//    if (string.IsNullOrWhiteSpace(rd.Password))
//        return Results.BadRequest(new { message = "Password can't be empty." });

//    // Remove leading and trailing whitespace from text fields.
//    // Preserve the password exactly as entered by the user.
//    string userName = rd.UserName.Trim();
//    string firstName = rd.FirstName.Trim();
//    string lastName = rd.LastName.Trim();
//    string password = rd.Password;

//    // Validate the username against the application's username rules.
//    // Return an error message if the username does not meet the requirements.
//    string? usernameError = ValidateUsername(userName);

//    if (usernameError != null)
//        return Results.BadRequest(new { message = usernameError });

//    // Validate the password against the application's password requirements.
//    // These requirements include length and character complexity.
//    string? passwordError = ValidatePassword(password);

//    if (passwordError != null)
//        return Results.BadRequest(new { message = passwordError });

//    // Get the User database set from the Entity Framework Core context.
//    var users = db.Set<BrailleWebApp.Models.User>();

//    // Check whether the username already exists in the database.
//    // Compare usernames without regard to uppercase or lowercase letters.
//    if (await users.AnyAsync( u => u.UserName.ToLower() == userName.ToLower()))

//        // Return HTTP 409 Conflict when the username is already taken.
//        return Results.Conflict(new { message = "Username is already taken." });


//    // Hash the password before storing it.
//    // Never store the user's original plaintext password in the database.
//    string passwordHash = PasswordHasher.HashPassword(password);

//    // Create a new User object containing the validated registration details.
//    var user = new BrailleWebApp.Models.User
//    {
//        UserName = userName,
//        FirstName = firstName,
//        LastName = lastName,
//        PasswordHash = passwordHash
//    };

//    try
//    {
//        // Add the new user to the database context.
//        users.Add(user);

//        // Save the new user record to the database asynchronously.
//        await db.SaveChangesAsync();

//        // Return a success response after the user is saved.
//        return Results.Ok(new { message = "Registration successful." });
//    }
//    catch (DbUpdateException ex)
//    {
//        // Log the database exception for debugging and server-side monitoring.
//        // Do not expose internal database details to the client.
//        app.Logger.LogError(ex, "Registration database error");

//        // Return a generic HTTP 500 error if the database update fails.
//        return Results.Problem( detail: "Registration could not be completed.",statusCode: StatusCodes.Status500InternalServerError);
//    }
//})
//// Allow new users to register without already being authenticated.
//.AllowAnonymous()

//// Apply the configured rate limit to help prevent registration abuse.
//.RequireRateLimiting("RegisterLimit");


// Registers a new user by validating their information,
// checking for duplicate usernames, hashing the password,
// saving the user to the database, and signing them in.
app.MapPost("/register", async (
    RegistrationData rd,
    AppDbContext db,
    HttpContext httpContext) =>
{
    // Check whether the username is empty.
    if (string.IsNullOrWhiteSpace(rd.UserName))
        return Results.BadRequest(new
        {
            message = "Username can't be empty."
        });

    // Ensure the user provides a first name.
    if (string.IsNullOrWhiteSpace(rd.FirstName))
        return Results.BadRequest(new
        {
            message = "First name can't be empty."
        });

    // Ensure the user provides a last name.
    if (string.IsNullOrWhiteSpace(rd.LastName))
        return Results.BadRequest(new
        {
            message = "Last name can't be empty."
        });

    // Ensure the user provides a password.
    if (string.IsNullOrWhiteSpace(rd.Password))
        return Results.BadRequest(new
        {
            message = "Password can't be empty."
        });

    // Remove leading and trailing whitespace.
    // Preserve the password exactly as entered.
    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string password = rd.Password;

    // Validate the username.
    string? usernameError = ValidateUsername(userName);

    if (usernameError != null)
        return Results.BadRequest(new
        {
            message = usernameError
        });

    // Validate the password.
    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
        return Results.BadRequest(new
        {
            message = passwordError
        });

    // Get the User database set.
    var users = db.Set<BrailleWebApp.Models.User>();

    // Check whether the username already exists.
    // Username comparison is case-insensitive.
    if (await users.AnyAsync(
        u => u.UserName.ToLower() == userName.ToLower()))
    {
        return Results.Conflict(new
        {
            message = "Username is already taken."
        });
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
        // Add the new user to the database.
        users.Add(user);

        // Save the user record.
        await db.SaveChangesAsync();

        // Create authentication claims for the new user.
        var claims = new List<Claim>
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                user.UserId.ToString()),

            new Claim(
                ClaimTypes.Name,
                user.UserName)
        };

        // Create the authentication identity.
        var identity = new ClaimsIdentity(
            claims,
            CookieAuthenticationDefaults.AuthenticationScheme);

        // Create the authentication principal.
        var principal = new ClaimsPrincipal(identity);

        // Sign in the newly registered user.
        // This creates the authentication cookie.
        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal);

        // Return a successful registration response.
        return Results.Ok(new
        {
            message = "Registration successful."
        });
    }
    catch (DbUpdateException ex)
    {
        // Log database errors without exposing internal details.
        app.Logger.LogError(ex, "Registration database error");

        return Results.Problem(
    detail: "Registration could not be completed.",
    statusCode: StatusCodes.Status500InternalServerError);
    }
})
// Allow users to register without being authenticated.
.AllowAnonymous()

// Limit registration requests to prevent abuse.
.RequireRateLimiting("RegisterLimit");

app.MapPost("/login", async (
    LoginData ld,
    AppDbContext db,
    HttpContext httpContext) =>
{
    if (string.IsNullOrWhiteSpace(ld.UserName))
        return Results.BadRequest(new
        {
            message = "Username can't be empty."
        });

    if (string.IsNullOrEmpty(ld.Password))
        return Results.BadRequest(new
        {
            message = "Password can't be empty."
        });

    try
    {
        string userName = ld.UserName.Trim();

        var user = await db.Users.FirstOrDefaultAsync(
            u => u.UserName.ToLower() == userName.ToLower());

        if (user == null ||
            !PasswordHasher.VerifyPassword(
                ld.Password, user.PasswordHash))
        {
            return Results.Json(
                new { message = "Invalid username or password." },
                statusCode: StatusCodes.Status401Unauthorized);
        }

        var claims = new List<Claim>
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                user.UserId.ToString()),

            new Claim(ClaimTypes.Name, user.UserName)
        };

        var identity = new ClaimsIdentity(
            claims,
            CookieAuthenticationDefaults.AuthenticationScheme);

        var principal = new ClaimsPrincipal(identity);

        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal);

        return Results.Ok(new
        {
            message = "Login successful."
        });
    }
    catch (Exception ex)
    {
        // Record the actual exception in the hosting logs.
        app.Logger.LogError(ex, "Login endpoint failed");

        return Results.Problem(
            detail: "An internal server error occurred during login.",
            statusCode: StatusCodes.Status500InternalServerError);
    }
})
.AllowAnonymous()
.RequireRateLimiting("LoginLimit");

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

        app.Logger.LogError(ex, "Database connection error");

        // TEMPORARY DIAGNOSTICS ONLY
        return Results.Problem(detail: ex.GetType().Name + ": " + ex.Message,statusCode: 500);
    }
})
.AllowAnonymous();





// Register controller endpoints.
app.MapControllers();

// Start the application.
app.Run();

/*
 * Function: ValidateUsername
 * Purpose: Validates a username to ensure it meets the application's
 *          username requirements.
 * Inputs:  string? username - The username to validate; may be null,
 *          empty, or contain only whitespace.
 * Output:  string? - Returns an error message if validation fails.
 * Returns: null if the username passes all validation checks.
 */
static string? ValidateUsername(string? username)
{
    // Check whether the username is null, empty, or contains only whitespace.
    if (string.IsNullOrWhiteSpace(username))
        return "Username is required.";

    // Remove leading and trailing whitespace from the username.
    username = username.Trim();

    // Ensure the username contains at least 7 characters.
    if (username.Length < 7)
        return "Username must be at least 7 characters long.";

    // Allow only uppercase letters, lowercase letters, numbers, dots, and underscores.
    if (!Regex.IsMatch(username, @"^[a-zA-Z0-9._]+$"))
        return "Username can only contain letters, numbers, dots, and underscores.";

    // Prevent the username from starting or ending with a dot or underscore.
    if (username.StartsWith('.') || username.StartsWith('_') ||username.EndsWith('.') || username.EndsWith('_'))
    
        return "Username cannot start or end with a dot or underscore.";

    // Return null to indicate that the username passed all validation checks.
    return null;
}


/*
 * Function: ValidatePassword
 * Purpose: Validates a password to ensure it meets the application's
 *          minimum security requirements.
 * Inputs:  string? password - The password to validate; may be null.
 * Output:  string? - 
 * Returns :an error message if validation fails,
 *          or null if the password is valid.
 */
static string? ValidatePassword(string? password)
{
    // Check whether the password is null or empty.
    if (string.IsNullOrEmpty(password))
        return "Password is required.";

    // Ensure the password contains at least 8 characters.
    if (password.Length < 8)
        return "Password must be at least 8 characters long.";

    // Check that the password contains at least one uppercase letter.
    if (!Regex.IsMatch(password, "[A-Z]"))
        return "Password must contain an uppercase letter.";

    // Check that the password contains at least one lowercase letter.
    if (!Regex.IsMatch(password, "[a-z]"))
        return "Password must contain a lowercase letter.";

    // Check that the password contains at least one numeric digit.
    if (!Regex.IsMatch(password, "[0-9]"))
        return "Password must contain a number.";

    // Check that the password contains at least one special character.
    if (!Regex.IsMatch(password, "[^a-zA-Z0-9]"))
        return "Password must contain a special character.";

    // Return null to indicate that the password passed all checks.
    return null;
}

record class RegistrationData(string UserName,string FirstName,string LastName,string Password);

record class LoginData(string UserName,string Password);

// ADDED CHAR STORES IN MEM
record class Esp32CharacterRequest(string? Character);

record class ReceivedCharacter(long Id, string Character);
