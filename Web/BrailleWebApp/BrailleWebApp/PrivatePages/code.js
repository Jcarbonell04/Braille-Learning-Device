let baseUrl = "https://localhost:7088";
$(() =>
{
    console.log("page load");

    $('#Logout').on('click', Logout);
});

function Logout() {
    console.log('login button has been clicked');

    MakeAjaxCall(
        `${baseUrl}/logout`,
        'POST',
        null,
        'JSON',
        function (response) {
            console.log('Logout successful:', response);
            window.location.replace('/index.html');
        },
        function (xhr) {
            console.error('Logout failed:', xhr.status);
            alert('Unable to log out. Please try again.');
        }
    )
}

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
