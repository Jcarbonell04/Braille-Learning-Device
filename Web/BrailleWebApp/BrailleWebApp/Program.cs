
// Name: Samuel Aklamanu
// Project: Braille Learning Web App


using BrailleWebApp;
using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;


var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
         ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "BrailleAuth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy =
            CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Lax;

        options.ExpireTimeSpan = TimeSpan.FromMinutes(30);
        options.SlidingExpiration = true;

        // Return 401 instead of redirecting AJAX requests.
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = 401;
            return Task.CompletedTask;
        };

        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = 403;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorization();



//Register CORS services.
builder.Services.AddCors();
var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
// Configure CORS.
app.UseCors(x => x.AllowAnyMethod().AllowAnyHeader().SetIsOriginAllowed(origin => true));

// Serve index.html when visiting "/".
app.UseDefaultFiles();

// Serve HTML, CSS, JavaScript, and other files from wwwroot.
app.UseStaticFiles();

// Map controller endpoints.
app.MapControllers();

app.MapGet("/test-db", async (AppDbContext db) =>
{
    try
    {
        bool connected = await db.Database.CanConnectAsync();

        if (connected)
            return Results.Ok("Connected to Supabase!");

        return Results.Problem("Could not connect to the database", statusCode: 500);
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Database connection test failed");

        return Results.Problem("Database connection failed. Check the application logs", statusCode: 500);
    }
});



app.MapPost("/register", async (RegistrationData rd, AppDbContext db) =>
{
    Console.WriteLine("Inside registration");

    // Validate required user fields.
    if (string.IsNullOrWhiteSpace(rd.UserName))
        return Results.BadRequest(new { message = "Username can't be empty" });

    if (string.IsNullOrWhiteSpace(rd.FirstName))
        return Results.BadRequest(new { message = "First name can't be empty" });

    if (string.IsNullOrWhiteSpace(rd.LastName))
        return Results.BadRequest(new { message = "Last name can't be empty" });
    if (string.IsNullOrWhiteSpace(rd.Password))
        return Results.BadRequest(new { message = "Password can't be empty" });

    // Trim user text fields.
    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string password = rd.Password;

    //  Validate username, email, and password.
    string? usernameError = ValidateUsername(userName);

    if (usernameError != null)
        return Results.BadRequest(new { message = usernameError });

    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
        return Results.BadRequest(new { message = passwordError });

    
    // Get the database collections.
    var users = db.Set<BrailleWebApp.Models.User>();


    // Check for duplicate usernames.
    if (await users.AnyAsync(u => u.UserName.ToLower() == userName.ToLower()))
    {
        return Results.Conflict(new
        {
            message = "Username is already taken"
        });
    }

   
    // Hash the password only after validation succeeds
    string passwordHash = PasswordHasher.HashPassword(password);

   // Create the user
    var user = new BrailleWebApp.Models.User
    {
        UserName = userName,
        FirstName = firstName,
        LastName = lastName,
        PasswordHash = passwordHash
    };

    // Save the parent and user together.
    try
    {
        users.Add(user);
        await db.SaveChangesAsync();
        
        return Results.Ok(new{message = "Registration successful"});
        
    }
    catch (DbUpdateException ex)
    {
        app.Logger.LogError(ex, "Registration database error");

        return Results.Problem(detail: "Registration could not be completed",statusCode: StatusCodes.Status500InternalServerError);
    }
});



app.MapPost("/login", async (LoginData ld, AppDbContext db, HttpContext httpContext) =>
{
    Console.WriteLine("Inside login");
    if (string.IsNullOrWhiteSpace(ld.UserName))
        return Results.BadRequest(new { message = "Username can't be empty." });

    // Validate the password.
    if (string.IsNullOrEmpty(ld.Password))
     return Results.BadRequest(new {message = "Password can't be empty."});

    // Find the user by username.
    var user = await db.Users.FirstOrDefaultAsync(u => u.UserName == ld.UserName.Trim());

    if (user == null ||!PasswordHasher.VerifyPassword(ld.Password, user.PasswordHash))
        return Results.Json(new { message = "Invalid username or password." },statusCode: 401);

    // Create claims identifying the signed-in user.
    var claims = new List<Claim>
    {
        new Claim(ClaimTypes.NameIdentifier,user.UserId.ToString()),

        new Claim(ClaimTypes.Name,user.UserName)
    };

    var identity = new ClaimsIdentity(claims,CookieAuthenticationDefaults.AuthenticationScheme);

    var principal = new ClaimsPrincipal(identity);

    // Create the authentication cookie.
    await httpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,principal);

    return Results.Ok(new{ message = "Login successful"});
});


// Run the application
app.Run();

static string? ValidateUsername(string? username)
{
    // Check if the username is empty
    if (string.IsNullOrWhiteSpace(username))
        return "Username is required.";

    // Remove whitespace from the beginning and end
    username = username.Trim();

    // Check minimum length
    if (username.Length < 7)
        return "Username must be at least 7 characters long.";

    // Allow only ASCII letters, numbers, dots, and underscores
    if (!Regex.IsMatch(username, @"^[a-zA-Z0-9._]+$"))
        return "Username can only contain letters, numbers, dots, and underscores.";

    // Cannot start or end with a dot or underscore
    if (username.StartsWith('.') || username.StartsWith('_') ||
        username.EndsWith('.') || username.EndsWith('_'))
        return "Username cannot start or end with a dot or underscore.";

    // No validation errors
    return null;
}


static string? ValidatePassword(string? password)
{
    // Check if the password is empty
    if (string.IsNullOrEmpty(password))
        return "Password is required.";

    // Check minimum length
    if (password.Length < 8)
        return "Password must be at least 8 characters long.";

    // Require at least one uppercase letter
    if (!Regex.IsMatch(password, "[A-Z]"))
        return "Password must contain an uppercase letter.";

    // Require at least one lowercase letter
    if (!Regex.IsMatch(password, "[a-z]"))
        return "Password must contain a lowercase letter.";

    // Require at least one number
    if (!Regex.IsMatch(password, "[0-9]"))
        return "Password must contain a number.";

    // Require at least one special character
    if (!Regex.IsMatch(password, "[^a-zA-Z0-9]"))
        return "Password must contain a special character.";

    // No validation errors
    return null;
}







record class RegistrationData(string UserName, string FirstName, string LastName, string Password);

record class LoginData(string UserName, string Password);

