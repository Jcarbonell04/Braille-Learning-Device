//let baseUrl = "http://localhost:5275";
const baseUrl = window.location.origin;
$(() =>
{
    console.log("page load");

    $('#Logout').on('click', Logout);
    MakeAjaxCall(baseUrl + "/GetLessons", "GET", {}, "JSON", LessonsSucess, errorHandler);
    

    $('#lessonTable').on('click', '.startLesson', StartLessons);
    LoadUsername();
});


function LoadUsername()
{
    MakeAjaxCall(baseUrl + "/GetCurrentUser","GET",null,"JSON",
        function (response) {
            $('#welcomeMessage').text("Welcome, " + response.userName + "!");
        },
        errorHandler
    );
}
function StartLessons()
{
   let lessonId = $(this).data('lesson-id');

    console.log("Lesson ID:", lessonId);
    console.log("Navigating to:", `/PrivatePages/lesson.html?lessonId=${lessonId}`);

    window.location.href = `/PrivatePages/lesson.html?lessonId=${lessonId}`;
}

function Logout()
{
    console.log('login button has been clicked');

    MakeAjaxCall(`${baseUrl}/logout`,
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

function LessonsSucess(serverData, serverStatus)
{
    console.log(serverData)
    console.log(serverStatus)
    CreateLessonsTable(serverData)
}

function CreateLessonsTable(classes)
{

    let tablediv = $("#lessonTable");
    tablediv.empty();
    let table = $('<table>')
    let thead = $('<thead>');
    let headerRow = $('<tr>');
    headerRow.append($('<th>').text('Start Lesson'));
    headerRow.append($('<th>').text('Lesson Title'));
    headerRow.append($('<th>').text('Lesson Description'));
    thead.append(headerRow);
    table.append(thead);

    let tbody = $('<tbody>');
    $.each(classes, function (index, item)
    {
        let button = $('<button>')
            .text('Start')
            .addClass('startLesson')
            .attr('data-lesson-id', item.lessonId);

        let row = $('<tr>');
        row.append($('<td>').append(button));
        row.append($('<td>').text(item.title));
        row.append($('<td>').text(item.description));
        tbody.append(row);
    });

    table.append(tbody);

    tablediv.append(table);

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
        console.log("Error:", jqXHR.responseJSON.message);
       // $('#displayMessage').text(jqXHR.responseJSON.message);
    else
        // If no JSON error message exists, display the AJAX error.
        console.error("AJAX error:", textStatus, errorThrown);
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
