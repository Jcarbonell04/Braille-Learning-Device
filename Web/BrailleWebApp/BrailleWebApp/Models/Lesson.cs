using System;
using System.Collections.Generic;

namespace BrailleWebApp.Models;

public partial class Lesson
{
    public long LessonId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public string? Letter { get; set; }

    public virtual ICollection<UserProgress> UserProgresses { get; set; } = new List<UserProgress>();
}
