using System;
using System.Collections.Generic;

namespace BrailleWebApp.Models;

public partial class UserProgress
{
    public long ProgressId { get; set; }

    public long? UserId { get; set; }

    public long? LessonId { get; set; }

    public decimal? Accuracy { get; set; }

    public DateTime? CompletedAt { get; set; }

    public virtual Lesson? Lesson { get; set; }

    public virtual User? User { get; set; }
}
