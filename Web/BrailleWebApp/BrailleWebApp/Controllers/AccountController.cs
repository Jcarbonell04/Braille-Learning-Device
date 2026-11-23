
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

using BrailleWebApp;
using BrailleWebApp.Data;
using BrailleWebApp.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace BrailleWebApp.Controllers;

[ApiController]
[Route("")]
public class AccountController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<AccountController> _logger;

    public AccountController(
        AppDbContext db,
        ILogger<AccountController> logger)
    {
        _db = db;
        _logger = logger;
    }

    // REGISTER
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting("RegisterLimit")]
    public async Task<IActionResult> Register(
        [FromBody] RegistrationData rd)
    {
        if (string.IsNullOrWhiteSpace(rd.UserName))
            return BadRequest(new
            {
                message = "Username can't be empty."
            });

        if (string.IsNullOrWhiteSpace(rd.FirstName))
            return BadRequest(new
            {
                message = "First name can't be empty."
            });

        if (string.IsNullOrWhiteSpace(rd.LastName))
            return BadRequest(new
            {
                message = "Last name can't be empty."
            });

        if (string.IsNullOrWhiteSpace(rd.Password))
            return BadRequest(new
            {
                message = "Password can't be empty."
            });

        string userName = rd.UserName.Trim();
        string firstName = rd.FirstName.Trim();
        string lastName = rd.LastName.Trim();
        string password = rd.Password;

        string? usernameError = ValidateUsername(userName);

        if (usernameError != null)
            return BadRequest(new
            {
                message = usernameError
            });

        string? passwordError = ValidatePassword(password);

        if (passwordError != null)
            return BadRequest(new
            {
                message = passwordError
            });

        if (await _db.Users.AnyAsync(
            u => u.UserName.ToLower() == userName.ToLower()))
        {
            return Conflict(new
            {
                message = "Username is already taken."
            });
        }

        string passwordHash = PasswordHasher.HashPassword(password);

        var user = new User
        {
            UserName = userName,
            FirstName = firstName,
            LastName = lastName,
            PasswordHash = passwordHash
        };

        try
        {
            _db.Users.Add(user);

            await _db.SaveChangesAsync();

            var claims = new List<Claim>
            {
                new Claim(
                    ClaimTypes.NameIdentifier,
                    user.UserId.ToString()),

                new Claim(
                    ClaimTypes.Name,
                    user.UserName)
            };

            var identity = new ClaimsIdentity(
                claims,
                CookieAuthenticationDefaults.AuthenticationScheme);

            var principal = new ClaimsPrincipal(identity);

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal);

            return Ok(new
            {
                message = "Registration successful."
            });
        }
        catch (DbUpdateException ex)
        {
            _logger.LogError(ex, "Registration database error");

            return Problem(
                detail : "Registration could not be completed.",
                statusCode : StatusCodes.Status500InternalServerError);
        }
    }

    // LOGIN
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("LoginLimit")]
    public async Task<IActionResult> Login(
        [FromBody] LoginData ld)
    {
        if (string.IsNullOrWhiteSpace(ld.UserName))
            return BadRequest(new
            {
                message = "Username can't be empty."
            });

        if (string.IsNullOrEmpty(ld.Password))
            return BadRequest(new
            {
                message = "Password can't be empty."
            });

        try
        {
            string userName = ld.UserName.Trim();

            var user = await _db.Users.FirstOrDefaultAsync(
                u => u.UserName.ToLower() == userName.ToLower());

            if (user == null ||
                !PasswordHasher.VerifyPassword(
                    ld.Password,
                    user.PasswordHash))
            {
                return Unauthorized(new
                {
                    message = "Invalid username or password."
                });
            }

            var claims = new List<Claim>
            {
                new Claim(
                    ClaimTypes.NameIdentifier,
                    user.UserId.ToString()),

                new Claim(
                    ClaimTypes.Name,
                    user.UserName)
            };

            var identity = new ClaimsIdentity(
                claims,
                CookieAuthenticationDefaults.AuthenticationScheme);

            var principal = new ClaimsPrincipal(identity);

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal);

            return Ok(new
            {
                message = "Login successful."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Login endpoint failed");

            return Problem(
                detail : "An internal server error occurred during login.",
                statusCode : StatusCodes.Status500InternalServerError);
        }
    }

    // LOGOUT
    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(
            CookieAuthenticationDefaults.AuthenticationScheme);

        return Ok(new
        {
            message = "Logout successful."
        });
    }

    // CURRENT ACCOUNT
    [HttpGet("my-account")]
    [Authorize]
    public IActionResult MyAccount()
    {
        string? username = User.Identity?.Name;

        return Ok(new
        {
            message = "Access granted.",
            username
        });
    }

    // USERNAME VALIDATION
    private static string? ValidateUsername(string? username)
    {
        if (string.IsNullOrWhiteSpace(username))
            return "Username is required.";

        username = username.Trim();

        if (username.Length < 7)
            return "Username must be at least 7 characters long.";

        if (!Regex.IsMatch(username, @"^[a-zA-Z0-9._]+$"))
            return "Username can only contain letters, numbers, dots, and underscores.";

        if (username.StartsWith('.') ||
            username.StartsWith('_') ||
            username.EndsWith('.') ||
            username.EndsWith('_'))
        {
            return "Username cannot start or end with a dot or underscore.";
        }

        return null;
    }

    // PASSWORD VALIDATION
    private static string? ValidatePassword(string? password)
    {
        if (string.IsNullOrEmpty(password))
            return "Password is required.";

        if (password.Length < 8)
            return "Password must be at least 8 characters long.";

        if (!Regex.IsMatch(password, "[A-Z]"))
            return "Password must contain an uppercase letter.";

        if (!Regex.IsMatch(password, "[a-z]"))
            return "Password must contain a lowercase letter.";

        if (!Regex.IsMatch(password, "[0-9]"))
            return "Password must contain a number.";

        if (!Regex.IsMatch(password, "[^a-zA-Z0-9]"))
            return "Password must contain a special character.";

        return null;
    }
}

// REQUEST MODELS
public record RegistrationData(
    string UserName,
    string FirstName,
    string LastName,
    string Password);

public record LoginData(
    string UserName,
    string Password);
