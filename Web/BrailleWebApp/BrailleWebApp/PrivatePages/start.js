
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

const baseUrl = window.location.origin;

$(() =>
{
    console.log("page load");

    // Bind button events.
    $('#logout').on('click', logout);

    // Load lessons from the server.
    makeAjaxCall(baseUrl + "/GetLessons", "GET", null, "JSON", lessonSuccess,errorHandler);

    // Handle lesson start buttons.
    $('#lessonTable').on('click', '.startLesson', startLessons);

    // Load the logged-in user's username.
    loadUsername();
});


// LOAD USERNAME
function loadUsername()
{
    MakeAjaxCall(baseUrl + "/GetCurrentUser", "GET", null, "JSON", nameSuccess, errorHandler);
}


// START LESSON
function startLessons()
{
    let lessonId = $(this).data('lesson-id');

    console.log("Lesson ID:", lessonId);

    window.location.href = `/PrivatePages/lesson.html?lessonId=${lessonId}`;
}


// LOGOUT
function logout()
{

    makeAjaxCall(baseUrl + "/logout", "POST", null, "JSON", logoutSuccess,errorHandler);
}

function logoutSuccess(serverData, serverStatus)
{
    console.log("Logout successful:", response);
    window.location.replace('/index.html');
}
function nameSuccess(serverData, serverStatus)
{
    $('#welcomeMessage').text("Welcome, " + serverData.userName + "!");
}

// LESSONS SUCCESS
function lessonSuccess(serverData, serverStatus)
{
    createLessonsTable(serverData);
}


// CREATE LESSONS TABLE
function createLessonsTable(classes)
{
    let tablediv = $("#lessonTable");

    tablediv.empty();

    let table = $('<table>');
    let thead = $('<thead>');
    let headerRow = $('<tr>');

    // Table headings.
    headerRow.append($('<th>').text('Start Lesson'));
    headerRow.append($('<th>').text('Lesson Title'));
    headerRow.append($('<th>').text('Lesson Description'));
    headerRow.append($('<th>').text('Completion Status'));
    headerRow.append($('<th>').text('Last Completed'));

    thead.append(headerRow);
    table.append(thead);

    let tbody = $('<tbody>');

    $.each(classes, function (index, item)
    {
        // Create Start button.
        let button = $('<button>')
            .text('Start')
            .addClass('startLesson')
            .attr('data-lesson-id', item.lessonId);

        // Determine completion status.
        let status = item.isCompleted
            ? "Completed"
            : "Not Completed";

        // Determine the last completion date.
        let lastCompleted = item.lastCompletedAt
            ? new Date(item.lastCompletedAt).toLocaleString()
            : "Never";

        // Create table row.
        let row = $('<tr>');

        row.append($('<td>').append(button));
        row.append($('<td>').text(item.title));
        row.append($('<td>').text(item.description));
        row.append($('<td>').text(status));
        row.append($('<td>').text(lastCompleted));

        tbody.append(row);
    });

    table.append(tbody);

    tablediv.append(table);
}


/*************************************************
 * Function: errorHandler()
 * Purpose : Handles errors during AJAX requests.
 *************************************************/
function errorHandler(jqXHR, textStatus, errorThrown)
{
    console.log("Inside errorHandler");

    console.log("HTTP Status:", jqXHR.status);
    console.log("Text Status:", textStatus);
    console.log("Error Thrown:", errorThrown);

    // Check whether the server returned a JSON error message.
    if (jqXHR.responseJSON && jqXHR.responseJSON.message) 
        console.log("Error:", jqXHR.responseJSON.message);
    else 
        console.error("AJAX error:", textStatus, errorThrown);
    
}


// AJAX REQUEST
function makeAjaxCall(serverURL, reqMethod, clientData, serverResponseType, success, errorHandler)
{
    console.log("Inside MakeAjaxCall function");

    let ajaxOptions = {};

    ajaxOptions['url'] = serverURL;
    ajaxOptions['type'] = reqMethod;

    ajaxOptions['contentType'] = "application/json; charset=utf-8";

    ajaxOptions['data'] = JSON.stringify(clientData);

    ajaxOptions['dataType'] = serverResponseType;

    ajaxOptions['success'] = success;
    ajaxOptions['error'] = errorHandler;

    // Include cookies with requests for authentication.
    ajaxOptions['xhrFields'] =
    {
        withCredentials: true
    };

    $.ajax(ajaxOptions);
}
