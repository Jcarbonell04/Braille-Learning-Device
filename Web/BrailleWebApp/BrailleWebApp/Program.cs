var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

// 1. Enable default file mapping (e.g., maps "/" to "/index.html")
app.UseDefaultFiles(); 

// 2. Enable serving the actual static files from wwwroot
app.UseStaticFiles();  

app.MapGet("/", () => "Hello World!");

app.Run();
