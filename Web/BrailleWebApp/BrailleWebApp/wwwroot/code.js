let baseUrl = "https://localhost:7088";
$(() => {
    console.log('on page load')

    $('#Loginbttn').on('click', login)
    $('#registerbttn').on('click', register)
    $('#DOB').on('change', VerifyDOB());

});

function login()
{
    console.log('log in button has been preesed');
}

function register()
{
    console.log('register button hass been clicked');
    // email regax to test for valid emails before sending to sever
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let userName = $('#Username').val();
    let firstName = $('#FirstName').val();
    let lastName = $('#LastName').val();
    let DOB = $('#DOB').val();
    let email = $('#Email').val();
    let password = $('#password').val();
    let usernameError = validateUsername(userName);

    if (usernameError !== null)
    {
        $('#Username').focus();
        console.log(usernameError);
        return;
    }


    if (firstName.trim() === "")
    {
        $('#FirstName').focus()
        console.log("first name can't be empty")
        return
    }

    if (lastName.trim() === "")
    {
        $('#LastName').focus()
        console.log("last name can't be empty")
        return
    }
    if (!DOB)
    {
        $('#DOB').focus()
        console.log("Date of birth can't be empty")
        return
    }

    // Calculate the user's age.
    const birthDate = new Date(DOB + "T00:00:00");
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    const birthdayNotOccurred = today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
            today.getDate() < birthDate.getDate());

    if (birthdayNotOccurred)
    {
        age--;
    }

    // Reject invalid dates and future dates.
    if (Number.isNaN(birthDate.getTime()) || birthDate >= new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    {
        $('#DOB').focus();
        console.log("Enter a valid date of birth in the past.");
        return;
    }

    // Ensure the user's age is between 12 and 90 inclusive.
    if (age < 12 || age > 90)
    {
        $('#DOB').focus();
        console.log("You must be between 12 and 90 years old to register.");
        return;
    }
    // Reject future dates.
    if (Number.isNaN(birthDate.getTime()) || age < 0)
    {
        $('#DOB').focus();
        console.log("Enter a valid date of birth in the past");
        return;
    }

    
    let emailError = validateEmail(email)
    if (emailError !== null)
    {
        $('#Email').focus()
        console.log("Invalid email! Enter an email that includes '@' and '.'");
        return
    }

    let passwordError = checkPasswordStrength(password);

    if (passwordError !== null)
    {
        $('#password').focus();
        console.log(passwordError);
        return;
    }
    let data =
    {
        UserName: userName,
        FirstName: firstName,
        LastName: lastName,
        DOB: DOB || null,
        Email: email,
        Password: password

    }

    MakeAjaxCall(baseUrl + "/register", "POST", data, "JSON", RegisterionSucess, errorHandler);

}

function RegisterionSucess(serverdata, serverStatus)
{
    console.log(serverdata);
    console.log(serverStatus);
}


/*************************************************
 * Function: errorHandler()
 * Purpose : Handles AJAX errors
 * Inputs  : ajaxStatus, errorThrown
 * Outputs : Logs error to console
 *************************************************/
function errorHandler(jqXHR, textStatus, errorThrown)
{
    console.log("Inside err");
    console.log("HTTP Status:", jqXHR.status);
    console.log("Text Status:", textStatus);
    console.log("Error Thrown:", errorThrown);
    console.log("Response Text:", jqXHR.responseText);


    // Check whether the server returned a JSON response.
    if (jqXHR.responseJSON && jqXHR.responseJSON.message)

        console.log("Error:", jqXHR.responseJSON.message);

    else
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
 * Function: 
 * Purpose : 
 * Inputs  : 
 * Output  : 
 *******************************************/

function validateUsername(username)
{
    // Check if the username is empty
    if (!username || username.trim() === "")
        return "Username is required.";

    // Remove whitespace from the beginning and end
    username = username.trim();

    // Check minimum length
    if (username.length < 7)
        return "Username must be at least 7 characters long.";

    // Allow only ASCII letters, numbers, dots, and underscores
    const pattern = /^[a-zA-Z0-9._]+$/;

    if (!pattern.test(username))
        return "Username can only contain letters, numbers, dots, and underscores.";

    // Cannot start or end with a dot or underscore
    if (username.startsWith('.') || username.startsWith('_') ||
        username.endsWith('.') || username.endsWith('_'))
        return "Username cannot start or end with a dot or underscore.";

    // No validation errors
    return null;
}



function validateEmail(email)
{
    // Check if the email is empty
    if (!email || email.trim() === "")
        return "Email is required.";

    // Remove whitespace from the beginning and end
    email = email.trim();

    // Check the basic email format
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!pattern.test(email))
        return "Please enter a valid email address.";

    // No validation errors
    return null;
}

function VerifyDOB()
{
    console.log('inside VerifyDOB function')
     const DOB = $('#DOB').val();

    if (!DOB)
    {
        $('#parentSection').hide();
        return;
    }

    const birthDate = new Date(DOB + "T00:00:00");
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    const birthdayNotOccurred =
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
            today.getDate() < birthDate.getDate());

    if (birthdayNotOccurred) {
        age--;
    }

    if (age >= 12 && age < 18) {
        $('#parentSection').show();

        $('#parentName').prop('required', true);
        $('#parentEmail').prop('required', true);
    }
    else {
        $('#parentSection').hide();

        $('#parentName').prop('required', false).val('');
        $('#parentEmail').prop('required', false).val('');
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
