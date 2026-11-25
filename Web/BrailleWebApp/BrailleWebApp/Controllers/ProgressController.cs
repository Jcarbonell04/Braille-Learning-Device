
using BrailleWebApp.Data;
using BrailleWebApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("api/progress")]
[Authorize]
public class ProgressController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProgressController(AppDbContext db)
    {
        _db = db;
    }

    [HttpPost("complete")]
    public async Task<IActionResult> CompleteLesson(
        [FromBody] ProgressRequest request)
    {
        // Get the logged-in user's ID from their authentication claim.
        string? userIdClaim =
            User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!long.TryParse(userIdClaim, out long userId))
        {
            return Unauthorized(new
            {
                message = "Unable to identify the logged-in user."
            });
        }

        // Check that the lesson exists.
        var lesson = await _db.Lessons
            .FirstOrDefaultAsync(l => l.LessonId == request.LessonId);

        if (lesson == null)
        {
            return NotFound(new
            {
                message = "Lesson not found."
            });
        }

        // Create the progress record.
        var progress = new UserProgress
        {
            UserId = userId,
            LessonId = request.LessonId,
            StartTime = request.StartTime,
           //EndTime = request.EndTime,
            CompletedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            TotalCharacters = request.TotalCharacters,
            CorrectAttempts = request.CorrectAttempts,
            IncorrectAttempts = request.IncorrectAttempts,
            Accuracy = request.Accuracy,
            WPM = request.WPM,
            Completed = true,
            DurationSeconds = request.DurationSeconds
        };

        _db.UserProgresses.Add(progress);

        await _db.SaveChangesAsync();

        return Ok(new
        {
            message = "Lesson progress saved successfully.",
            progressId = progress.ProgressId
        });
    }
}

// Data received from the frontend.
public class ProgressRequest
{
    public long LessonId { get; set; }

    public DateTime? StartTime { get; set; }

    public DateTime? EndTime { get; set; }

    public long? TotalCharacters { get; set; }

    public long? CorrectAttempts { get; set; }

    public long? IncorrectAttempts { get; set; }

    public decimal? Accuracy { get; set; }

    public decimal? WPM { get; set; }

    public long? DurationSeconds { get; set; }
}
