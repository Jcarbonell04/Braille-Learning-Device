
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Register controllers
builder.Services.AddControllers();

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
        // Avoid exposing database details to users
        return Results.Problem(
            "Could not connect to the database.",
            statusCode: 500);
    }
});

// Run the application
app.Run();
