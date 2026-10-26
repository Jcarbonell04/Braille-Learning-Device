// Store the base URL of the ASP.NET Core API.
let baseUrl = "https://localhost:7088";
$(() =>
{
    // Display a message in the console to confirm the page has loaded.
    console.log('on page load');

    // Call the login() function when the Login button is clicked.
    $('#Loginbttn').on('click', login);

    // Call the register() function when the Register button is clicked.
    $('#registerbttn').on('click', register);

});

function register()
{
    // Display a message in the console when the Register button is clicked.
    console.log('register button hass been clicked');

    // Get the values entered by the user in the registration form.
    let userName = $('#rUsername').val();
    let firstName = $('#FirstName').val();
    let lastName = $('#LastName').val();
    let password = $('#rPassword').val();
    let messageDisplay = $('#displayMessage');

   // Validate the username using the validateUsername() function.
   //The function returns null if the username is valid.
    let usernameError = validateUsername(userName);

   // Stop registration if the username is invalid.
    if (usernameError !== null)
    {
       // Move the cursor to the username field.
        $('#Username').focus();

       // Display the reason the username is invalid.
        messageDisplay.text(usernameError);
        return;
    }

    //Check whether the first name is empty or contains only spaces.
    if (firstName.trim() === "")
    {
       // Move the cursor to the first name field.
        $('#FirstName').focus();

        //Display an error message and stop registration.
        console.log("first name can't be empty");
        messageDisplay.text("first name can't be empty");
        return;
    }

    //Check whether the last name is empty or contains only spaces.
    if (lastName.trim() === "")
    {
       // Move the cursor to the last name field.
        $('#LastName').focus();

        //Display an error message and stop registration.
        messageDisplay.text("last name can't be empty");
        return;
    }

   
    //Check whether the password meets the required strength rules.
    let passwordError = checkPasswordStrength(password);

   // Stop registration if the password does not meet those rules.
    if (passwordError !== null)
    {
        //Move the cursor to the password field.
        $('#password').focus();

        //Display the password validation error.
        //console.log(passwordError);
        messageDisplay.text(passwordError);
        return;
    }

    // Create an object containing the registration information.
    // The property names must match the data expected by the server.
    let data =
    {
        UserName: userName,
        FirstName: firstName,
        LastName: lastName,
        Password: password
    };

    // Send the registration data to the server using an HTTP POST request.
    // RegisterionSucess() runs if the request succeeds.
    // errorHandler() runs if the request fails.
    MakeAjaxCall(baseUrl + "/register", "POST", data, "JSON", RegistrationSuccess,errorHandler);
}



function login()
{
    console.log('log in button has been preesed');
    let userName = $('#lUsername').val().trim();
    let password = $('#lPassword').val();
   let displayMessage = $('#displayMessage');

    if (userName === "")
    {
        $('#lUsername').focus();

        displayMessage.text("Username is required.");

        return;
    }
        

    if (password === "")
    {
        $('#lPassword').focus();
        displayMessage.text("Password is required.");
        return;

    }
      

    let data =
    {
        UserName: userName,
        Password: password
    };

    // Send the registration data to the server using an HTTP POST request.
    // RegisterionSucess() runs if the request succeeds.
    // errorHandler() runs if the request fails.
    MakeAjaxCall(baseUrl + "/login", "POST", data, "JSON", LoginSuccess, errorHandler);
}


/*******************************************
 * Function: checkPasswordStrength
 * Purpose : check password strength
 * Inputs  : password string 
 * Output  : 
 *******************************************/
function checkPasswordStrength(password)
{
    // Check if the password is empty
    if (!password)
        return "Password is required.";

    // Check minimum length
    if (password.length < 8)
        return "Password must be at least 8 characters long.";

    // Require at least one uppercase letter
    if (!/[A-Z]/.test(password))
        return "Password must contain an uppercase letter.";

    // Require at least one lowercase letter
    if (!/[a-z]/.test(password))
        return "Password must contain a lowercase letter.";

    // Require at least one number
    if (!/[0-9]/.test(password))
        return "Password must contain a number.";

    // Require at least one special character
    if (!/[^a-zA-Z0-9]/.test(password))
        return "Password must contain a special character.";

    // No validation errors
    return null;
}


/*******************************************
 * Function: validateUsername()
 * Purpose : Checks whether a username meets
 *           the registration requirements.
 * Inputs  : username - The username entered
 *           by the user.
 * Output  : Returns an error message if the
 *           username is invalid, or null if
 *           the username is valid.
 *******************************************/
