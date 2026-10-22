let baseUrl = "https://localhost:7088";
$(() => {
    console.log('on page load')

    $('#Loginbttn').on('click', login)
    $('#registerbttn').on('click', register)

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

    // if (age < 18)
    // {
    //     Pass registration details to the parent information page.
    //     Avoid putting the password in browser storage.
    //     sessionStorage.setItem(
    //         "registrationData",
    //         JSON.stringify({
    //             UserName: userName,
    //             FirstName: firstName,
    //             LastName: lastName,
    //             DOB: DOB,
    //             Email: email
    //         })
    //     );
    //     Keep the password in memory only for this page transition.
    //     Prefer a server-side registration session for production.
    //     window.location.href = "parent-registration.html";
    //     return;
    // }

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
/*
function errorHandler(ajaxStatus, errorThrown)
{
    //console.error("AJAX Error:", ajaxStatus, errorThrown);
    console.log(ajaxStatus);
    console.log(errorThrown.Message);
}


function errorHandler(ajaxStatus, errorThrown)
{
    console.log("HTTP Status:", ajaxStatus.status);
    console.log("Error:", errorThrown);

    // Read the error message returned by the C# API.
    if (ajaxStatus.responseJSON && ajaxStatus.responseJSON.message)
    console.log("Validation Error:",ajaxStatus.responseJSON.message);
    
    else
    console.log("Response:", ajaxStatus.responseText);
    
}
*/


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
    if (password.length < 8)
    return "Password must be at least 8 characters long.";
   

    let hasDigit = false;
    let hasUppercase = false;
    let hasLowercase = false;

    for (let char of password)
    {
        if (char >= '0' && char <= '9') hasDigit = true;
        else if (char === char.toUpperCase() && char !== char.toLowerCase()) hasUppercase = true;
        else if (char === char.toLowerCase() && char !== char.toUpperCase()) hasLowercase = true;
    }

    if (!hasDigit)
        return "Password must contain at least one number.";
    if (!hasUppercase)
        return "Password must contain at least one uppercase letter.";
    if (!hasLowercase)
        return "Password must contain at least one lowercase letter.";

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
    if (username.length < 7)
        return "Username must be at least 7 characters long.";
    // Regex to check valid characters: letters, numbers, dots, underscores
    const pattern = /^[a-zA-Z0-9._]+$/;
    if (!pattern.test(username))
        return "Username contains invalid characters. Only letters, numbers, dots, and underscores are allowed.";


    // Check that it doesn't start or end with a dot or underscore
    if (username.startsWith('.') || username.startsWith('_'))
        return "Username cannot start with a dot or underscore.";

    if (username.endsWith('.') || username.endsWith('_'))
        return "Username cannot end with a dot or underscore.";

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
