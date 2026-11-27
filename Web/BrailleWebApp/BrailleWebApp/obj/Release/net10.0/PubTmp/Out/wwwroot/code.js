
// Store the base URL of the ASP.NET Core API.
const baseUrl = window.location.origin;

// Run when the document has finished loading.
$(() => {
    // Call login() when the Login button is clicked.
    $('#Loginbttn').on('click', login);

    // Call register() when the Register button is clicked.
    $('#registerbttn').on('click', register);
});


/*******************************************
 * Function: register()
 * Purpose : Validates the registration form
 *           and sends the user's information
 *           to the server to create an account.
 * Inputs  : None - Retrieves the username,
 *           first name, last name, and password
 *           from the HTML input fields.
 * Output  : Displays validation error messages
 *           if any input is invalid; otherwise,
 *           sends a POST request to the server.
 *******************************************/
function register() {
    // Get the values entered by the user.
    let userName = ($('#rUsername').val() || "").trim();
    let firstName = ($('#FirstName').val() || "").trim();
    let lastName = ($('#LastName').val() || "").trim();
    let password = $('#rPassword').val() || "";

    // Get the element used to display messages.
    let displayMessage = $('#displayMessage');

    // Validate the username.
    let usernameError = validateUsername(userName);

    // Stop registration if the username is invalid.
    if (usernameError !== null) {
        $('#rUsername').focus();
        displayMessage.text(usernameError);
        return;
    }

    // Check whether the first name is empty.
    if (firstName === "") {
        $('#FirstName').focus();
        displayMessage.text("First name can't be empty.");
        return;
    }

    // Check whether the last name is empty.
    if (lastName === "") {
        $('#LastName').focus();
        displayMessage.text("Last name can't be empty.");
        return;
    }

    // Validate the password.
    let passwordError = checkPasswordStrength(password);

    // Stop registration if the password is invalid.
    if (passwordError !== null) {
        $('#rPassword').focus();
        displayMessage.text(passwordError);
        return;
    }

    // Create an object containing the registration information.
    // Property names must match the C# server model.
    let data =
    {
        UserName: userName,
        FirstName: firstName,
        LastName: lastName,
        Password: password
    };

    // Send the registration information to the server.
    makeAjaxCall(
        baseUrl + "/register",
        "POST",
        data,
        "JSON",
        authenticationSuccess,
        errorHandler
    );
}


/*******************************************
 * Function: login()
 * Purpose : Validates the login input fields
 *           and sends the login credentials
 *           to the server for authentication.
 * Inputs  : None - Retrieves the username and
 *           password from the HTML input fields.
 * Output  : Displays validation messages if
 *           inputs are missing; otherwise,
 *           sends a POST request to the server.
 *******************************************/
function login() {
    // Get the username and remove leading/trailing spaces.
    let userName = ($('#lUsername').val() || "").trim();

    // Get the password entered by the user.
    let password = $('#lPassword').val() || "";

    // Get the element used to display messages.
    let displayMessage = $('#displayMessage');

    // Check whether the username is empty.
    if (userName === "") {
        $('#lUsername').focus();
        displayMessage.text("Username is required.");
        return;
    }

    // Check whether the password is empty.
    if (password === "") {
        $('#lPassword').focus();
        displayMessage.text("Password is required.");
        return;
    }

    // Create an object containing the login credentials.
    // Property names must match the C# server model.
    let data =
    {
        UserName: userName,
        Password: password
    };

    // Send the login credentials to the server.
    makeAjaxCall(
        baseUrl + "/login",
        "POST",
        data,
        "JSON",
        authenticationSuccess,
        errorHandler
    );
}


/*******************************************
 * Function: checkPasswordStrength()
 * Purpose : Checks whether a password meets
 *           the required strength rules.
 * Inputs  : password - The password string
 *           entered by the user.
 * Output  : Returns an error message if a
 *           rule fails; otherwise, returns null.
 *******************************************/