function validateUsername(username)
{
    // Check whether the username is empty or contains only spaces.
    if (!username || username.trim() === "")
        return "Username is required.";

    // Remove whitespace from the beginning and end of the username.
    username = username.trim();

    // Ensure the username contains at least 7 characters.
    if (username.length < 7)
        return "Username must be at least 7 characters long.";

    // Create a regular expression that allows only letters, numbers,
    // periods (.) and underscores (_).
    const pattern = /^[a-zA-Z0-9._]+$/;

    // Check whether the username contains any characters not allowed
    // by the regular expression.
    if (!pattern.test(username))
        return "Username can only contain letters, numbers, dots, and underscores.";

    // Prevent the username from starting or ending with a period or underscore.
    if (username.startsWith('.') || username.startsWith('_') ||
        username.endsWith('.') || username.endsWith('_'))
        return "Username cannot start or end with a dot or underscore.";

    // Return null to indicate that the username passed all validation checks.
    return null;
}


/*******************************************
 * Function: RegisterionSucess()
 * Purpose : Handles a successful response
 *           from the server after registration.
 * Inputs  : serverdata - Contains the response
 *           data returned by the server.
 *           serverStatus - Indicates the status
 *           of the successful AJAX request.
 * Output  : Displays the server response data
 *           and request status in the console.
 *******************************************/
function RegistrationSuccess(serverData, serverStatus)
{
    // Display the response message returned by the server.
    //console.log(serverData);
     $('#displayMessage').text(serverData.message);
    // Display the status of the successful AJAX request.
    //console.log(serverStatus);
    if (serverStatus === "success")
        window.location.replace("start.html");
}


function LoginSuccess(serverData, serverStatus)
{
    // Display the response message returned by the server.
    //console.log(serverData);
    $('#displayMessage').text(serverData.message);

    // Display the status of the successful AJAX request.
    console.log(serverStatus);

    if (serverStatus === "success")
        window.location.replace("start.html");
}


/*************************************************
 * Function: errorHandler()
 * Purpose : Handles errors that occur during AJAX
 *           requests to the server.
 * Inputs  : jqXHR - Contains the server response
 *                   and HTTP status information.
 *           textStatus - Describes the type of error.
 *           errorThrown - Contains the error message.
 * Outputs : Logs the HTTP status, error details,
 *           and server response to the console.
 *           Displays the server's error message if
 *           one is available in the JSON response.
 *************************************************/
function errorHandler(jqXHR, textStatus, errorThrown)
{
    console.log("Inside err");

   // Display the HTTP status code returned by the server.
    console.log("HTTP Status:", jqXHR.status);

    //Display the status of the AJAX request.
    console.log("Text Status:", textStatus);

    //Display the error message, if one was provided.
    console.log("Error Thrown:", errorThrown);

    //Display the full response received from the server.
    console.log("Response Text:", jqXHR.responseText.message);

    // Check whether the server returned a JSON error message.
    if (jqXHR.responseJSON && jqXHR.responseJSON.message)
        // Print the error message provided by the server.
        //console.log("Error:", jqXHR.responseJSON.message);
        $('#displayMessage').text(jqXHR.responseJSON.message);
    else
        // If no JSON error message exists, display the AJAX error.
        console.error("AJAX error:", textStatus, errorThrown);
}

/*******************************************
 * Function: MakeAjaxCall
 * Purpose : General function to handle AJAX requests
 * Inputs  : 
 *    serverURL - The URL to send the request to
 *    reqMethod - HTTP method (e.g., 'POST', 'GET')
 *    clientData - Data to send with the request
 *    serverResponseType - Expected response data type (e.g., "JSON")
 *    successHandler - Callback function on success
 *    errorHandler - Callback function on error
 * Output  : None
 *******************************************/

function MakeAjaxCall(serverURL, reqMethod, clientData, severRepnseType, success, errorHandler)
{
    console.log("Inside MakeAjaxCall function");

    // Create an object for AJAX options
    let ajaxOptions = {};

    ajaxOptions['url'] = serverURL;

    // Set the HTTP method (e.g., POST)
    ajaxOptions['type'] = reqMethod;

    // Tell the server that the request body contains JSON
    ajaxOptions['contentType'] = "application/json; charset=utf-8";

    // Convert the JavaScript object into a JSON string
    ajaxOptions['data'] = JSON.stringify(clientData);

    // Specify the expected response format
    ajaxOptions['dataType'] = severRepnseType;

    // Set the success callback
    ajaxOptions['success'] = success;

    // Set the error callback
    ajaxOptions['error'] = errorHandler;

    // Perform the AJAX request
    $.ajax(ajaxOptions);
}
