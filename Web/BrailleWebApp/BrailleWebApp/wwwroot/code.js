$(() =>
{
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

    if (userName === "" || userName.length > 7 )
    {
        $('#Username').focus()
        console.log("Username must be at least 7 characters")
    }

    if (firstName === "")
    {
        $('#FirstName').focus()
        console.log("first name can't be empty")
    }

    if (lastName === "")
    {
        $('#LastName').focus()
        console.log("last name can't be empty")
    }
    if (!DOB)
    {
        $('#DOB').focus()
        console.log("Date of birth can't be empty")
    }

    /*
    if (email === "")
    {
        $('#Email').focus()
        console.log("email can't be empty")
    }
    */

    if (!emailRegex.test(email))
    {
        $('#Email').focus()
        console.log("Invalid email! Enter an email that includes '@' and '.'");
    }

    if (password === "")
    {
        $('#password').focus()
        console.log("password can't be empty")
    }

    let data =
    {
        UserName: userName,
        FirstName: firstName,
        LastName: lastName,
        DOB: DOB,
        Email: email,
        Password: password  

    }




   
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
    {
        return "Password must be at least 8 characters long.";
    }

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

    return "Password is valid!";
}

/*******************************************
 * Function: 
 * Purpose : 
 * Inputs  : 
 * Output  : 
 *******************************************/
function validateUsername(username)
{
    if (username.length < 3)
     return "Username is too short.";
   
    if (username.length > 16) 
     return "Username is too long.";
    

    // Regex to check valid characters: letters, numbers, dots, underscores
    const pattern = /^[a-zA-Z0-9._]+$/;
    if (!pattern.test(username))
    return "Username contains invalid characters. Only letters, numbers, dots, and underscores are allowed.";
    

    // Check that it doesn't start or end with a dot or underscore
    if (username.startsWith('.') || username.startsWith('_')) 
    return "Username cannot start with a dot or underscore.";
    
    if (username.endsWith('.') || username.endsWith('_')) 
    return "Username cannot end with a dot or underscore.";
    

    return "Valid username.";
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
function MakeAjaxCall(serverURL, reqMethod, clientData, severRepnseType,  success, errorHandler) 
{
  console.log("Inside MakeAjax Call function");

  // Create an object for AJAX options
  let ajaxOptions = {};
  ajaxOptions['url'] = serverURL;  // Set the server URL
  ajaxOptions['type'] = reqMethod;  // Set the request method (e.g., POST)
  ajaxOptions['data'] = clientData;  // Set the data to send with the request
  ajaxOptions['dataType'] = severRepnseType;  // Set expected response data type (JSON)
  ajaxOptions['success'] =  success;  // Define the success callback function
  ajaxOptions['error'] = errorHandler;  // Define the error callback function

  // Perform the AJAX request
  $.ajax(ajaxOptions);
}