function checkPasswordStrength(password) {
    // Check whether the password is empty.
    if (!password)
        return "Password is required.";

    // Check that the password contains at least 8 characters.
    if (password.length < 8)
        return "Password must be at least 8 characters long.";

    // Check for at least one uppercase letter.
    if (!/[A-Z]/.test(password))
        return "Password must contain an uppercase letter.";

    // Check for at least one lowercase letter.
    if (!/[a-z]/.test(password))
        return "Password must contain a lowercase letter.";

    // Check for at least one number.
    if (!/[0-9]/.test(password))
        return "Password must contain a number.";

    // Check for at least one special character.
    if (!/[^a-zA-Z0-9]/.test(password))
        return "Password must contain a special character.";

    // All password requirements have been satisfied.
    return null;
}


/*******************************************
 * Function: validateUsername()
 * Purpose : Checks whether a username meets
 *           the registration requirements.
 * Inputs  : userName - The username entered
 *           by the user.
 * Output  : Returns an error message if the
 *           username is invalid, or null if
 *           the username is valid.
 *******************************************/
function validateUsername(userName) {
    // Check whether the username is empty.
    if (!userName)
        return "Username is required.";

    // Check that the username contains at least 7 characters.
    if (userName.length < 7)
        return "Username must be at least 7 characters long.";

    // Allow only letters, numbers, periods and underscores.
    const pattern = /^[a-zA-Z0-9._]+$/;

    if (!pattern.test(userName))
        return "Username can only contain letters, numbers, dots, and underscores.";

    // Prevent usernames from starting or ending with a dot or underscore.
    if (userName.startsWith('.') || userName.startsWith('_') ||
        userName.endsWith('.') || userName.endsWith('_')) {
        return "Username cannot start or end with a dot or underscore.";
    }

    // Username passed all validation checks.
    return null;
}


/*******************************************
 * Function: authenticationSuccess()
 * Purpose : Handles a successful response
 *           from the server after login or
 *           registration.
 * Inputs  : serverData - Contains the response
 *           data returned by the server.
 * Output  : Redirects the user to the start page.
 *******************************************/
function authenticationSuccess(serverData) {
    // Display the message returned by the server.
    $('#displayMessage').text(serverData.message);

    // Redirect the user to the start page.
    window.location.replace("/PrivatePages/start.html");
}


/*************************************************
 * Function: errorHandler()
 * Purpose : Handles errors that occur during AJAX
 *           requests to the server.
 * Inputs  : jqXHR - Contains the server response
 *                   and HTTP status information.
 *           textStatus - Describes the type of error.
 *           errorThrown - Contains the error message.
 * Output  : Displays the server's error message if
 *           one is available; otherwise, displays
 *           a general error message.
 *************************************************/
function errorHandler(jqXHR, textStatus, errorThrown) {
    // Display error information in the browser console.
    console.log("HTTP Status:", jqXHR.status);
    console.log("Text Status:", textStatus);
    console.log("Error Thrown:", errorThrown);

    // Check whether the server returned a JSON error message.
    if (jqXHR.responseJSON?.message) {
        $('#displayMessage').text(jqXHR.responseJSON.message);
    }
    else {
        $('#displayMessage').text(
            "Server error. Please try again later."
        );
    }
}


/*******************************************
 * Function: makeAjaxCall()
 * Purpose : Handles AJAX requests between
 *           the frontend and ASP.NET Core API.
 * Inputs  :
 *    serverURL - URL of the server endpoint.
 *    reqMethod - HTTP request method.
 *    clientData - Data sent to the server.
 *    serverResponseType - Expected response format.
 *    success - Function called on success.
 *    errorHandler - Function called on failure.
 * Output  : Sends an AJAX request to the server.
 *******************************************/
function makeAjaxCall(
    serverURL,
    reqMethod,
    clientData,
    serverResponseType,
    success,
    errorHandler
) {
    $.ajax({
        url: serverURL,
        type: reqMethod,
        contentType: "application/json; charset=utf-8",
        data: JSON.stringify(clientData),
        dataType: serverResponseType,
        success: success,
        error: errorHandler
    });
}
