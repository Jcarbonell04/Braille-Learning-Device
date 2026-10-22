namespace BrailleWebApp.Model
{
    public class User
    {

        public int UserId {  get; set; }

        public string UserName { get; set; } = string.Empty;

        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;

        public DateOnly DateOfBirth { get; set; }

        public string? UserType { get; set; } 

        public int ParentId { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public string?PasswordHash { get; set; }

        public string?Email { get; set; }

        //public Parent? Parent { get; set; }  
       

       
    }
}
