
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp.Data;
using Microsoft.Win32;
using Npgsql;
using System.Text.RegularExpressions;
using static System.Runtime.InteropServices.JavaScript.JSType;




var builder = WebApplication.CreateBuilder(args);

// Register controllers
builder.Services.AddControllers();

builder.Services.AddScoped<DatabaseService>();

// Register CORS services
builder.Services.AddCors();

// Build the application
var app = builder.Build();

// Configure CORS

app.UseCors(x => x
    .AllowAnyMethod()
    .AllowAnyHeader()
    .SetIsOriginAllowed(origin => true));


// Serve index.html when visiting "/"
app.UseDefaultFiles();

// Serve HTML, CSS, JavaScript, and other files from wwwroot
app.UseStaticFiles();

// Map controller endpoints
app.MapControllers();

// Get the connection string from appsettings.json
string connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");


// Test the Supabase database connection
app.MapGet("/test-db", async () =>
{
    try
    {
        await using var connection =
            new NpgsqlConnection(connectionString);

        await connection.OpenAsync();

        return Results.Ok("Connected to Supabase!");
    }
    catch (NpgsqlException)
    {
        
        return Results.Problem("Could not connect to the database.",statusCode: 500);
    }
});

// Get users from Supabase

app.MapGet("/users", async (DatabaseService db) =>
{
    try
    {
        var users = await db.GetUsersAsync();
        return Results.Ok(users);
    }
    catch (Exception ex)
    {
        Console.WriteLine($"ERROR IN /users: {ex}");

        return Results.Problem( detail: ex.ToString(), statusCode: 500);
    }
});


app.MapPost("/register", (RegistrationData rd) =>
{
    Console.WriteLine("Inside registration");

    string userName = rd.UserName.Trim();
    string firstName = rd.FirstName.Trim();
    string lastName = rd.LastName.Trim();
    string email = rd.Email.Trim();
    DateOnly Dob = rd.DOB;
    string password = rd.Password;


    if (string.IsNullOrWhiteSpace(firstName))
        return Results.BadRequest(new { message = "FirstName can't be empty." });


    if (string.IsNullOrWhiteSpace(lastName))
        return Results.BadRequest(new { message = "LastName can't be empty." });

   


    string? passwordError = ValidatePassword(password);

    if (passwordError != null)
    {
        return Results.BadRequest(new { message = passwordError });
    }
  

    string? usernameError = ValidateUsername(userName);

    // Reject the request if validation fails
    if (usernameError != null)
    {
        return Results.BadRequest(new
        {
            message = usernameError
        });
    }

    string? emailError = ValidateEmail(email);
    if (emailError != null)
    {
        return Results.BadRequest(new { message = emailError });
    }


    return Results.Ok(new{ Message = "Input validated successfully."});

});

// Run the application
app.Run();

static string? ValidateUsername(string? username)
{
    // Check if the username is empty
    if (string.IsNullOrWhiteSpace(username))
    {
        return "Username is required.";
    }

    // Remove whitespace from the beginning and end
    username = username.Trim();

    // Check minimum length
    if (username.Length < 3)
    {
        return "Username must be at least 7 characters long.";
    }

    // Check maximum length
    if (username.Length > 16)
    {
        return "Username cannot exceed 16 characters.";
    }

    // Allow only ASCII letters, numbers, dots, and underscores
    if (!Regex.IsMatch(username, @"^[a-zA-Z0-9._]+$"))
    {
        return "Username can only contain letters, numbers, dots, and underscores.";
    }

    // Cannot start or end with a dot or underscore
    if (username.StartsWith('.') || username.StartsWith('_') ||
        username.EndsWith('.') || username.EndsWith('_'))
    {
        return "Username cannot start or end with a dot or underscore.";
    }

    // Valid username
    return null;
}

static string? ValidatePassword(string? password)
{
    // Check if the password is empty
    if (string.IsNullOrEmpty(password))
    {
        return "Password is required.";
    }

    // Check minimum length
    if (password.Length < 12)
    {
        return "Password must be at least 12 characters long.";
    }

    // Check maximum length
    if (password.Length > 14)
    {
        return "Password cannot exceed 14 characters.";
    }

    // Require at least one uppercase letter
    if (!Regex.IsMatch(password, "[A-Z]"))
    {
        return "Password must contain an uppercase letter.";
    }

    // Require at least one lowercase letter
    if (!Regex.IsMatch(password, "[a-z]"))
    {
        return "Password must contain a lowercase letter.";
    }

    // Require at least one number
    if (!Regex.IsMatch(password, "[0-9]"))
    {
        return "Password must contain a number.";
    }

    // Require at least one special character
    if (!Regex.IsMatch(password, "[^a-zA-Z0-9]"))
    {
        return "Password must contain a special character.";
    }

    // No validation errors
    return null;
}

static string? ValidateEmail(string? email)
{
    // Check if the email is empty
    if (string.IsNullOrWhiteSpace(email))
    {
        return "Email is required.";
    }

    // Remove whitespace from the beginning and end
    email = email.Trim();

    // Check the basic email format
    string pattern = @"^[^\s@]+@[^\s@]+\.[^\s@]+$";

    if (!Regex.IsMatch(email, pattern))
    {
        return "Please enter a valid email address.";
    }

    // No validation errors
    return null;
}




record class RegistrationData(string UserName, string FirstName, string LastName, DateOnly DOB, string Email, string Password);
