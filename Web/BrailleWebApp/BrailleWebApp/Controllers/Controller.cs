// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("api/health")]
public class DatabaseHealthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<DatabaseHealthController> _logger;

    public DatabaseHealthController(
        AppDbContext db,
        ILogger<DatabaseHealthController> logger)
    {
        _db = db;
        _logger = logger;
    }

    // DATABASE CONNECTION CHECK
    [HttpGet("database")]
    [AllowAnonymous]
    public async Task<IActionResult> CheckDatabase()
    {
        try
        {
            await _db.Database.OpenConnectionAsync();
            await _db.Database.CloseConnectionAsync();

            return Ok(new
            {
                message = "Database connected successfully."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Database connection error");

            return Problem(
                detail : ex.GetType().Name + ": " + ex.Message,
                statusCode: StatusCodes.Status500InternalServerError
            );
        }
    }
}