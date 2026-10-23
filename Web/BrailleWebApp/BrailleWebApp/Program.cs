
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
    // Check that required text fields are provided.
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

    // Trim whitespace from text fields.
    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string email = rd.Email.Trim();
    string password = rd.Password;



    // Validate the password.
    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
        return Results.BadRequest(new { message = passwordError });

    // Validate the username.
    string? usernameError = ValidateUsername(userName);

    if (usernameError != null)
        return Results.BadRequest(new { message = usernameError });

    // Validate the email.
    string? emailError = ValidateEmail(email);

    if (emailError != null)
        return Results.BadRequest(new { message = emailError });


    if (rd.DOB == null)
        return Results.BadRequest(new { message = "Date of birth is required." });

    // Get the non-nullable DateOnly value.
    DateOnly dob = rd.DOB.Value;

    // Ensure the date of birth is in the past.
    if (dob >= DateOnly.FromDateTime(DateTime.Today))
        return Results.BadRequest(new { message = "Date of birth must be in the past." });


    // Hash the password before storing it in the database.
    string passwordHash = PasswordHasher.HashPassword(password);

    // Calculate the user's age.
    DateOnly today = DateOnly.FromDateTime(DateTime.Today);
    int age = today.Year - dob.Year;

    // Adjust the age if the birthday has not occurred yet this year.
    if (dob > today.AddYears(-age))
        age--;

    // Ensure the user's age is between 12 and 90 inclusive.
    if (age < 12 || age > 90)
    {
        return Results.BadRequest(new
        {
            message = "You must be between 12 and 90 years old to register."
        });
    }

    // Access the scaffolded User entity without relying
    // on whether the DbSet property is named User or Users.
    var users = db.Set<BrailleWebApp.Models.User>();

    // Check for duplicate usernames.
    if (await users.AnyAsync(u => u.UserName.ToLower() == userName.ToLower()))
    {
        return Results.Conflict(new { message = "Username is already taken." });
    }


    // Check for duplicate email addresses.
    if (await users.AnyAsync(u => u.Email.ToLower() == email.ToLower()))
    {
        return Results.Conflict(new { message = "Email is already registered." });
    }

    var user = new BrailleWebApp.Models.User
    {
        UserName = userName,
        FirstName = firstName,
        LastName = lastName,
        Email = email,
        DateOfBirth = dob,
        PasswordHash = passwordHash,
        // UserType = "Student",
        ParentId = 1

    };


    try
    {
        users.Add(user);
        await db.SaveChangesAsync();

        return Results.Ok(new { message = "Registration successful." });
    }
    catch (DbUpdateException ex)
    {
        app.Logger.LogError(ex, "Registration database error.");

        return Results.Problem(detail: "Registration could not be completed.", statusCode: StatusCodes.Status500InternalServerError);
    }



});


//// Run the application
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


record class RegistrationData(string UserName, string FirstName, string LastName, DateOnly? DOB, string Email, string Password);

