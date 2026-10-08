using Npgsql;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

// 1. Enable default file mapping (e.g., maps "/" to "/index.html")
app.UseDefaultFiles(); 

// 2. Enable serving the actual static files from wwwroot
app.UseStaticFiles();

string connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

app.MapGet("/", () => "Hello World!");


app.MapGet("/test-db", async () =>
{
    try
    {
        await using var connection =
            new NpgsqlConnection(connectionString);

        await connection.OpenAsync();

        return "Connected to Supabase!";
    }
    catch (Exception ex)
    {
        return $"Database error: {ex.Message}";
    }
});

app.Run();
