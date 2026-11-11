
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

    // Receive character from ESP32
    [HttpPost("character")]
    public IActionResult ReceiveCharacter([FromBody] CharacterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Character))
        {
            return BadRequest("Character is required.");
        }

        Console.WriteLine(
            $"Received character: {request.Character}"
        );

        return Ok(new
        {
            message = "Character received successfully!",
            character = request.Character
        });
    }
}

// JSON request model
public class CharacterRequest
{
    public string Character { get; set; } = string.Empty;
}
