
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp;
using BrailleWebApp.Data;
using Npgsql;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;



var builder = WebApplication.CreateBuilder(args);

// Register controller services.
builder.Services.AddControllers();

// Get the database connection string.
string connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing from appsettings.json");

// Register Entity Framework Core with PostgreSQL.
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

// Register DatabaseService.
builder.Services.AddScoped<DatabaseService>();

// Register CORS services.
builder.Services.AddCors();

var app = builder.Build();

// Configure CORS.
app.UseCors(x => x
    .AllowAnyMethod()
    .AllowAnyHeader()
    .SetIsOriginAllowed(origin => true));

// Serve index.html when visiting "/".
app.UseDefaultFiles();

// Serve HTML, CSS, JavaScript, and other files from wwwroot.
app.UseStaticFiles();

// Map controller endpoints.
app.MapControllers();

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

app.MapPost("/register", async (RegistrationData rd,DatabaseService databaseService) =>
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
     return Results.BadRequest(new{ message = "Date of birth is required."});
    

    // Get the non-nullable DateOnly value.
    DateOnly dob = rd.DOB.Value;

    // Ensure the date of birth is in the past.
    if (dob >= DateOnly.FromDateTime(DateTime.Today))
     return Results.BadRequest(new{ message = "Date of birth must be in the past."});



    //// Check whether the username already exists.
    //if (await databaseService.UsernameExistsAsync(userName))
    //{
    //    return Results.Conflict(new { message = "Username is already taken." });
    //}

    //// Check whether the email already exists.
    //if (await databaseService.EmailExistsAsync(email))
    //{
    //    return Results.Conflict(new { message = "Email is already registered." });
    //}


    // Hash the password before storing it in the database.
    string passwordHash = PasswordHasher.HashPassword(password);


    //// Calculate the user's age.
    //DateOnly today = DateOnly.FromDateTime(DateTime.Today);

    //int age = today.Year - dob.Year;

    //// Adjust the age if the birthday has not occurred yet this year.
    //if (dob > today.AddYears(-age))
    //{
    //    age--;
    //}

    //// Assign the user type based on age.
    //string userType = age < 18 ? "Student" : "Individual";


    var user = new BrailleWebApp.Model.User
    {
        UserName = userName,
        FirstName = firstName,
        LastName = lastName,
        Email = email,
        DateOfBirth = dob,
        PasswordHash = passwordHash,
        UserType = "Student",
        ParentId = 1
        //CreatedAt = DateTime.UtcNow,
        
    };

    try
    {
        // Save the user to Supabase through EF Core.
        await databaseService.RegisterUserAsync(user);

        return Results.Ok(new{message = "Registration successful."});
    }
    catch (DbUpdateException ex)
    {
        Console.WriteLine($"Database update failed: {ex.Message}");

        return Results.Problem(
            detail: "Registration could not be completed. Check whether the username or email is already registered.",
            statusCode: StatusCodes.Status409Conflict);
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
    if (username.StartsWith('.') || username.StartsWith('_') ||username.EndsWith('.') || username.EndsWith('_'))
     return "Username cannot start or end with a dot or underscore.";
    

    // Valid username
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




record class RegistrationData(string UserName, string FirstName, string LastName, DateOnly? DOB, string Email, string Password);

