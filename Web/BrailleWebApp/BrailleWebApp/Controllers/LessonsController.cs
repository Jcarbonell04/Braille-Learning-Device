
// Name: Samuel Aklamanu
// Project: Braille Learning Web App
// File: LessonsController.cs

using BrailleWebApp.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("")]
[Authorize]
public class LessonsController : ControllerBase
{
    private readonly AppDbContext _db;

    public LessonsController(AppDbContext db)
    {
        _db = db;
    }

    // GET ALL LESSONS
    [HttpGet("GetLessons")]
    public async Task<IActionResult> GetLessons()
    {
        // Get the ID of the logged-in user.
        string? userIdClaim = User.FindFirst(
            ClaimTypes.NameIdentifier)?.Value;

        if (!long.TryParse(userIdClaim, out long userId))
            return Unauthorized();

        // Retrieve all lessons and the user's completion information.
        var lessons = await _db.Lessons
            .OrderBy(l => l.LessonId)
            .Select(l => new
            {
                l.LessonId,
                l.Title,
                l.Description,

                // Check whether the user has completed this lesson.
                IsCompleted = _db.UserProgresses.Any(p =>
                    p.UserId == userId &&
                    p.LessonId == l.LessonId &&
                    p.Completed == true),

                // Get the most recent successful completion date.
                LastCompletedAt = _db.UserProgresses
                    .Where(p =>
                        p.UserId == userId &&
                        p.LessonId == l.LessonId &&
                        p.Completed == true)
                    .Max(p => (DateTime?)p.CompletedAt)
            })
            .ToListAsync();

        return Ok(lessons);
    }

    // GET A SPECIFIC LESSON
    [HttpGet("GetLesson/{lessonId:int}")]
    public async Task<IActionResult> GetLesson(int lessonId)
    {
        var lesson = await _db.Lessons
            .FirstOrDefaultAsync(l => l.LessonId == lessonId);

        if (lesson == null)
            return NotFound();

        return Ok(lesson);
    }

    // GET CURRENT USER
    [HttpGet("GetCurrentUser")]
    public IActionResult GetCurrentUser()
    {
        // Get the username from the authentication cookie claims.
        string? username = User.FindFirst(
            ClaimTypes.Name)?.Value;

        return Ok(new
        {
            userName = username
        });
    }
}
