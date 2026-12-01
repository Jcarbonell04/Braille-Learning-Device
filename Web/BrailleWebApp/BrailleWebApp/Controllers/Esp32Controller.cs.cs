
//using Microsoft.AspNetCore.Mvc;
//using System.Collections.Concurrent;
//using System.Threading;

//namespace BrailleWebApp.Controllers;

//[ApiController]
//[Route("api/esp32")]
//public class Esp32Controller : ControllerBase
//{
//    // Store characters received from the ESP32.
//    private static readonly ConcurrentQueue<CharacterEvent> receivedCharacters = new();

//    // Give every received character a unique ID.
//    private static long nextCharacterId = 0;

//    // Test ESP32 connection.
//    [HttpGet("test")]
//    public IActionResult TestConnection()
//    {
//        return Ok(new
//        {
//            message = "ESP32 successfully connected!"
//        });
//    }

//    // Receive a character from ESP32.
//    [HttpPost("character")]
//    public IActionResult ReceiveCharacter([FromBody] CharacterRequest request)
//    {
//        if (string.IsNullOrWhiteSpace(request.Character))
//        {
//            return BadRequest(new
//            {
//                message = "Character is required."
//            });
//        }

//        string character = request.Character.Trim().ToUpperInvariant();

//        if (character.Length != 1 || !char.IsLetter(character[0]))
//        {
//            return BadRequest(new
//            {
//                message = "Please send a single letter."
//            });
//        }

//        long characterId = Interlocked.Increment(ref nextCharacterId);

//        var newCharacter = new CharacterEvent
//        {
//            Id = characterId,
//            Character = character
//        };

//        receivedCharacters.Enqueue(newCharacter);

//        // Keep the queue from growing indefinitely.
//        while (receivedCharacters.Count > 1000)
//        {
//            receivedCharacters.TryDequeue(out _);
//        }

//        Console.WriteLine($"Received character: {character}");

//        return Ok(newCharacter);
//    }

//    // Retrieve characters received after a particular ID.
//    [HttpGet("characters")]
//    public IActionResult GetCharacters([FromQuery] long afterId = 0)
//    {
//        var newCharacters = receivedCharacters
//            .Where(c => c.Id > afterId)
//            .OrderBy(c => c.Id)
//            .ToList();

//        return Ok(newCharacters);
//    }

//    // Retrieve the latest character ID.
//    [HttpGet("characters/latest")]
//    public IActionResult GetLatestCharacterId()
//    {
//        return Ok(new
//        {
//            latestId = Interlocked.Read(ref nextCharacterId)
//        });
//    }
//}

//// JSON request model.
//public class CharacterRequest
//{
//    public string Character { get; set; } = string.Empty;
//}

//// Represents a received character.
//public class CharacterEvent
//{
//    public long Id { get; set; }

//    public string Character { get; set; } = string.Empty;
//}


using Microsoft.AspNetCore.Mvc;
using System.Collections.Concurrent;
using System.Linq;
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

    // Keyboard commands the ESP32 can send besides single letters.
    private static readonly string[] SpecialCommands =
    {
        "BACKSPACE",
        "ENTER",
        "SPACE",
        "LEFT",
        "RIGHT"
    };

    // Test ESP32 connection.
    [HttpGet("test")]
    public IActionResult TestConnection()
    {
        return Ok(new
        {
            message = "ESP32 successfully connected!"
        });
    }

    // Receive a character or command from ESP32.
    [HttpPost("characters")]
    public IActionResult ReceiveCharacter([FromBody] CharacterRequest request)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Character))
        {
            return BadRequest(new
            {
                message = "Character is required."
            });
        }

        string character = request.Character.Trim().ToUpperInvariant();

        bool isCommand = SpecialCommands.Contains(character);
        bool isLetter = character.Length == 1 && char.IsLetter(character[0]);

        if (!isCommand && !isLetter)
        {
            return BadRequest(new
            {
                message = "Send a single letter, BACKSPACE, SPACE, ENTER, LEFT, or RIGHT."
            });
        }

        long characterId = Interlocked.Increment(ref nextCharacterId);

        var newCharacter = new CharacterEvent
        {
            Id = characterId,
            Character = character
        };

        receivedCharacters.Enqueue(newCharacter);

        // Keep the queue from growing indefinitely.
        while (receivedCharacters.Count > 1000)
        {
            receivedCharacters.TryDequeue(out _);
        }

        Console.WriteLine($"Received: {character}");

        return Ok(newCharacter);
    }

    // Retrieve characters received after a particular ID.
    [HttpGet("characters")]
    public IActionResult GetCharacters([FromQuery] long afterId = 0)
    {
        var newCharacters = receivedCharacters
            .Where(c => c.Id > afterId)
            .OrderBy(c => c.Id)
            .ToList();

        return Ok(newCharacters);
    }

    // Retrieve the latest character ID.
    [HttpGet("characters/latest")]
    public IActionResult GetLatestCharacterId()
    {
        return Ok(new
        {
            latestId = Interlocked.Read(ref nextCharacterId)
        });
    }

    [HttpGet("version")]
    public IActionResult Version() => Ok(new { build = "post-characters-v2" });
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