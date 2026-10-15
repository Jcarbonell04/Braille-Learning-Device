namespace BrailleWebApp.Model
{
    public class User
    {

        public int UserID {  get; set; }

        public string UserName { get; set; } = string.Empty;

        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;

        public DateOnly DateofBirth { get; set; }

        public string UserType { get; set; } = "Student";

        public int? ParentId { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public string PasswordHash { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;

        public Parent? Parent { get; set; }  
       

       
    }
}
