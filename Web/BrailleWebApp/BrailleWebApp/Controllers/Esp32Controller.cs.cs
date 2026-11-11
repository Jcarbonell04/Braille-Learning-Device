
using Microsoft.AspNetCore.Mvc;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("api/esp32")]
public class Esp32Controller : ControllerBase
{
    [HttpGet("test")]
    public IActionResult TestConnection()
    {
        Console.WriteLine("ESP32 successfully connected!");

        return Ok("Hello ESP32! Backend is working.");
    }
}
