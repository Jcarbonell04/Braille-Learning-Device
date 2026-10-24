
// Name: Samuel Aklamanu
// Project: Braille Learning Web App


using BrailleWebApp;
using BrailleWebApp.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Text.RegularExpressions;


var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
         ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

//Register CORS services.
builder.Services.AddCors();
var app = builder.Build();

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

        return Results.Problem("Could not connect to the database.", statusCode: 500);
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Database connection test failed.");

        return Results.Problem("Database connection failed. Check the application logs.", statusCode: 500);
    }
});



app.MapPost("/register", async (RegistrationData rd, AppDbContext db) =>
{
    Console.WriteLine("Inside registration");

    // 1. Validate required user fields.
    if (string.IsNullOrWhiteSpace(rd.UserName))
        return Results.BadRequest(new { message = "Username can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.FirstName))
        return Results.BadRequest(new { message = "First name can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.LastName))
        return Results.BadRequest(new { message = "Last name can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.Email))
        return Results.BadRequest(new { message = "Email can't be empty." });

    if (string.IsNullOrWhiteSpace(rd.Password))
        return Results.BadRequest(new { message = "Password can't be empty." });

    // 2. Trim user text fields.
    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string email = rd.Email.Trim();
    string password = rd.Password;

    // 3. Validate username, email, and password.
    string? usernameError = ValidateUsername(userName);

    if (usernameError != null)
        return Results.BadRequest(new { message = usernameError });

    string? emailError = ValidateEmail(email);

    if (emailError != null)
        return Results.BadRequest(new { message = emailError });

    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
        return Results.BadRequest(new { message = passwordError });

    // 4. Validate date of birth.
    if (rd.DOB == null)
        return Results.BadRequest(new { message = "Date of birth is required." });

    DateOnly dob = rd.DOB.Value;
    DateOnly today = DateOnly.FromDateTime(DateTime.Today);

    if (dob >= today)
        return Results.BadRequest(new
        {
            message = "Date of birth must be in the past."
        });

    // 5. Calculate age.
    int age = today.Year - dob.Year;

    if (dob > today.AddYears(-age))
        age--;

    // 6. Allow ages 12 through 90.
    if (age < 12 || age > 90)
        return Results.BadRequest(new
        {
            message = "You must be between 12 and 90 years old to register."
        });

    // 7. Determine the user type on the server.
    string userType = age < 18 ? "Student" : "Adult";

    // 8. Validate parent information for users under 18.
    string? parentName = rd.ParentName?.Trim();
    string? parentEmail = rd.ParentEmail?.Trim();

    if (age < 18)
    {
        if (string.IsNullOrWhiteSpace(parentName))
            return Results.BadRequest(new
            {
                message = "Parent name is required for users under 18."
            });

        if (string.IsNullOrWhiteSpace(parentEmail))
            return Results.BadRequest(new
            {
                message = "Parent email is required for users under 18."
            });

        string? parentEmailError = ValidateEmail(parentEmail);

        if (parentEmailError != null)
            return Results.BadRequest(new
            {
                message = "Please enter a valid parent email address."
            });
    }
    else
    {
        // Adults do not require parent information.
        parentName = null;
        parentEmail = null;
    }

    // 9. Get the database collections.
    var users = db.Set<BrailleWebApp.Models.User>();
    var parents = db.Set<BrailleWebApp.Models.Parent>();

    // 10. Check for duplicate usernames.
    if (await users.AnyAsync(u =>
        u.UserName.ToLower() == userName.ToLower()))
    {
        return Results.Conflict(new
        {
            message = "Username is already taken."
        });
    }

    // 11. Check for duplicate user email addresses.
    if (await users.AnyAsync(u =>
        u.Email.ToLower() == email.ToLower()))
    {
        return Results.Conflict(new
        {
            message = "Email is already registered."
        });
    }

    // 12. Find or create a parent for users under 18.
    BrailleWebApp.Models.Parent? parent = null;

    if (age < 18)
    {
        parent = await parents.FirstOrDefaultAsync(p =>
            p.ParentEmail.ToLower() == parentEmail!.ToLower());

        if (parent == null)
        {
            parent = new BrailleWebApp.Models.Parent
            {
                ParentName = parentName!,
                ParentEmail = parentEmail!
            };

            // Add the parent without saving yet.
            parents.Add(parent);
        }
    }

    // 13. Hash the password only after validation succeeds.
    string passwordHash = PasswordHasher.HashPassword(password);

    // 14. Create the user.
    var user = new BrailleWebApp.Models.User
    {
        UserName = userName,
        FirstName = firstName,
        LastName = lastName,
        Email = email,
        DateOfBirth = dob,
        PasswordHash = passwordHash,
        UserType = userType,

        // EF Core sets the foreign key through the relationship.
        Parent = parent
    };

    // 15. Save the parent and user together.
    try
    {
        users.Add(user);
        await db.SaveChangesAsync();

        return Results.Ok(new
        {
            message = "Registration successful.",
            userType = userType
        });
    }
    catch (DbUpdateException ex)
    {
        app.Logger.LogError(ex, "Registration database error.");

        return Results.Problem(
            detail: "Registration could not be completed.",
            statusCode: StatusCodes.Status500InternalServerError
        );
    }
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




static string? ValidateEmail(string? email)
{
    // Check if the email is empty
    if (string.IsNullOrWhiteSpace(email))
        return "Email is required.";

    // Remove whitespace from the beginning and end
    email = email.Trim();

    // Check the basic email format
    string pattern = @"^[^\s@]+@[^\s@]+\.[^\s@]+$";

    if (!Regex.IsMatch(email, pattern))
        return "Please enter a valid email address.";

    // No validation errors
    return null;
}


record class RegistrationData(string UserName, string FirstName, string LastName, DateOnly? DOB, string Email, string Password, string ParentName, string ParentEmail);

