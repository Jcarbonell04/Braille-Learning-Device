using System;
using System.Security.Cryptography;

namespace BrailleWebApp
{
    public static class PasswordHasher
    {
        // Hashes a password before it is stored in the database.
        public static string HashPassword(string password)
        {
            // Generate a random salt for this password.
            byte[] salt = RandomNumberGenerator.GetBytes(16);

            // Hash the password using PBKDF2 with SHA-256.
            byte[] hash = Rfc2898DeriveBytes.Pbkdf2
             (
                password,
                salt,
                600000,
                HashAlgorithmName.SHA256,
                32
             );

            // Combine the salt and hash into one string.
            return $"{Convert.ToBase64String(salt)}:{Convert.ToBase64String(hash)}";
        }

        // Checks whether a password matches its stored hash.
        public static bool VerifyPassword(
            string password,
            string storedHash)
        {
            // Separate the salt and hash.
            string[] parts = storedHash.Split(':');

            if (parts.Length != 2)
            {
                return false;
            }

            byte[] salt = Convert.FromBase64String(parts[0]);
            byte[] expectedHash = Convert.FromBase64String(parts[1]);

            // Hash the entered password using the original salt.
            byte[] actualHash = Rfc2898DeriveBytes.Pbkdf2(
                password,
                salt,
                600000,
                HashAlgorithmName.SHA256,
                32
            );

            // Compare hashes without an ordinary early-exit comparison.
            return CryptographicOperations.FixedTimeEquals(
                actualHash,
                expectedHash
            );
        }
    }
}