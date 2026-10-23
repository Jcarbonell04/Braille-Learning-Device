using System;
using System.Collections.Generic;

namespace BrailleWebApp.Models;

public partial class Parent
{
    public int ParentId { get; set; }

    public string ParentName { get; set; } = null!;

    public string ParentEmail { get; set; } = null!;

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
