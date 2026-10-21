
using Microsoft.EntityFrameworkCore;
using BrailleWebApp.Model;

namespace BrailleWebApp.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {

        }

        // Provides access to the User table.
        public DbSet<User> Users => Set<User>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Map the model to the existing Supabase table.
            modelBuilder.Entity<User>()
                .ToTable("User", "public");
        }
    }
}
