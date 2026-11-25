
namespace BrailleWebApp.Models;

public partial class UserProgress
{
    public long ProgressId { get; set; }

    public long? UserId { get; set; }

    public long? LessonId { get; set; }

    public decimal? Accuracy { get; set; }

    public DateTime? CompletedAt { get; set; }

    public DateTime? StartTime { get; set; }

    //public DateTime? EndTime { get; set; }

    public long? TotalCharacters { get; set; }

    public long? DurationSeconds { get; set; }

    public long? CorrectAttempts { get; set; }

    public long? IncorrectAttempts { get; set; }

    public decimal? WPM { get; set; }

    public bool? Completed { get; set; }

    public DateTime? CreatedAt { get; set; }

    public virtual Lesson? Lesson { get; set; }

    public virtual User? User { get; set; }
}
