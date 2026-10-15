
using Npgsql;

namespace BrailleWebApp.Data
{
    public class DatabaseService
    {
        private readonly string _connectionString;

        public DatabaseService(IConfiguration configuration)
        {
            _connectionString =
                configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "DefaultConnection is missing.");
        }

        public async Task<bool> TestConnectionAsync()
        {
            await using var connection =
                new NpgsqlConnection(_connectionString);

            await connection.OpenAsync();

            return true;
        }


        public async Task<List<string>> GetUsersAsync()
        {
            var users = new List<string>();

            await using var connection =
                new NpgsqlConnection(_connectionString);

            await connection.OpenAsync();

            const string sql =
                """SELECT "UserName" FROM public."User" ORDER BY "UserName" """;

            await using var command =
                new NpgsqlCommand(sql, connection);

            await using var reader =
                await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                users.Add(reader.GetString(0));
            }

            return users;
        }

        public async Task AddTestUserAsync()
        {
            await using var connection =
                new NpgsqlConnection(_connectionString);

            await connection.OpenAsync();

            const string sql = """
        INSERT INTO public."Users"
            ("UserName", "FirstName", "LastName",
             "Email", "DateofBirth", "CreatedAt",
             "UserType", "PasswordHash")
        VALUES
            (@username, @firstName, @lastName,
             @email, @dob, @createdAt,
             @userType, @passwordHash)
        """;

            await using var command = new NpgsqlCommand(sql, connection);

            command.Parameters.AddWithValue("username", "teststudent");
            command.Parameters.AddWithValue("firstName", "Test");
            command.Parameters.AddWithValue("lastName", "Student");
            command.Parameters.AddWithValue("email", "teststudent@example.com");
            command.Parameters.AddWithValue("dob", new DateOnly(2010, 5, 15));
            command.Parameters.AddWithValue("createdAt", DateTime.UtcNow);
            command.Parameters.AddWithValue("userType", "Student");

            // Placeholder only: replace with a real password hash
            // before implementing authentication.
            command.Parameters.AddWithValue("passwordHash", "TEST_HASH");

            await command.ExecuteNonQueryAsync();
        }

    }
}
