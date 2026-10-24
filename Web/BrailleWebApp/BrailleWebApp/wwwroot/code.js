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

    // Call VerifyDOB() whenever the date-of-birth field changes.
    $('#DOB').on('change', VerifyDOB);

    // Hide the parent information section when the page first loads.
    // It will be shown later if the user is between 12 and 17 years old.
    $('#parentSection').hide();

});

function login()
{
    console.log('log in button has been preesed');
}

function register()
{
    // Display a message in the console when the Register button is clicked.
    console.log('register button hass been clicked');

    // Get the values entered by the user in the registration form.
    let userName = $('#Username').val();
    let firstName = $('#FirstName').val();
    let lastName = $('#LastName').val();
    let DOB = $('#DOB').val();
    let email = $('#Email').val();
    let password = $('#password').val();

    // Validate the username using the validateUsername() function.
    // The function returns null if the username is valid.
    let usernameError = validateUsername(userName);

    // Stop registration if the username is invalid.
    if (usernameError !== null)
    {
        // Move the cursor to the username field.
        $('#Username').focus();

        // Display the reason the username is invalid.
        console.log(usernameError);
        return;
    }

    // Check whether the first name is empty or contains only spaces.
    if (firstName.trim() === "")
    {
        // Move the cursor to the first name field.
        $('#FirstName').focus();

        // Display an error message and stop registration.
        console.log("first name can't be empty");
        return;
    }

    // Check whether the last name is empty or contains only spaces.
    if (lastName.trim() === "")
    {
        // Move the cursor to the last name field.
        $('#LastName').focus();

        // Display an error message and stop registration.
        console.log("last name can't be empty");
        return;
    }

    // Check whether the user entered a date of birth.
    if (!DOB)
    {
        // Move the cursor to the date of birth field.
        $('#DOB').focus();

        // Display an error message and stop registration.
        console.log("Date of birth can't be empty");
        return;
    }

    // Convert the date of birth string into a JavaScript Date object.
    // T00:00:00 sets the time to midnight to avoid time-related comparisons.
    const birthDate = new Date(DOB + "T00:00:00");

    // Get the current date and time.
    const today = new Date();

    // Calculate the user's age by subtracting the birth year from the current year.
    let age = today.getFullYear() - birthDate.getFullYear();

    // Check whether the user's birthday has happened yet this year.
    const birthdayNotOccurred =
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
            today.getDate() < birthDate.getDate());

    // If the birthday has not occurred yet this year, subtract one from the age.
    if (birthdayNotOccurred)
        age--;

    // Reject invalid dates and dates that are today or in the future.
    if (Number.isNaN(birthDate.getTime()) ||
        birthDate >= new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    {
        // Move the cursor to the date of birth field.
        $('#DOB').focus();

        // Display an error message and stop registration.
        console.log("Enter a valid date of birth in the past.");
        return;
    }

    // Allow registration only if the user is between 12 and 90 years old.
    if (age < 12 || age > 90)
    {
        // Move the cursor to the date of birth field.
        $('#DOB').focus();

        // Display an error message and stop registration.
        console.log("You must be between 12 and 90 years old to register.");
        return;
    }

    // Perform an additional check for an invalid date or negative age.
    if (Number.isNaN(birthDate.getTime()) || age < 0)
    {
        // Move the cursor to the date of birth field.
        $('#DOB').focus();

        // Display an error message and stop registration.
        console.log("Enter a valid date of birth in the past");
        return;
    }

    // Get the parent's name and email, removing spaces from the beginning and end.
    // These fields are required only for users younger than 18.
    let parentName = $('#parentName').val().trim();
    let parentEmail = $('#parentEmail').val().trim();

    // Check whether the user is under 18 years old.
    if (age < 18)
    {
        // Ensure the parent name has been entered.
        if (parentName === "")
        {
            // Move the cursor to the parent name field.
            $('#parentName').focus();

            // Display an error message and stop registration.
            console.log("Parent name is required for users under 18.");
            return;
        }

        // Validate the parent's email using the validateEmail() function.
        let parentEmailError = validateEmail(parentEmail);

        // Stop registration if the parent's email is missing or invalid.
        if (parentEmailError !== null)
        {
            // Move the cursor to the parent email field.
            $('#parentEmail').focus();

            // Display an error message and stop registration.
            console.log("A valid parent email is required for users under 18.");
            return;
        }
    }

    // Validate the user's email address.
    let emailError = validateEmail(email);

    // Stop registration if the user's email is invalid.
    if (emailError !== null)
    {
        // Move the cursor to the email field.
        $('#Email').focus();

        // Display an error message and stop registration.
        console.log("Invalid email! Enter an email that includes '@' and '.'");
        return;
    }

    // Check whether the password meets the required strength rules.
    let passwordError = checkPasswordStrength(password);

    // Stop registration if the password does not meet those rules.
    if (passwordError !== null)
    {
        // Move the cursor to the password field.
        $('#password').focus();

        // Display the password validation error.
        console.log(passwordError);
        return;
    }

    // Create an object containing the registration information.
    // The property names must match the data expected by the server.
    let data =
    {
        UserName: userName,
        FirstName: firstName,
        LastName: lastName,
        DOB: DOB || null,
        Email: email,
        Password: password,

        // Include parent information for users under 18.
        // Send null for parent details when the user is 18 or older.
        ParentName: age < 18 ? parentName : null,
        ParentEmail: age < 18 ? parentEmail : null
    };

    // Send the registration data to the server using an HTTP POST request.
    // RegisterionSucess() runs if the request succeeds.
    // errorHandler() runs if the request fails.
    MakeAjaxCall(
        baseUrl + "/register",
        "POST",
        data,
        "JSON",
        RegisterionSucess,
        errorHandler
    );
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
function RegisterionSucess(serverdata, serverStatus) {
    // Display the response message returned by the server.
    console.log(serverdata);

    // Display the status of the successful AJAX request.
    console.log(serverStatus);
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

    // Display the status of the AJAX request.
    console.log("Text Status:", textStatus);

    // Display the error message, if one was provided.
    console.log("Error Thrown:", errorThrown);

    // Display the full response received from the server.
    console.log("Response Text:", jqXHR.responseText);

    // Check whether the server returned a JSON error message.
    if (jqXHR.responseJSON && jqXHR.responseJSON.message)
        // Print the error message provided by the server.
        console.log("Error:", jqXHR.responseJSON.message);
    else
        // If no JSON error message exists, display the AJAX error.
        console.error("AJAX error:", textStatus, errorThrown);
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
 * Function: validateEmail()
 * Purpose : Checks whether an email address
 *           is provided and follows a basic
 *           email format.
 * Inputs  : email - The email address entered
 *           by the user.
 * Output  : Returns an error message if the
 *           email is invalid, or null if the
 *           email passes validation.
 *******************************************/
function validateEmail(email)
{
    // Check whether the email is empty or contains only spaces.
    if (!email || email.trim() === "")
        return "Email is required.";

    // Remove whitespace from the beginning and end of the email.
    email = email.trim();

    // Create a regular expression to check the basic email format.
    // It requires text before and after '@' and a period in the domain.
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Check whether the email matches the required pattern.
    if (!pattern.test(email))
        return "Please enter a valid email address.";

    // Return null to indicate that the email passed validation.
    return null;
}



/*******************************************
 * Function: VerifyDOB()
 * Purpose : Validates the date of birth,
 *           calculates the user's age, and
 *           displays or hides the parent
 *           information section when needed.
 * Inputs  : None - Gets the date of birth
 *           directly from the DOB input field.
 * Output  : Shows the parent information fields
 *           for users aged 12–17 and hides them
 *           for users aged 18–90 or invalid ages.
 *******************************************/
function VerifyDOB()
{
    // Display a message in the console when this function runs.
    console.log('inside VerifyDOB function');

    // Retrieve the date of birth entered by the user.
    const DOB = $('#DOB').val();

    // If no date of birth has been entered, hide the parent section.
    if (!DOB)
    {
        $('#parentSection').hide();

        // Remove the required attribute and clear the parent fields.
        $('#parentName, #parentEmail').prop('required', false).val('');
        return;
    }

    // Convert the date of birth string into a JavaScript Date object.
    const birthDate = new Date(DOB + "T00:00:00");

    // Get the current date and time.
    const today = new Date();

    // Reject invalid dates and dates that are today or in the future.
    if (Number.isNaN(birthDate.getTime()) ||
        birthDate >= new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    {
        // Hide the parent section when the date is invalid.
        $('#parentSection').hide();

        // Display an error message in the console.
        console.log("Enter a valid date of birth in the past.");
        return;
    }

    // Calculate the user's age using the difference between the years.
    let age = today.getFullYear() - birthDate.getFullYear();

    // Check whether the user's birthday has occurred yet this year.
    const birthdayNotOccurred =
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
         today.getDate() < birthDate.getDate());

    // If the birthday has not occurred yet, subtract one from the age.
    if (birthdayNotOccurred)
        age--;

    // Allow registration only for users between 12 and 90 years old.
    if (age < 12 || age > 90)
    {
        // Hide the parent section for users outside the permitted age range.
        $('#parentSection').hide();

        // Make the parent fields optional and clear their values.
        $('#parentName, #parentEmail').prop('required', false).val('');

        // Display an error message in the console.
        console.log("You must be between 12 and 90 years old.");
        return;
    }

    // Users aged 12–17 must provide parent or guardian information.
    if (age < 18)
    {
        // Display the parent information section.
        $('#parentSection').show();

        // Make the parent name and email fields required.
        $('#parentName, #parentEmail').prop('required', true);
    }
    else
    {
        // Users aged 18 or older do not need to provide parent information.
        $('#parentSection').hide();

        // Make the parent fields optional and clear any previous values.
        $('#parentName, #parentEmail').prop('required', false).val('');
    }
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
