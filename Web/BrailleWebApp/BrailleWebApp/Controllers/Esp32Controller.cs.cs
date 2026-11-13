
using Microsoft.AspNetCore.Mvc;
using System.Collections.Concurrent;
using System.Threading;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("api/esp32")]
public class Esp32Controller : ControllerBase
{
    // Store characters received from the ESP32.
    private static readonly ConcurrentQueue<CharacterEvent> receivedCharacters = new();

    // Give every received character a unique ID.
    private static long nextCharacterId = 0;

    [HttpGet("test")]
    public IActionResult TestConnection()
    {
        Console.WriteLine("ESP32 successfully connected!");

        return Ok("Hello ESP32! Backend is working.");
    }

    // Receive character from ESP32.
    [HttpPost("character")]
    public IActionResult ReceiveCharacter([FromBody] CharacterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Character))
        {
            return BadRequest("Character is required.");
        }

        string character = request.Character.Trim().ToUpper();

        long characterId = Interlocked.Increment(ref nextCharacterId);

        // Store the character and its unique ID.
        receivedCharacters.Enqueue(new CharacterEvent
        {
            Id = characterId,
            Character = character
        });

        // Keep the queue from growing indefinitely.
        while (receivedCharacters.Count > 1000)
        {
            receivedCharacters.TryDequeue(out _);
        }

        Console.WriteLine($"Received character: {character}");

        return Ok(new
        {
            message = "Character received successfully!",
            character = character,
            id = characterId
        });
    }

    //// Allow the lesson page to retrieve new characters.
    //[HttpGet("characters")]
    //public IActionResult GetCharacters([FromQuery] long afterId = 0)
    //{
    //    var characters = receivedCharacters
    //        .Where(c => c.Id > afterId)
    //        .OrderBy(c => c.Id)
    //        .ToList();

    //    return Ok(characters);
    //}

    // Get the ID of the latest received character.
    [HttpGet("characters/latest")]
    public IActionResult GetLatestCharacterId()
    {
        return Ok(new
        {
            latestId = Interlocked.Read(ref nextCharacterId)
        });
    }
}

// JSON request model.
public class CharacterRequest
{
    public string Character { get; set; } = string.Empty;
}

// Represents a received character.
public class CharacterEvent
{
    public long Id { get; set; }
    public string Character { get; set; } = string.Empty;
}
