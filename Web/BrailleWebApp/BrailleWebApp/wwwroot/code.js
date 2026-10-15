$(() =>
{
  console.log('on page load')

  $('#Loginbttn').on('click', login)
  $('#resgisterbttn').on('click', register)

});

function login()
{
    console.log('log in button has been preesed');
}

function register()
{
  console.log('register button hass been clicked');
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
