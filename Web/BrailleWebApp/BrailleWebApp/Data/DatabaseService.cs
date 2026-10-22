
using Microsoft.EntityFrameworkCore;

namespace BrailleWebApp.Data
{
    public class DatabaseService
    {
        private readonly AppDbContext _db;

        // Receive the EF Core database context.
        public DatabaseService(AppDbContext db)
        {
            _db = db;
        }

        // Tests the connection to the database.
        public async Task<bool> TestConnectionAsync()
        {
            return await _db.Database.CanConnectAsync();
        }

        // Retrieves usernames from the database.
        public async Task<List<string>> GetUsersAsync()
        {
            return await _db.Users
                .AsNoTracking()
                .OrderBy(user => user.UserName)
                .Select(user => user.UserName)
                .ToListAsync();
        }

        // Adds a new user to the database.
        public async Task RegisterUserAsync(Model.User user)
        {
            // Track the new user with EF Core.
            _db.Users.Add(user);

            // Insert the user into the database.
            await _db.SaveChangesAsync();
        }

        // Checks whether the username already exists.
        //public async Task<bool> UsernameExistsAsync(string userName)
        //{
        //    return await _db.Users
        //        .AnyAsync(user => user.UserName == userName);
        //}

        // Checks whether the email already exists.
        //public async Task<bool> EmailExistsAsync(string email)
        //{
        //    return await _db.Users
        //        .AnyAsync(user => user.Email == email);
        //}
    }
}
